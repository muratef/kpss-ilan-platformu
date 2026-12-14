"""Resmî Gazete 'Çeşitli İlanlar' (resmigazete.gov.tr) KPSS ilan toplayıcısı."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta
import io
import logging
import re
import time

from bs4 import BeautifulSoup
import httpx
from pypdf import PdfReader

from config import REQUEST_HEADERS, REQUEST_TIMEOUT, normalize_whitespace, tr_lower
from parser import build_ilan_record, compute_ilan_hash, passes_kpss_filter

logging.getLogger("pypdf").setLevel(logging.ERROR)

SOURCE_NAME = "Resmî Gazete"
REQUEST_DELAY = 0.35

_EXCLUDE_TITLE_PREFIXES = (
    "icra dairesi",
    "sulh hukuk",
    "asliye hukuk",
    "tüketici mahkemesi",
    "ticaret mahkemesi",
    "ağır ceza",
    "aile mahkemesi",
    "idare mahkemesi",
    "vergi mahkemesi",
    "mahkemesinden",
    "mahkemesi",
    "savcılığı",
    "noterliği",
    "vergi dairesi",
    "satış memurluğu",
    "ihale ilanı",
    "ihale",
    "kamulaştırma",
    "tebligat",
    "kayıp",
    "tasfiye",
    "genel kurul",
    "kadastro",
    "gümrük",
    "kooperatif",
    "derneği",
    "vakfı",
    "vakfından",
    "bankası",
    "bankasından",
    "ticaret sicili",
    "imar planı",
    "kiraya verilecek",
    "satılacaktır",
)

_FACULTY_ONLY_KEYWORDS = (
    "öğretim üyesi alım",
    "öğretim üyesi alınacaktır",
    "öğretim üyeleri alınacaktır",
    "profesör, doçent",
    "doktor öğretim üyesi",
)


@dataclass
class ResmiGazeteResult:
    total_fetched: int
    passed_kpss: int
    filtered_out: int
    skipped_existing: int
    errors: int
    ilanlar: list[dict[str, object]]


def _extract_pdf_text(pdf_bytes: bytes) -> str:
    reader = PdfReader(io.BytesIO(pdf_bytes))
    pages = [(page.extract_text() or "").strip() for page in reader.pages]
    return normalize_whitespace("\n".join(p for p in pages if p))


def _extract_html_text(raw_bytes: bytes) -> str:
    decoded = raw_bytes.decode("utf-8", errors="ignore")
    if "windows-1254" in decoded.lower() or "iso-8859-9" in decoded.lower():
        decoded = raw_bytes.decode("windows-1254", errors="replace")
    soup = BeautifulSoup(decoded, "html.parser")
    for tag in soup(["script", "style", "nav", "footer", "header", "noscript"]):
        tag.decompose()
    return normalize_whitespace(soup.get_text(separator="\n"))


def _clean_kurum_from_rg_title(raw_title: str) -> str:
    """'Rekabet Kurumu Başkanlığından:' -> 'Rekabet Kurumu Başkanlığı'."""
    t = re.sub(r"\s+", " ", raw_title).strip().rstrip(":").strip()
    t = re.sub(r"(?:ndan|nden|dan|den|tan|ten)$", "", t, flags=re.IGNORECASE).strip()
    return t or re.sub(r"\s+", " ", raw_title).strip()


def _extract_baslik_from_text(ham_metin: str, fallback: str) -> str:
    """Resmî Gazete PDF metninin ilk anlamlı ilan başlığı satırını çıkarır."""
    for line in ham_metin.splitlines()[:10]:
        cleaned = normalize_whitespace(line)
        lowered = tr_lower(cleaned)
        if len(cleaned) < 10 or len(cleaned) > 140:
            continue
        if any(
            kw in lowered
            for kw in (
                "alım",
                "sınav",
                "personel",
                "memur",
                "uzman",
                "müfettiş",
                "zabıta",
                "itfaiye",
                "kadro",
            )
        ):
            return cleaned
    return fallback


def scrape_resmi_gazete(
    days_back: int = 7,
    limit: int | None = None,
    existing_hashes: set[str] | None = None,
    existing_urls: set[str] | None = None,
) -> ResmiGazeteResult:
    """Son `days_back` günün Resmî Gazete Çeşitli İlanlar sayfasından KPSS ilanlarını çeker."""
    known_hashes = existing_hashes or set()
    known_urls = existing_urls or set()
    today = date.today()

    candidate_links: list[tuple[str, str]] = []
    seen_urls: set[str] = set()

    with httpx.Client(
        headers=REQUEST_HEADERS,
        timeout=REQUEST_TIMEOUT,
        follow_redirects=True,
    ) as client:
        for offset in range(days_back + 1):
            cur = today - timedelta(days=offset)
            date_str = cur.strftime("%Y%m%d")
            index_url = (
                f"https://www.resmigazete.gov.tr/ilanlar/eskiilanlar/"
                f"{cur.strftime('%Y')}/{cur.strftime('%m')}/{date_str}-4.htm"
            )
            try:
                res = client.get(index_url)
                if res.status_code != 200:
                    continue
                html_text = res.content.decode("windows-1254", errors="replace")
            except Exception:
                continue

            soup = BeautifulSoup(html_text, "html.parser")
            base_dir = index_url.rsplit("/", 1)[0]

            for anchor in soup.find_all("a", href=True):
                title = normalize_whitespace(anchor.get_text(" ", strip=True))
                href = str(anchor["href"]).strip()
                if len(title) < 6:
                    continue
                if not (href.lower().endswith(".pdf") or "-4-" in href.lower()):
                    continue
                low_title = tr_lower(title)
                if any(prefix in low_title for prefix in _EXCLUDE_TITLE_PREFIXES):
                    continue

                if href.startswith("/"):
                    full_url = f"https://www.resmigazete.gov.tr{href}"
                elif href.startswith("http"):
                    full_url = href
                else:
                    full_url = f"{base_dir}/{href}"

                if full_url in seen_urls:
                    continue
                seen_urls.add(full_url)
                candidate_links.append((title, full_url))

        if limit is not None and limit > 0:
            candidate_links = candidate_links[:limit]

        total_fetched = len(candidate_links)
        ilanlar: list[dict[str, object]] = []
        filtered_out = 0
        skipped_existing = 0
        errors = 0

        for raw_title, full_url in candidate_links:
            if full_url in known_urls:
                skipped_existing += 1
                continue

            time.sleep(REQUEST_DELAY)
            try:
                resp = client.get(full_url)
                resp.raise_for_status()
                ct = resp.headers.get("content-type", "").lower()
                if full_url.lower().endswith(".pdf") or "application/pdf" in ct or resp.content.startswith(b"%PDF"):
                    ham_metin = _extract_pdf_text(resp.content)
                else:
                    ham_metin = _extract_html_text(resp.content)
            except Exception:
                errors += 1
                continue

            if not passes_kpss_filter(raw_title, ham_metin):
                filtered_out += 1
                continue

            lowered = tr_lower(ham_metin)
            if any(k in lowered for k in _FACULTY_ONLY_KEYWORDS) and "kpss" not in lowered:
                filtered_out += 1
                continue

            kurum_adi = _clean_kurum_from_rg_title(raw_title)
            baslik = _extract_baslik_from_text(ham_metin, f"{kurum_adi} Personel Alım İlanı")

            record = build_ilan_record(
                kurum_adi=kurum_adi,
                baslik=baslik,
                date_range_text="",
                kaynak_url=full_url,
                ham_metin=ham_metin,
                kaynak=SOURCE_NAME,
            )

            h = str(record["ilan_hash"])
            if h in known_hashes:
                skipped_existing += 1
                continue

            ilanlar.append(record)
            known_hashes.add(h)
            known_urls.add(full_url)

    return ResmiGazeteResult(
        total_fetched=total_fetched,
        passed_kpss=len(ilanlar),
        filtered_out=filtered_out,
        skipped_existing=skipped_existing,
        errors=errors,
        ilanlar=ilanlar,
    )
