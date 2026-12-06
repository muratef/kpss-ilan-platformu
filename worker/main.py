"""KPSS Kamu İlan Scraper CLI giriş noktası.

Akış: tarama (veya --from-json) -> sadece yeni ilanları indirme -> kural tabanlı ayrıştırma
-> [Gemini zenginleştirme] -> JSON çıktısı -> [Supabase upsert]
"""

from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
import sys

import gemini_enricher
from parser import build_ilan_record, compute_ilan_hash
import supabase_sync

WORKER_DIR = Path(__file__).resolve().parent


def _configure_utf8_stdio() -> None:
    """Windows PowerShell üzerinde Türkçe karakter sorunlarını önler."""
    for stream in (sys.stdout, sys.stderr):
        reconfigure = getattr(stream, "reconfigure", None)
        if callable(reconfigure):
            reconfigure(encoding="utf-8", errors="replace")


def load_dotenv(path: Path) -> None:
    """Basit .env okuyucu; mevcut ortam değişkenlerinin üzerine yazmaz."""
    if not path.is_file():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="kamuilan.sbb.gov.tr üzerindeki aktif KPSS ilanlarını çeker, zenginleştirir ve kaydeder."
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=WORKER_DIR / "sample_ilanlar.json",
        help="Filtrelenmiş JSON çıktısının yazılacağı dosya yolu.",
    )
    parser.add_argument(
        "--limit",
        type=int,
        default=None,
        help="İsteğe bağlı olarak taranacak maksimum aktif ilan sayısı.",
    )
    parser.add_argument(
        "--from-json",
        type=Path,
        default=None,
        help="Siteyi taramadan mevcut JSON kayıtlarını yeniden ayrıştırır.",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Zaten kayıtlı olan ilanları atlamadan hepsini yeniden indirir.",
    )
    return parser.parse_args()


def _load_json_records(path: Path) -> list[dict[str, object]]:
    if not path.is_file():
        return []
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        return data if isinstance(data, list) else []
    except Exception:
        return []


def _record_hash(item: dict[str, object]) -> str:
    existing = item.get("ilan_hash")
    if isinstance(existing, str) and existing.strip():
        return existing.strip()
    return compute_ilan_hash(
        str(item.get("kurum_adi") or ""),
        str(item.get("baslik") or ""),
        item.get("son_basvuru_tarihi") if isinstance(item.get("son_basvuru_tarihi"), str) else None,
    )


def reparse_from_json(path: Path) -> list[dict[str, object]]:
    """Önceden kaydedilmiş ilanları güncel ayrıştırıcıyla yeniden işler ve tekilleştirir."""
    raw_items = _load_json_records(path)
    records: list[dict[str, object]] = []
    seen_hashes: set[str] = set()

    for item in raw_items:
        rec = build_ilan_record(
            kurum_adi=str(item["kurum_adi"]),
            baslik=str(item["baslik"]),
            date_range_text="",
            kaynak_url=str(item["kaynak_url"]),
            ham_metin=str(item.get("ham_metin") or ""),
            son_basvuru_tarihi=item.get("son_basvuru_tarihi"),
            olusturulma_tarihi=item.get("olusturulma_tarihi"),
        )
        h = str(rec["ilan_hash"])
        if h in seen_hashes:
            continue
        seen_hashes.add(h)
        records.append(rec)

    return records


def _merge_by_hash(
    new_records: list[dict[str, object]],
    old_records: list[dict[str, object]],
) -> list[dict[str, object]]:
    merged: list[dict[str, object]] = []
    seen: set[str] = set()
    for item in [*new_records, *old_records]:
        h = _record_hash(item)
        if h in seen:
            continue
        seen.add(h)
        merged.append(item)
    return merged


def main() -> int:
    _configure_utf8_stdio()
    load_dotenv(WORKER_DIR / ".env")
    args = parse_args()

    if args.from_json:
        print(f"Mevcut kayıtlar yeniden ayrıştırılıyor: {args.from_json}")
        new_ilanlar = reparse_from_json(args.from_json)
        all_ilanlar = new_ilanlar
        summary = None
    else:
        from scraper import scrape_kpss_ilanlar

        existing_json = _load_json_records(args.output)
        existing_hashes: set[str] = set()
        if not args.force:
            existing_hashes |= supabase_sync.fetch_existing_hashes()
            existing_hashes |= {_record_hash(item) for item in existing_json}

        print("kamuilan.sbb.gov.tr üzerinden aktif ilanlar taranıyor...")
        summary = scrape_kpss_ilanlar(limit=args.limit, existing_hashes=existing_hashes)
        new_ilanlar = summary.ilanlar
        all_ilanlar = (
            new_ilanlar if args.force else _merge_by_hash(new_ilanlar, existing_json)
        )

    enrich_stats = gemini_enricher.enrich_records(new_ilanlar)

    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(
        json.dumps(all_ilanlar, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    sync_result = supabase_sync.upsert_ilanlar(new_ilanlar)

    print("\n--- Özet ---")
    if summary is not None:
        print(f"Toplam aktif ilan         : {summary.total_fetched}")
        print(f"Atlanan (zaten kayıtlı)   : {summary.skipped_existing}")
        print(f"Yeni KPSS ilanı           : {summary.passed_kpss}")
        print(f"Elenen (KPSS dışı) ilan   : {summary.filtered_out}")
        print(f"Detay indirme hatası      : {summary.errors}")
    else:
        print(f"Yeniden ayrıştırılan ilan : {len(all_ilanlar)}")

    if enrich_stats.enabled:
        print(
            f"Zenginleştirme            : Gemini (başarılı {enrich_stats.succeeded}, "
            f"regex'e düşen {enrich_stats.failed})"
        )
    else:
        print("Zenginleştirme            : Kural tabanlı (GEMINI_API_KEY tanımlı değil)")

    if sync_result.enabled:
        if sync_result.error:
            print(f"Supabase upsert           : HATA — {sync_result.error}")
        else:
            print(f"Supabase upsert           : {sync_result.upserted} yeni kayıt")
    else:
        print("Supabase upsert           : Atlandı (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY yok)")

    print(f"Çıktı dosyası             : {args.output} (toplam {len(all_ilanlar)} ilan)")

    return 1 if (sync_result.enabled and sync_result.error) else 0


if __name__ == "__main__":
    raise SystemExit(main())
