"""kamuilan.sbb.gov.tr aktif ilan tarayıcısı ve PDF/HTML detay okuyucusu."""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import dataclass
import io
import logging
import time

from bs4 import BeautifulSoup
import httpx
from pypdf import PdfReader

from config import (
    BASE_URL,
    LIST_URL,
    MAX_WORKERS,
    REQUEST_DELAY_SECONDS,
    REQUEST_HEADERS,
    REQUEST_TIMEOUT,
    normalize_whitespace,
    tr_upper,
)
from parser import (
    build_ilan_record,
    compute_ilan_hash,
    parse_deadline_from_card,
    passes_kpss_filter,
)

logging.getLogger("pypdf").setLevel(logging.ERROR)


@dataclass(frozen=True)
class RawListing:
    kurum_adi: str
    baslik: str
    date_range_text: str
    kaynak_url: str


@dataclass
class ScrapeResult:
    total_fetched: int
    passed_kpss: int
    filtered_out: int
    errors: int
    ilanlar: list[dict[str, object]]
    skipped_existing: int = 0


def _extract_pdf_text(pdf_bytes: bytes) -> str:
    """PDF baytlarından tüm sayfaların seçilebilir metnini çıkarır."""
    reader = PdfReader(io.BytesIO(pdf_bytes))
    pages: list[str] = []
    for page in reader.pages:
        page_text = page.extract_text() or ""
        if page_text.strip():
            pages.append(page_text)
    return normalize_whitespace("\n".join(pages))


def _extract_html_text(html_text: str) -> str:
    """HTML detay sayfasından metni çıkarır; 404 sayfasıysa boş döner."""
    if "Aradığınız sayfa bulunamadı" in html_text or "404 :" in html_text:
        return ""
    soup = BeautifulSoup(html_text, "html.parser")
    for tag in soup(["script", "style", "noscript"]):
        tag.decompose()
    return normalize_whitespace(soup.get_text(separator="\n"))


def fetch_active_listings(client: httpx.Client) -> list[RawListing]:
    """Ana sayfadaki #nav2 zaman tünelinden aktif tüm ilanları çeker."""
    response = client.get(LIST_URL)
    response.raise_for_status()

    soup = BeautifulSoup(response.text, "html.parser")
    timeline = soup.select_one("ul#nav2")
    if timeline is None:
        raise RuntimeError("Ana sayfada aktif ilan listesi (#nav2) bulunamadı.")

    listings: list[RawListing] = []
    seen_urls: set[str] = set()
    seen_keys: set[tuple[str, str, str]] = set()

    for anchor in timeline.select("a[href*='ilanDetay.aspx']"):
        href = (anchor.get("href") or "").strip()
        if not href:
            continue

        # Percent-encoded kod parametresini bozmadan mutlak URL oluştur
        kaynak_url = href if href.startswith("http") else f"{BASE_URL}/{href.lstrip('/')}"

        kurum_el = anchor.select_one("p.alt_p1")
        title_el = anchor.select_one("p.alt_p2")
        if kurum_el is None or title_el is None:
            continue

        kurum_adi = normalize_whitespace(kurum_el.get_text(" ", strip=True))

        date_em = title_el.select_one("em")
        date_range_text = (
            normalize_whitespace(date_em.get_text(" ", strip=True))
            if date_em is not None
            else ""
        )
        if date_em is not None:
            date_em.extract()

        baslik = normalize_whitespace(title_el.get_text(" ", strip=True))
        if not kurum_adi or not baslik:
            continue

        dedup_key = (tr_upper(kurum_adi), tr_upper(baslik), tr_upper(date_range_text))
        if kaynak_url in seen_urls or dedup_key in seen_keys:
            continue

        seen_urls.add(kaynak_url)
        seen_keys.add(dedup_key)
        listings.append(
            RawListing(
                kurum_adi=kurum_adi,
                baslik=baslik,
                date_range_text=date_range_text,
                kaynak_url=kaynak_url,
            )
        )

    return listings


def fetch_detail_text(client: httpx.Client, kaynak_url: str) -> str:
    """Aynı oturum çerezleri ve Referer başlığıyla ilan detayını (PDF/HTML) okur."""
    time.sleep(REQUEST_DELAY_SECONDS)
    response = client.get(kaynak_url, headers={"Referer": LIST_URL})
    response.raise_for_status()

    content_type = response.headers.get("content-type", "").lower()
    raw_bytes = response.content

    if "application/pdf" in content_type or raw_bytes.startswith(b"%PDF"):
        return _extract_pdf_text(raw_bytes)
    return _extract_html_text(response.text)


def _process_listing(
    client: httpx.Client,
    listing: RawListing,
) -> tuple[RawListing, str, bool]:
    """Tek bir ilanın detay metnini indirip ham metin ve hata bilgisini döner."""
    try:
        ham_metin = fetch_detail_text(client, listing.kaynak_url)
        return listing, ham_metin, False
    except Exception:
        return listing, "", True


def scrape_kpss_ilanlar(
    limit: int | None = None,
    existing_hashes: set[str] | None = None,
) -> ScrapeResult:
    """Aktif ilanları çeker; zaten kayıtlı olanları atlayıp yalnızca yenilerin PDF'ini indirir."""
    known = existing_hashes or set()

    with httpx.Client(
        headers=REQUEST_HEADERS,
        timeout=REQUEST_TIMEOUT,
        follow_redirects=True,
    ) as client:
        listings = fetch_active_listings(client)
        if limit is not None and limit > 0:
            listings = listings[:limit]

        total_fetched = len(listings)
        pending: list[RawListing] = []
        skipped_existing = 0

        for item in listings:
            deadline = parse_deadline_from_card(item.date_range_text)
            ilan_hash = compute_ilan_hash(item.kurum_adi, item.baslik, deadline)
            if ilan_hash in known:
                skipped_existing += 1
                continue
            pending.append(item)

        results_by_index: dict[int, tuple[RawListing, str, bool]] = {}

        if pending:
            with ThreadPoolExecutor(max_workers=MAX_WORKERS) as executor:
                future_to_idx = {
                    executor.submit(_process_listing, client, item): idx
                    for idx, item in enumerate(pending)
                }
                for future in as_completed(future_to_idx):
                    idx = future_to_idx[future]
                    results_by_index[idx] = future.result()

    ilanlar: list[dict[str, object]] = []
    filtered_out = 0
    errors = 0

    for idx in range(len(pending)):
        listing, ham_metin, had_error = results_by_index[idx]
        if had_error:
            errors += 1

        # Bilgi kirliliğini önlemek için KPSS/P3/P93/P94 geçmeyen ilanları kaydetmeden ele
        if not passes_kpss_filter(listing.baslik, ham_metin):
            filtered_out += 1
            continue

        record = build_ilan_record(
            kurum_adi=listing.kurum_adi,
            baslik=listing.baslik,
            date_range_text=listing.date_range_text,
            kaynak_url=listing.kaynak_url,
            ham_metin=ham_metin,
        )
        ilanlar.append(record)

    return ScrapeResult(
        total_fetched=total_fetched,
        passed_kpss=len(ilanlar),
        filtered_out=filtered_out,
        errors=errors,
        ilanlar=ilanlar,
        skipped_existing=skipped_existing,
    )
