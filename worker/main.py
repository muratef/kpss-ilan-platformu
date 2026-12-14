"""KPSS Kamu İlan Scraper CLI giriş noktası.

Akış: çoklu kaynak tarama (Kariyer Kapısı + Resmî Gazete + SBB Kamu İlan) veya --from-json
-> sadece yeni ilanları indirme -> kural tabanlı ayrıştırma -> [Gemini zenginleştirme]
-> kaynak önceliğine göre tekilleştirme -> JSON çıktısı -> [Supabase upsert]
"""

from __future__ import annotations

import argparse
from dataclasses import dataclass
import json
import os
from pathlib import Path
import re
import sys

from config import tr_lower
import gemini_enricher
from parser import build_ilan_record, compute_ilan_hash
import supabase_sync

WORKER_DIR = Path(__file__).resolve().parent

VALID_SOURCES = ("kariyer", "rg", "sbb")
SOURCE_PRIORITY: dict[str, int] = {
    "Kariyer Kapısı": 3,
    "Resmî Gazete": 2,
    "SBB Kamu İlan": 1,
}


@dataclass
class SourceStats:
    name: str
    total_fetched: int = 0
    passed_kpss: int = 0
    filtered_out: int = 0
    skipped_existing: int = 0
    errors: int = 0
    fatal_error: str | None = None


def _configure_utf8_stdio() -> None:
    """Windows PowerShell üzerinde Türkçe karakter sorunlarını ve çıktı gecikmesini önler."""
    for stream in (sys.stdout, sys.stderr):
        reconfigure = getattr(stream, "reconfigure", None)
        if callable(reconfigure):
            reconfigure(encoding="utf-8", errors="replace", line_buffering=True)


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
        description=(
            "Kariyer Kapısı, Resmî Gazete ve SBB Kamu İlan üzerindeki aktif KPSS ilanlarını "
            "çeker, ayrıştırır, tekilleştirir ve kaydeder."
        )
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=WORKER_DIR / "sample_ilanlar.json",
        help="Filtrelenmiş JSON çıktısının yazılacağı dosya yolu.",
    )
    parser.add_argument(
        "--sources",
        type=str,
        default="kariyer,rg,sbb",
        help="Taranacak kaynaklar (virgülle ayrılmış: kariyer,rg,sbb).",
    )
    parser.add_argument(
        "--rg-days",
        type=int,
        default=7,
        help="Resmî Gazete için geriye dönük taranacak gün sayısı (varsayılan: 7).",
    )
    parser.add_argument(
        "--limit",
        type=int,
        default=None,
        help="İsteğe bağlı olarak kaynak başına taranacak maksimum ilan sayısı.",
    )
    parser.add_argument(
        "--from-json",
        type=Path,
        default=None,
        help="Siteleri taramadan mevcut JSON kayıtlarını yeniden ayrıştırır.",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Zaten kayıtlı olan ilanları atlamadan hepsini yeniden indirir.",
    )
    return parser.parse_args()


def _parse_sources(raw: str) -> list[str]:
    selected: list[str] = []
    for part in raw.split(","):
        key = part.strip().lower()
        if key in VALID_SOURCES and key not in selected:
            selected.append(key)
    return selected or list(VALID_SOURCES)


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


def _record_source(item: dict[str, object]) -> str:
    val = item.get("kaynak")
    return val.strip() if isinstance(val, str) and val.strip() else "SBB Kamu İlan"


def _source_rank(item: dict[str, object]) -> int:
    return SOURCE_PRIORITY.get(_record_source(item), 0)


_KURUM_SUFFIX_RE = re.compile(
    r"\b(?:t\.?c\.?|rektörlüğü|başkanlığı|genel\s+müdürlüğü|müdürlüğü)\b",
    re.IGNORECASE,
)


def _norm_kurum(kurum: str) -> str:
    low = tr_lower(kurum)
    low = _KURUM_SUFFIX_RE.sub(" ", low)
    return re.sub(r"[^a-zçğıöşü0-9]+", " ", low).strip()


def _same_kurum(a: str, b: str) -> bool:
    if not a or not b:
        return False
    if a == b:
        return True
    # Alt kurum eşleşmesi (örn. "orman" <-> "tarım ve orman bakanlığı orman")
    shorter, longer = (a, b) if len(a) <= len(b) else (b, a)
    if len(shorter) >= 5 and f" {shorter} " in f" {longer} ":
        return True
    return False


def _fill_missing_fields(
    winner: dict[str, object],
    loser: dict[str, object],
) -> dict[str, object]:
    """Kazanan kayıtta eksik kalan alanları diğer kaynaktaki verilerle tamamlar."""
    merged = dict(winner)
    for field in ("taban_puan", "sehir", "son_basvuru_tarihi", "kadro_unvani", "egitim_duzeyi", "puan_turu"):
        if not merged.get(field) and loser.get(field):
            merged[field] = loser[field]
    for list_field in ("nitelik_kodlari", "mezuniyet_bolumleri"):
        w_list = merged.get(list_field)
        l_list = loser.get(list_field)
        if (not isinstance(w_list, list) or not w_list) and isinstance(l_list, list) and l_list:
            merged[list_field] = l_list
    return merged


def _deduplicate_records(records: list[dict[str, object]]) -> list[dict[str, object]]:
    """Önce tam hash'e göre, ardından farklı kaynaklardaki aynı (kurum + son tarih) ilanları tekilleştirir.

    Öncelik sırası: Kariyer Kapısı > Resmî Gazete > SBB Kamu İlan.
    Aynı kaynaktan gelen farklı kadrolar (örn. GİB'in aynı tarihli 5 ayrı alımı) korunur.
    """
    # 1) Öncelik sırasına göre sırala (en güvenilir doğrudan linkli kaynak önce)
    ordered = sorted(records, key=_source_rank, reverse=True)

    # 2) Tam ilan_hash tekilleştirme
    by_hash: list[dict[str, object]] = []
    seen_hashes: set[str] = set()
    for item in ordered:
        h = _record_hash(item)
        if h in seen_hashes:
            continue
        seen_hashes.add(h)
        by_hash.append(item)

    # 3) Çapraz kaynak (farklı kaynak) tekilleştirme
    final: list[dict[str, object]] = []
    final_meta: list[tuple[str, str, str | None, str]] = []  # (norm_kurum, source, deadline, puan_turu)

    for item in by_hash:
        nk = _norm_kurum(str(item.get("kurum_adi") or ""))
        src = _record_source(item)
        deadline = item.get("son_basvuru_tarihi")
        deadline_str = deadline if isinstance(deadline, str) and deadline.strip() else None
        puan = str(item.get("puan_turu") or "")

        matched_idx: int | None = None
        for idx, (e_nk, e_src, e_deadline, e_puan) in enumerate(final_meta):
            if e_src == src:
                # Aynı kaynaktaki farklı ilanları asla birleştirme
                continue
            if not _same_kurum(nk, e_nk):
                continue
            if deadline_str and e_deadline and deadline_str == e_deadline:
                matched_idx = idx
                break
            if (deadline_str is None or e_deadline is None) and puan and puan == e_puan:
                matched_idx = idx
                break

        if matched_idx is not None:
            final[matched_idx] = _fill_missing_fields(final[matched_idx], item)
        else:
            final.append(item)
            final_meta.append((nk, src, deadline_str, puan))

    return final


def reparse_from_json(path: Path) -> list[dict[str, object]]:
    """Önceden kaydedilmiş ilanları güncel ayrıştırıcıyla yeniden işler ve tekilleştirir."""
    raw_items = _load_json_records(path)
    reparsed: list[dict[str, object]] = []

    for item in raw_items:
        rec = build_ilan_record(
            kurum_adi=str(item["kurum_adi"]),
            baslik=str(item["baslik"]),
            date_range_text="",
            kaynak_url=str(item["kaynak_url"]),
            ham_metin=str(item.get("ham_metin") or ""),
            son_basvuru_tarihi=item.get("son_basvuru_tarihi"),
            olusturulma_tarihi=item.get("olusturulma_tarihi"),
            kaynak=_record_source(item),
        )
        reparsed.append(rec)

    return _deduplicate_records(reparsed)


def _merge_by_hash(
    new_records: list[dict[str, object]],
    old_records: list[dict[str, object]],
) -> list[dict[str, object]]:
    """Yeni ve eski kayıtları birleştirir, kaynak önceliğine göre tekilleştirir."""
    return _deduplicate_records([*new_records, *old_records])


def _run_sources(
    sources: list[str],
    *,
    limit: int | None,
    rg_days: int,
    force: bool,
    existing_json: list[dict[str, object]],
) -> tuple[list[dict[str, object]], list[SourceStats]]:
    supabase_hashes = set() if force else supabase_sync.fetch_existing_hashes()

    existing_urls: set[str] = set()
    existing_by_rank: dict[int, set[str]] = {1: set(), 2: set(), 3: set()}
    if not force:
        for item in existing_json:
            url = item.get("kaynak_url")
            if isinstance(url, str) and url.strip():
                existing_urls.add(url.strip())
            rank = _source_rank(item) or 1
            existing_by_rank.setdefault(rank, set()).add(_record_hash(item))

    collected: list[dict[str, object]] = []
    collected_hashes: set[str] = set()
    stats_list: list[SourceStats] = []

    # Öncelik sırası: Kariyer Kapısı -> Resmî Gazete -> SBB Kamu İlan
    ordered = [s for s in VALID_SOURCES if s in sources]

    for src in ordered:
        if src == "kariyer":
            print("1) Kariyer Kapısı (kariyerkapisi.gov.tr) taranıyor...")
            known = set(collected_hashes)
            if not force:
                known |= existing_by_rank[3]
            try:
                from sources.kariyer_kapisi import scrape_kariyer_kapisi

                res = scrape_kariyer_kapisi(limit=limit, existing_hashes=known)
                collected.extend(res.ilanlar)
                collected_hashes.update(_record_hash(r) for r in res.ilanlar)
                stats_list.append(
                    SourceStats(
                        name="Kariyer Kapısı",
                        total_fetched=res.total_fetched,
                        passed_kpss=res.passed_kpss,
                        filtered_out=res.filtered_out,
                        skipped_existing=res.skipped_existing,
                        errors=res.errors,
                    )
                )
            except Exception as exc:
                print(f"   UYARI: Kariyer Kapısı taranamadı — {exc}")
                stats_list.append(SourceStats(name="Kariyer Kapısı", fatal_error=str(exc)))

        elif src == "rg":
            print(f"2) Resmî Gazete (son {rg_days} gün) taranıyor...")
            known = set(collected_hashes)
            if not force:
                known |= existing_by_rank[3] | existing_by_rank[2]
            try:
                from sources.resmi_gazete import scrape_resmi_gazete

                res = scrape_resmi_gazete(
                    days_back=rg_days,
                    limit=limit,
                    existing_hashes=known,
                    existing_urls=set() if force else set(existing_urls),
                )
                collected.extend(res.ilanlar)
                collected_hashes.update(_record_hash(r) for r in res.ilanlar)
                stats_list.append(
                    SourceStats(
                        name="Resmî Gazete",
                        total_fetched=res.total_fetched,
                        passed_kpss=res.passed_kpss,
                        filtered_out=res.filtered_out,
                        skipped_existing=res.skipped_existing,
                        errors=res.errors,
                    )
                )
            except Exception as exc:
                print(f"   UYARI: Resmî Gazete taranamadı — {exc}")
                stats_list.append(SourceStats(name="Resmî Gazete", fatal_error=str(exc)))

        elif src == "sbb":
            print("3) SBB Kamu İlan (kamuilan.sbb.gov.tr) taranıyor...")
            known = set(collected_hashes)
            if not force:
                known |= supabase_hashes | existing_by_rank[3] | existing_by_rank[2] | existing_by_rank[1]
            try:
                from scraper import scrape_kpss_ilanlar

                res = scrape_kpss_ilanlar(limit=limit, existing_hashes=known)
                collected.extend(res.ilanlar)
                collected_hashes.update(_record_hash(r) for r in res.ilanlar)
                stats_list.append(
                    SourceStats(
                        name="SBB Kamu İlan",
                        total_fetched=res.total_fetched,
                        passed_kpss=res.passed_kpss,
                        filtered_out=res.filtered_out,
                        skipped_existing=res.skipped_existing,
                        errors=res.errors,
                    )
                )
            except Exception as exc:
                print(f"   UYARI: SBB Kamu İlan taranamadı — {exc}")
                stats_list.append(SourceStats(name="SBB Kamu İlan", fatal_error=str(exc)))

    return collected, stats_list


def main() -> int:
    _configure_utf8_stdio()
    load_dotenv(WORKER_DIR / ".env")
    args = parse_args()

    stats_list: list[SourceStats] = []
    if args.from_json:
        print(f"Mevcut kayıtlar yeniden ayrıştırılıyor: {args.from_json}")
        new_ilanlar = reparse_from_json(args.from_json)
        all_ilanlar = new_ilanlar
    else:
        existing_json = _load_json_records(args.output)
        selected_sources = _parse_sources(args.sources)
        new_ilanlar, stats_list = _run_sources(
            selected_sources,
            limit=args.limit,
            rg_days=args.rg_days,
            force=args.force,
            existing_json=existing_json,
        )
        # Eski kayıtlarda eksik kaynak alanı varsa varsayılanı tamamla
        normalized_existing = [
            {**item, "kaynak": _record_source(item)} for item in existing_json
        ]
        all_ilanlar = (
            _merge_by_hash(new_ilanlar, [])
            if args.force
            else _merge_by_hash(new_ilanlar, normalized_existing)
        )

    enrich_stats = gemini_enricher.enrich_records(new_ilanlar)

    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(
        json.dumps(all_ilanlar, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    sync_result = supabase_sync.upsert_ilanlar(new_ilanlar)

    print("\n--- Kaynak Bazlı Özet ---")
    if stats_list:
        for st in stats_list:
            if st.fatal_error:
                print(f"- {st.name:<15} : HATA ({st.fatal_error})")
            else:
                print(
                    f"- {st.name:<15} : taranan {st.total_fetched}, "
                    f"atlanan {st.skipped_existing}, yeni KPSS {st.passed_kpss}, "
                    f"elenen {st.filtered_out}, hata {st.errors}"
                )
    else:
        print(f"Yeniden ayrıştırılan ilan : {len(all_ilanlar)}")

    # Toplam dosya içi kaynak dağılımı
    dagilim: dict[str, int] = {}
    for item in all_ilanlar:
        src = _record_source(item)
        dagilim[src] = dagilim.get(src, 0) + 1
    dagilim_str = ", ".join(f"{k}: {v}" for k, v in dagilim.items())

    print("\n--- Genel Özet ---")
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

    print(f"Çıktı dosyası             : {args.output} (toplam {len(all_ilanlar)} ilan | {dagilim_str})")

    all_failed = bool(stats_list) and all(st.fatal_error is not None for st in stats_list)
    return 1 if (all_failed or (sync_result.enabled and sync_result.error)) else 0


if __name__ == "__main__":
    raise SystemExit(main())
