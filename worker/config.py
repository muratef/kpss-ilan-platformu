"""Yapılandırma sabitleri ve Türkçe metin normalizasyon yardımcıları."""

import re

BASE_URL = "https://kamuilan.sbb.gov.tr"
LIST_URL = f"{BASE_URL}/"

REQUEST_TIMEOUT = 25.0
MAX_WORKERS = 3
REQUEST_DELAY_SECONDS = 0.15

REQUEST_HEADERS: dict[str, str] = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/pdf,*/*;q=0.8",
    "Accept-Language": "tr-TR,tr;q=0.9,en-US;q=0.8,en;q=0.7",
}

# KPSS filtresi: Başlık veya metinde bu ifadelerden biri mutlaka geçmelidir.
KPSS_FILTER_PATTERN = re.compile(
    r"\bKPSS\b|\bKPSS\s*[-]?\s*P(?:3|93|94)\b|\bP(?:3|93|94)\b"
)

_TR_UPPER_MAP = str.maketrans({"i": "İ", "ı": "I"})
_TR_LOWER_MAP = str.maketrans({"İ": "i", "I": "ı"})


def tr_upper(text: str) -> str:
    """Türkçe karakter kurallarına uygun büyük harf dönüşümü."""
    if not text:
        return ""
    return text.translate(_TR_UPPER_MAP).upper().replace("\u0307", "")


def tr_lower(text: str) -> str:
    """Türkçe karakter kurallarına uygun küçük harf dönüşümü."""
    if not text:
        return ""
    return text.translate(_TR_LOWER_MAP).lower().replace("\u0307", "")


def normalize_whitespace(text: str) -> str:
    """Satır içi fazla boşlukları ve art arda boş satırları temizler."""
    if not text:
        return ""
    lines = [re.sub(r"[ \t\r\f\v]+", " ", line).strip() for line in text.splitlines()]
    cleaned_lines: list[str] = []
    empty_run = 0
    for line in lines:
        if not line:
            empty_run += 1
            if empty_run <= 1:
                cleaned_lines.append("")
        else:
            empty_run = 0
            cleaned_lines.append(line)
    return "\n".join(cleaned_lines).strip()
