"""Filtrelenmiş ilanları Supabase `public.ilanlar` tablosuna `ilan_hash` üzerinden upsert eder.

`SUPABASE_URL` ve `SUPABASE_SERVICE_ROLE_KEY` tanımlı değilse devre dışıdır.
"""

from __future__ import annotations

from dataclasses import dataclass
import os

import httpx

BATCH_SIZE = 50
UPSERT_COLUMNS = (
    "ilan_hash",
    "kaynak",
    "kurum_adi",
    "baslik",
    "kadro_unvani",
    "egitim_duzeyi",
    "puan_turu",
    "taban_puan",
    "nitelik_kodlari",
    "mezuniyet_bolumleri",
    "sehir",
    "son_basvuru_tarihi",
    "kaynak_url",
    "ham_metin",
)


@dataclass
class SyncResult:
    enabled: bool = False
    upserted: int = 0
    error: str | None = None


def is_enabled() -> bool:
    return bool(
        os.environ.get("SUPABASE_URL", "").strip()
        and os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "").strip()
    )


def _headers(key: str, extra: dict[str, str] | None = None) -> dict[str, str]:
    base = {
        "apikey": key,
        "Content-Type": "application/json",
    }
    # Eski JWT (eyJ...) service_role anahtarları Authorization header ister;
    # yeni nesil sb_secret_ anahtarları yalnızca apikey header'ı ile doğrulanır.
    if not key.startswith("sb_"):
        base["Authorization"] = f"Bearer {key}"
    if extra:
        base.update(extra)
    return base


def fetch_existing_hashes() -> set[str]:
    """Zaten kayıtlı ilanların `ilan_hash` listesini çeker; hata olursa boş küme döner."""
    if not is_enabled():
        return set()

    base_url = os.environ["SUPABASE_URL"].strip().rstrip("/")
    key = os.environ["SUPABASE_SERVICE_ROLE_KEY"].strip()
    endpoint = f"{base_url}/rest/v1/ilanlar?select=ilan_hash&limit=5000"

    try:
        with httpx.Client(timeout=20.0) as client:
            response = client.get(endpoint, headers=_headers(key))
            response.raise_for_status()
            rows = response.json()
            return {
                str(row["ilan_hash"])
                for row in rows
                if isinstance(row, dict) and row.get("ilan_hash")
            }
    except Exception:
        return set()


def upsert_ilanlar(records: list[dict[str, object]]) -> SyncResult:
    result = SyncResult(enabled=is_enabled())
    if not result.enabled or not records:
        return result

    base_url = os.environ["SUPABASE_URL"].strip().rstrip("/")
    key = os.environ["SUPABASE_SERVICE_ROLE_KEY"].strip()
    headers = _headers(key, {"Prefer": "resolution=merge-duplicates,return=minimal"})
    endpoint = f"{base_url}/rest/v1/ilanlar?on_conflict=ilan_hash"
    rows = [{col: rec.get(col) for col in UPSERT_COLUMNS} for rec in records]

    try:
        with httpx.Client(timeout=30.0) as client:
            for start in range(0, len(rows), BATCH_SIZE):
                batch = rows[start : start + BATCH_SIZE]
                response = client.post(endpoint, headers=headers, json=batch)
                response.raise_for_status()
                result.upserted += len(batch)
    except httpx.HTTPStatusError as exc:
        result.error = f"HTTP {exc.response.status_code}: {exc.response.text[:300]}"
    except httpx.HTTPError as exc:
        result.error = str(exc)

    return result
