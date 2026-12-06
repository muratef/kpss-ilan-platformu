"""Gemini API (structured JSON output) ile ilan alanlarını zenginleştiren isteğe bağlı katman.

`GEMINI_API_KEY` tanımlı değilse hiçbir şey yapmaz; kural tabanlı sonuçlar korunur.
"""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
import json
import os
import re

import httpx

from parser import PROVINCES
from config import tr_lower

GEMINI_ENDPOINT = (
    "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
)
DEFAULT_MODEL = "gemini-2.5-flash"
MAX_INPUT_CHARS = 30_000
VALID_EGITIM = {"Ortaöğretim", "Ön Lisans", "Lisans", "Karma"}
_PROVINCE_LOOKUP = {tr_lower(p): p for p in PROVINCES}
_PUAN_TOKEN_RE = re.compile(r"P\s*(\d{1,3})", re.IGNORECASE)

RESPONSE_SCHEMA: dict[str, object] = {
    "type": "OBJECT",
    "properties": {
        "egitim_duzeyi": {
            "type": "STRING",
            "nullable": True,
            "enum": sorted(VALID_EGITIM),
            "description": "Birden fazla öğrenim düzeyi aranıyorsa 'Karma'.",
        },
        "puan_turu": {
            "type": "ARRAY",
            "items": {"type": "STRING"},
            "description": "KPSS puan türleri, ör. ['P3', 'P93', 'P94'].",
        },
        "taban_puan": {
            "type": "NUMBER",
            "nullable": True,
            "description": "İlandaki en düşük KPSS taban puanı (50-100). Yoksa null.",
        },
        "nitelik_kodlari": {
            "type": "ARRAY",
            "items": {"type": "STRING"},
            "description": "ÖSYM 4 haneli nitelik kodları.",
        },
        "mezuniyet_bolumleri": {
            "type": "ARRAY",
            "items": {"type": "STRING"},
            "description": "Aranan mezuniyet bölüm/program adları.",
        },
        "kadro_unvani": {
            "type": "STRING",
            "nullable": True,
            "description": "Ana kadro/pozisyon unvanı; birden fazlaysa virgülle.",
        },
        "sehir": {
            "type": "STRING",
            "nullable": True,
            "description": "Görev yerinin tek ili; ülke geneli ise null.",
        },
    },
    "required": [
        "egitim_duzeyi",
        "puan_turu",
        "taban_puan",
        "nitelik_kodlari",
        "mezuniyet_bolumleri",
        "kadro_unvani",
        "sehir",
    ],
}

PROMPT_TEMPLATE = """Aşağıdaki Türk kamu personel alım ilanını analiz et ve yalnızca istenen JSON alanlarını doldur.
Metinde açıkça geçmeyen bilgiyi uydurma; bilinmiyorsa null veya boş liste kullan.

Kurum: {kurum}
Başlık: {baslik}

İlan metni:
{metin}
"""


@dataclass
class EnrichmentStats:
    enabled: bool = False
    succeeded: int = 0
    failed: int = 0


def is_enabled() -> bool:
    return bool(os.environ.get("GEMINI_API_KEY", "").strip())


def _sanitize(raw: dict[str, object]) -> dict[str, object]:
    """Model çıktısını şema kurallarına göre doğrular; geçersiz alanları atar."""
    clean: dict[str, object] = {}

    egitim = raw.get("egitim_duzeyi")
    if isinstance(egitim, str) and egitim in VALID_EGITIM:
        clean["egitim_duzeyi"] = egitim

    puanlar = raw.get("puan_turu")
    if isinstance(puanlar, list):
        codes = sorted(
            {f"P{m.group(1)}" for p in puanlar if isinstance(p, str) for m in [_PUAN_TOKEN_RE.search(p)] if m},
            key=lambda c: int(c[1:]),
        )
        if codes:
            clean["puan_turu"] = ", ".join(codes)

    taban = raw.get("taban_puan")
    if isinstance(taban, (int, float)) and 50 <= float(taban) <= 100:
        clean["taban_puan"] = round(float(taban), 2)

    kodlar = raw.get("nitelik_kodlari")
    if isinstance(kodlar, list):
        valid = sorted({k.strip() for k in kodlar if isinstance(k, str) and re.fullmatch(r"\d{4}", k.strip())})
        if valid:
            clean["nitelik_kodlari"] = valid

    bolumler = raw.get("mezuniyet_bolumleri")
    if isinstance(bolumler, list):
        valid_b = [b.strip() for b in bolumler if isinstance(b, str) and b.strip()]
        if valid_b:
            clean["mezuniyet_bolumleri"] = list(dict.fromkeys(valid_b))[:60]

    unvan = raw.get("kadro_unvani")
    if isinstance(unvan, str) and unvan.strip():
        clean["kadro_unvani"] = unvan.strip()[:200]

    sehir = raw.get("sehir")
    if isinstance(sehir, str):
        canonical = _PROVINCE_LOOKUP.get(tr_lower(sehir.strip()))
        if canonical:
            clean["sehir"] = canonical

    return clean


def _call_gemini(client: httpx.Client, record: dict[str, object]) -> dict[str, object]:
    api_key = os.environ["GEMINI_API_KEY"].strip()
    model = os.environ.get("GEMINI_MODEL", DEFAULT_MODEL).strip() or DEFAULT_MODEL
    prompt = PROMPT_TEMPLATE.format(
        kurum=record.get("kurum_adi", ""),
        baslik=record.get("baslik", ""),
        metin=str(record.get("ham_metin", ""))[:MAX_INPUT_CHARS],
    )
    body = {
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0,
            "responseMimeType": "application/json",
            "responseSchema": RESPONSE_SCHEMA,
        },
    }
    response = client.post(
        GEMINI_ENDPOINT.format(model=model),
        headers={"x-goog-api-key": api_key},
        json=body,
    )
    response.raise_for_status()
    payload = response.json()
    text = payload["candidates"][0]["content"]["parts"][0]["text"]
    return _sanitize(json.loads(text))


def enrich_records(records: list[dict[str, object]]) -> EnrichmentStats:
    """Kayıtları yerinde zenginleştirir. Hata alan kayıtta regex sonuçları korunur."""
    stats = EnrichmentStats(enabled=is_enabled())
    if not stats.enabled or not records:
        return stats

    with httpx.Client(timeout=60.0) as client:

        def worker(record: dict[str, object]) -> bool:
            try:
                record.update(_call_gemini(client, record))
                return True
            except Exception:
                return False

        with ThreadPoolExecutor(max_workers=3) as executor:
            results = list(executor.map(worker, records))

    stats.succeeded = sum(results)
    stats.failed = len(results) - stats.succeeded
    return stats
