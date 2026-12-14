"""Kariyer Kapısı (kariyerkapisi.gov.tr) herkese açık JSON API toplayıcısı."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date
import html
import re
import time

import httpx

from config import REQUEST_HEADERS, REQUEST_TIMEOUT, normalize_whitespace
from parser import build_ilan_record, compute_ilan_hash, passes_kpss_filter

SOURCE_NAME = "Kariyer Kapısı"
SITE_URL = "https://kariyerkapisi.gov.tr"
LIST_API = "https://api.kariyerkapisi.gov.tr/api/ilan/SearchIlanPublic"
DETAIL_API = "https://api.kariyerkapisi.gov.tr/api/ilan/GetIlanPreviewPublic"
DETAIL_PAGE_PREFIX = f"{SITE_URL}/IlanDetay?i="
REQUEST_DELAY = 0.5
EXCLUDED_TYPES = {"Yurt Dışı Eğitim İlanları"}

_BBCODE_TAG_RE = re.compile(
    r"\[/?(?:b|i|u|s|strike|size|color|font|justify|center|left|right|align|indent|"
    r"table|tr|td|th|list|ul|ol|li|quote|code|img|h[1-6]|sup|sub|hr|p|span|email|url|br)"
    r"(?:[= ][^\]]*)?\]",
    re.IGNORECASE,
)


@dataclass
class KariyerResult:
    total_fetched: int
    passed_kpss: int
    filtered_out: int
    skipped_existing: int
    errors: int
    ilanlar: list[dict[str, object]]


def _clean_bbcode(raw: str | None) -> str:
    """Kariyer Kapısı BBCode ilan metnini okunaklı düz metne çevirir."""
    if not raw:
        return ""
    text = raw.replace("\r\n", "\n").replace("\r", "\n")
    text = re.sub(
        r"\[url=([^\]]*)\](.*?)\[/url\]",
        lambda m: f"{_BBCODE_TAG_RE.sub('', m.group(2)).strip()} ({m.group(1).strip()})"
        if m.group(1).strip()
        else _BBCODE_TAG_RE.sub("", m.group(2)).strip(),
        text,
        flags=re.IGNORECASE | re.DOTALL,
    )
    text = re.sub(r"\[\*\]", "\n- ", text)
    text = re.sub(
        r"\[/?(?:br|hr)\s*/?\]|\[/(?:li|p|tr|h[1-6]|quote)\]",
        "\n",
        text,
        flags=re.IGNORECASE,
    )
    text = re.sub(r"\[/t[dh]\]", " | ", text, flags=re.IGNORECASE)
    text = _BBCODE_TAG_RE.sub("", text)
    text = html.unescape(text).replace("\xa0", " ")
    return normalize_whitespace(text)


def _iso_date(raw: str | None) -> str | None:
    if not raw:
        return None
    match = re.match(r"(\d{4}-\d{2}-\d{2})", raw.strip())
    return match.group(1) if match else None


def _clean_title(kurum: str, baslik: str) -> str:
    baslik = normalize_whitespace(baslik)
    prefix = f"{kurum} - "
    if kurum and baslik.startswith(prefix):
        return baslik[len(prefix) :].strip()
    return baslik


def scrape_kariyer_kapisi(
    limit: int | None = None,
    existing_hashes: set[str] | None = None,
) -> KariyerResult:
    """Kariyer Kapısı aktif ilanlarını çeker, KPSS filtresinden geçirir."""
    known = existing_hashes or set()
    today_iso = date.today().isoformat()
    headers = {
        **REQUEST_HEADERS,
        "Accept": "application/json",
        "Content-Type": "application/json",
        "Origin": SITE_URL,
        "Referer": f"{SITE_URL}/isealim",
    }

    with httpx.Client(headers=headers, timeout=REQUEST_TIMEOUT, follow_redirects=True) as client:
        resp = client.post(
            LIST_API,
            json={"krM_ID": 0, "searchText": "", "il": "0", "ilanTuru": "0"},
        )
        resp.raise_for_status()
        items = resp.json()
        if not isinstance(items, list):
            raise RuntimeError("Kariyer Kapısı liste yanıtı beklenen JSON dizisi değil.")

        # Yurt dışı eğitim ve süresi geçmiş kayıtları ele
        active_items: list[dict[str, object]] = []
        for item in items:
            if not isinstance(item, dict) or not item.get("guid"):
                continue
            if str(item.get("ilanTuru") or "").strip() in EXCLUDED_TYPES:
                continue
            deadline = _iso_date(str(item.get("bitTarih") or ""))
            if deadline and deadline < today_iso:
                continue
            active_items.append(item)

        if limit is not None and limit > 0:
            active_items = active_items[:limit]

        total_fetched = len(active_items)
        ilanlar: list[dict[str, object]] = []
        filtered_out = 0
        skipped_existing = 0
        errors = 0

        for item in active_items:
            guid = str(item["guid"]).strip()
            kurum = normalize_whitespace(str(item.get("kurumAdi") or ""))
            baslik = _clean_title(kurum, str(item.get("ilanBaslik") or ""))
            deadline = _iso_date(str(item.get("bitTarih") or ""))

            if not kurum or not baslik:
                filtered_out += 1
                continue

            ilan_hash = compute_ilan_hash(kurum, baslik, deadline)
            if ilan_hash in known:
                skipped_existing += 1
                continue

            time.sleep(REQUEST_DELAY)
            try:
                detail_resp = client.post(DETAIL_API, json={"ilanGuid": guid})
                if detail_resp.status_code in (403, 429):
                    # Erişim sınırına takılırsa kalanı zorlamadan dur
                    errors += 1
                    break
                detail_resp.raise_for_status()
                detay = detail_resp.json()
                if not isinstance(detay, dict):
                    errors += 1
                    continue
            except Exception:
                errors += 1
                continue

            kurum_detay = normalize_whitespace(str(detay.get("kurumAdi") or kurum))
            ham_metin = _clean_bbcode(detay.get("ilanMetni"))
            deadline_detay = _iso_date(str(detay.get("bitTarih") or "")) or deadline

            # Başvurulu ilanlar doğrudan IlanDetay?i=<guid>, duyuru tipindekiler basvuruLinki
            if item.get("ilanTipi") == 1 or not str(detay.get("basvuruLinki") or "").startswith("http"):
                kaynak_url = f"{DETAIL_PAGE_PREFIX}{guid}"
            else:
                kaynak_url = str(detay.get("basvuruLinki")).strip()

            if not passes_kpss_filter(baslik, ham_metin):
                filtered_out += 1
                continue

            record = build_ilan_record(
                kurum_adi=kurum_detay,
                baslik=baslik,
                date_range_text="",
                kaynak_url=kaynak_url,
                ham_metin=ham_metin,
                son_basvuru_tarihi=deadline_detay,
                kaynak=SOURCE_NAME,
            )
            ilanlar.append(record)
            known.add(str(record["ilan_hash"]))

    return KariyerResult(
        total_fetched=total_fetched,
        passed_kpss=len(ilanlar),
        filtered_out=filtered_out,
        skipped_existing=skipped_existing,
        errors=errors,
        ilanlar=ilanlar,
    )
