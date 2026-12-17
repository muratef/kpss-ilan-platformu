"""İlan metinlerinden KPSS filtresi ve yapılandırılmış alan çıkarımı."""

from __future__ import annotations

from datetime import date, datetime, timezone
import hashlib
import re

from config import KPSS_FILTER_PATTERN, normalize_whitespace, tr_lower, tr_upper

TURKISH_MONTHS: dict[str, int] = {
    "ocak": 1,
    "şubat": 2,
    "mart": 3,
    "nisan": 4,
    "mayıs": 5,
    "haziran": 6,
    "temmuz": 7,
    "ağustos": 8,
    "eylül": 9,
    "ekim": 10,
    "kasım": 11,
    "aralık": 12,
}

PROVINCES: tuple[str, ...] = (
    "Adana",
    "Adıyaman",
    "Afyonkarahisar",
    "Ağrı",
    "Aksaray",
    "Amasya",
    "Ankara",
    "Antalya",
    "Ardahan",
    "Artvin",
    "Aydın",
    "Balıkesir",
    "Bartın",
    "Batman",
    "Bayburt",
    "Bilecik",
    "Bingöl",
    "Bitlis",
    "Bolu",
    "Burdur",
    "Bursa",
    "Çanakkale",
    "Çankırı",
    "Çorum",
    "Denizli",
    "Diyarbakır",
    "Düzce",
    "Edirne",
    "Elazığ",
    "Erzincan",
    "Erzurum",
    "Eskişehir",
    "Gaziantep",
    "Giresun",
    "Gümüşhane",
    "Hakkari",
    "Hatay",
    "Iğdır",
    "Isparta",
    "İstanbul",
    "İzmir",
    "Kahramanmaraş",
    "Karabük",
    "Karaman",
    "Kars",
    "Kastamonu",
    "Kayseri",
    "Kırıkkale",
    "Kırklareli",
    "Kırşehir",
    "Kilis",
    "Kocaeli",
    "Konya",
    "Kütahya",
    "Malatya",
    "Manisa",
    "Mardin",
    "Mersin",
    "Muğla",
    "Muş",
    "Nevşehir",
    "Niğde",
    "Ordu",
    "Osmaniye",
    "Rize",
    "Sakarya",
    "Samsun",
    "Siirt",
    "Sinop",
    "Sivas",
    "Şanlıurfa",
    "Şırnak",
    "Tekirdağ",
    "Tokat",
    "Trabzon",
    "Tunceli",
    "Uşak",
    "Van",
    "Yalova",
    "Yozgat",
    "Zonguldak",
)

_PROVINCE_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    (
        province,
        re.compile(rf"(?<!\w){re.escape(tr_lower(province))}(?!\w)"),
    )
    for province in PROVINCES
]

_PUAN_TURU_RE = re.compile(
    r"\b(?:KPSS\s*[-]?\s*)?(P\s*(?:94|93|3|1|2|4|5|6|7|8|9|10|11|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48))\b"
)

_CARD_DATE_END_RE = re.compile(
    r"(\d{1,2})\s+([a-zçğıöşü]+)\s*\)?\s*$"
)

_EXPLICIT_DATE_RE = re.compile(
    r"\b(\d{1,2})[./](\d{1,2})[./](20\d{2})\b"
)

_DEADLINE_CONTEXT_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(
        r"(?:son\s+başvuru|son\s+müracaat|bitiş\s+tarihi|tarihine\s+kadar|kadar\s+yapılabilecek)[^\n]{0,60}?(\d{1,2})[./](\d{1,2})[./](20\d{2})"
    ),
    re.compile(
        r"(\d{1,2})[./](\d{1,2})[./](20\d{2})\s*(?:tarihine\s+kadar|mesai\s+bitimine\s+kadar|saat\s+\d{1,2}[:.]\d{2})"
    ),
    re.compile(
        r"(\d{1,2})[./](\d{1,2})[./](20\d{2})\s*[-–]\s*(\d{1,2})[./](\d{1,2})[./](20\d{2})"
    ),
)

_DEADLINE_MONTH_TEXT_RE = re.compile(
    r"(\d{1,2})\s+(ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık)\s+(20\d{2})\s*(?:tarihine\s+kadar|mesai\s+bitimine|saat\s+\d)"
)

_TABAN_PUAN_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(
        r"(?:en\s+az|asgari|taban|baraj|minimum)[^\d\n]{0,45}(\d{2,3}(?:[.,]\d{1,2})?)\s*(?:\([^)]+\))?\s*(?:ve\s+üzeri|puan|kpss)"
    ),
    re.compile(
        r"(\d{2,3}(?:[.,]\d{1,2})?)\s*(?:\([^)]+\))?\s*(?:ve\s+üzeri\s+puan|ve\s+üzerinde\s+puan|puan\s+ve\s+üzeri|taban\s+puan)"
    ),
    re.compile(
        r"kpss[^\n.]{0,70}?(?:en\s+az|asgari|taban)?[^\d\n]{0,20}(\d{2,3}(?:[.,]\d{1,2})?)\s*(?:puan|ve\s+üzeri)"
    ),
)

_NITELIK_CONTEXT_RE = re.compile(
    r"(?:nitelik\s*kod(?:u|ları)|aranan\s+nitelik|özel\s+şart)[^\n]{0,120}",
)
_FOUR_DIGIT_RE = re.compile(r"\b([1-9]\d{3})\b")
_KNOWN_OSYM_CODES = {"2001", "3001", "4001", "6225", "7225", "7300"}


def passes_kpss_filter(baslik: str, ham_metin: str) -> bool:
    """Başlık veya ham metinde KPSS, P3, P93 veya P94 geçip geçmediğini kontrol eder."""
    combined = tr_upper(f"{baslik}\n{ham_metin}")
    return bool(KPSS_FILTER_PATTERN.search(combined))


def parse_deadline_from_card(
    date_range_text: str,
    reference_date: date | None = None,
) -> str | None:
    """Karttaki '( 5 Aralık - 22 Aralık)' bilgisinden ISO son başvuru tarihi üretir."""
    if not date_range_text:
        return None

    ref = reference_date or date.today()
    cleaned = tr_lower(date_range_text).strip()
    if "-" in cleaned:
        cleaned = cleaned.split("-")[-1].strip()

    match = _CARD_DATE_END_RE.search(cleaned)
    if not match:
        iso_match = _EXPLICIT_DATE_RE.search(cleaned)
        if iso_match:
            day, month, year = map(int, iso_match.groups())
            try:
                return date(year, month, day).isoformat()
            except ValueError:
                return None
        return None

    day = int(match.group(1))
    month_name = match.group(2)
    month = TURKISH_MONTHS.get(month_name)
    if not month:
        return None

    year = ref.year
    # Aralık ayında yayınlanan ve Ocak/Şubat'ta biten ilanlarda yılı bir sonraki yıla geçir
    if ref.month >= 10 and month <= 3:
        year += 1
    elif ref.month <= 2 and month >= 11:
        year -= 1

    try:
        return date(year, month, day).isoformat()
    except ValueError:
        return None


def extract_deadline_from_text(
    text: str,
    reference_date: date | None = None,
) -> str | None:
    """Resmî Gazete gibi kart tarihi olmayan PDF metinlerinden son başvuru tarihini çıkarır."""
    if not text:
        return None

    ref = reference_date or date.today()
    lowered = tr_lower(text)
    candidates: list[date] = []

    for pat in _DEADLINE_CONTEXT_PATTERNS:
        for match in pat.finditer(lowered):
            groups = match.groups()
            day, month, year = int(groups[-3]), int(groups[-2]), int(groups[-1])
            try:
                dt = date(year, month, day)
            except ValueError:
                continue
            if ref.year - 1 <= dt.year <= ref.year + 2:
                candidates.append(dt)

    for match in _DEADLINE_MONTH_TEXT_RE.finditer(lowered):
        day = int(match.group(1))
        month = TURKISH_MONTHS.get(match.group(2))
        year = int(match.group(3))
        if not month:
            continue
        try:
            dt = date(year, month, day)
        except ValueError:
            continue
        if ref.year - 1 <= dt.year <= ref.year + 2:
            candidates.append(dt)

    if not candidates:
        return None
    future = [d for d in candidates if d >= ref]
    chosen = min(future) if future else max(candidates)
    return chosen.isoformat()


def extract_puan_turleri(text: str) -> str | None:
    """Metindeki KPSS puan türlerini (P3, P93, P94 vb.) ayıklar."""
    if not text:
        return None

    upper_text = tr_upper(text)
    found: list[str] = []
    seen: set[str] = set()

    for match in _PUAN_TURU_RE.finditer(upper_text):
        token = re.sub(r"\s+", "", match.group(1))
        # Yalnızca P1/P2 gibi kısa ifadeler KPSS bağlamı olmadan geçerse gürültü olabilir;
        # P3, P93, P94 her zaman kabul edilir, diğerleri KPSS yakınında aranır.
        if token not in {"P3", "P93", "P94"}:
            start = max(0, match.start() - 30)
            if "KPSS" not in upper_text[start : match.end() + 10]:
                continue
        if token not in seen:
            seen.add(token)
            found.append(token)

    if not found:
        return None

    found.sort(key=lambda code: int(code[1:]))
    return ", ".join(found)


def extract_egitim_duzeyi(text: str, puan_turu: str | None) -> str | None:
    """Eğitim düzeyini (Ortaöğretim, Ön Lisans, Lisans, Karma) belirler."""
    lowered = tr_lower(text)
    # Akademik veya lisansüstü ifadelerin 'lisans' ile çakışmasını önle
    cleaned = re.sub(
        r"\b(?:yüksek\s+lisans|lisansüstü|lisans\s+üstü|doktora)\b",
        " ",
        lowered,
    )

    levels: set[str] = set()
    codes = set(puan_turu.split(", ")) if puan_turu else set()

    if re.search(r"\bortaöğretim\b|\blise\b", cleaned) or "P94" in codes:
        levels.add("Ortaöğretim")
    if re.search(r"\bön\s*lisans\b|\bönlisans\b", cleaned) or "P93" in codes:
        levels.add("Ön Lisans")
    if re.search(r"(?<!ön\s)(?<!ön)\blisans\b", cleaned) or "P3" in codes:
        levels.add("Lisans")

    if len(levels) > 1:
        return "Karma"
    if len(levels) == 1:
        return next(iter(levels))
    return None


def extract_taban_puan(text: str) -> float | None:
    """Metinden KPSS taban puanını (50.00 - 100.00) çıkarır."""
    if not text:
        return None

    lowered = tr_lower(text)
    candidates: list[float] = []

    for pattern in _TABAN_PUAN_PATTERNS:
        for match in pattern.finditer(lowered):
            raw_num = match.group(1).replace(",", ".")
            try:
                value = float(raw_num)
            except ValueError:
                continue
            if 50.0 <= value <= 100.0:
                candidates.append(round(value, 2))

    if not candidates:
        return None
    return min(candidates)


def extract_nitelik_kodlari(text: str) -> list[str]:
    """Metin içindeki ÖSYM nitelik kodlarını (4 haneli) çıkarır."""
    if not text:
        return []

    lowered = tr_lower(text)
    codes: set[str] = set()

    for ctx_match in _NITELIK_CONTEXT_RE.finditer(lowered):
        snippet = ctx_match.group(0)
        for num_match in _FOUR_DIGIT_RE.finditer(snippet):
            code = num_match.group(1)
            if 1990 <= int(code) <= 2035:
                continue
            codes.add(code)

    for known in _KNOWN_OSYM_CODES:
        if re.search(rf"\b{known}\b", lowered):
            codes.add(known)

    return sorted(codes)


def extract_sehir(kurum_adi: str, baslik: str, ham_metin: str) -> str | None:
    """Önce kurum adı ve başlıktan, yoksa metinden net il bilgisini çıkarır."""
    primary = tr_lower(f"{kurum_adi} {baslik}")
    for province, pattern in _PROVINCE_PATTERNS:
        if pattern.search(primary):
            return province

    # Kurum/başlıkta il yoksa metnin ilk kısmına bak; birden fazla il varsa ulusal ilan kabul et
    head = tr_lower(ham_metin[:2500])
    matched_provinces = [
        province for province, pattern in _PROVINCE_PATTERNS if pattern.search(head)
    ]
    if len(matched_provinces) == 1:
        return matched_provinces[0]
    return None


_TITLE_NOISE_RE = re.compile(
    r"\b(?:alacak(?:tır)?|alımı?(?:\s+ilanı)?|ilanı|temin\s+edilecektir|adet)\b\.?",
)
_GENERIC_TITLES = {"", "personel", "düzeltme", "iptal"}


_LOWER_WORDS = {"ve", "ile", "veya"}


def _tr_title(text: str) -> str:
    """Türkçe uyumlu kelime bazlı baş harf büyütme (parantez içi dahil)."""
    words = []
    for word in tr_lower(text).split():
        if word in _LOWER_WORDS:
            words.append(word)
            continue
        prefix = "(" if word.startswith("(") else ""
        core = word[len(prefix):]
        words.append(prefix + (tr_upper(core[0]) + core[1:] if core else core))
    return " ".join(words)


def extract_kadro_unvani(baslik: str) -> str | None:
    """Başlıktan ('30 ZABITA MEMURU ALACAK') kadro unvanını tahmin eder."""
    if not baslik:
        return None
    lowered = tr_lower(baslik)
    if "iptal" in lowered or "düzeltme" in lowered:
        return None
    cleaned = re.sub(r"\d+", " ", lowered)
    cleaned = _TITLE_NOISE_RE.sub(" ", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip(" .-")
    if cleaned in _GENERIC_TITLES:
        return None
    return _tr_title(cleaned)


def parse_rule_based_fields(
    kurum_adi: str,
    baslik: str,
    ham_metin: str,
) -> dict[str, object]:
    """Kural tabanlı (regex) ayrıştırıcı ile zenginleştirilebilir alanları üretir."""
    combined = f"{baslik}\n{ham_metin}"
    puan_turu = extract_puan_turleri(combined)
    return {
        "egitim_duzeyi": extract_egitim_duzeyi(combined, puan_turu),
        "puan_turu": puan_turu,
        "taban_puan": extract_taban_puan(combined),
        "nitelik_kodlari": extract_nitelik_kodlari(combined),
        "mezuniyet_bolumleri": [],
        "kadro_unvani": extract_kadro_unvani(baslik),
        "sehir": extract_sehir(kurum_adi, baslik, ham_metin),
    }


_TCKN_RE = re.compile(r"(?<!\d)[1-9]\d{10}(?!\d)")
_PHONE_RE = re.compile(
    r"(?<!\d)(?:\+90\s*|0\s*)?(?:\(?\s*[2-5]\d{2}\s*\)?[\s.-]*\d{3}[\s.-]*\d{2}[\s.-]*\d{2})(?!\d)"
)
_EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
LEGAL_SAFE_SUMMARY_MAX_CHARS = 550


def compute_ilan_hash(
    kurum_adi: str,
    baslik: str,
    son_basvuru_tarihi: str | None,
) -> str:
    """Kurum + başlık + son başvuru tarihinden kararlı tekilleştirme anahtarı üretir."""
    key = (
        f"{tr_upper(normalize_whitespace(kurum_adi))}|"
        f"{tr_upper(normalize_whitespace(baslik))}|"
        f"{son_basvuru_tarihi or ''}"
    )
    return hashlib.sha256(key.encode("utf-8")).hexdigest()[:32]


def mask_personal_data(text: str) -> str:
    """KVKK güvenliği için T.C. kimlik, telefon ve e-posta bilgilerini maskeler."""
    if not text:
        return ""
    masked = _TCKN_RE.sub("[GİZLİ]", text)
    masked = _EMAIL_RE.sub("[E-POSTA GİZLİ]", masked)
    masked = _PHONE_RE.sub("[TEL GİZLİ]", masked)
    return masked


def build_legal_safe_summary(clean_metin: str, max_chars: int = LEGAL_SAFE_SUMMARY_MAX_CHARS) -> str:
    """Hukuki En Güvenli Mod: Tam ilan metnini kopyalamak yerine kısa bilgilendirme özeti üretir."""
    if not clean_metin:
        return ""
    # Fazla satır sonlarını sadeleştirip okunaklı tek akış özeti çıkar
    compact = re.sub(r"\s+", " ", clean_metin).strip()
    if len(compact) <= max_chars:
        return compact
    cut = compact[:max_chars].rsplit(" ", 1)[0].rstrip(" ,;:-")
    return f"{cut}…"


def build_ilan_record(
    kurum_adi: str,
    baslik: str,
    date_range_text: str,
    kaynak_url: str,
    ham_metin: str,
    son_basvuru_tarihi: str | None = None,
    olusturulma_tarihi: str | None = None,
    kaynak: str = "SBB Kamu İlan",
) -> dict[str, object]:
    """Supabase `ilanlar` tablo şemasıyla uyumlu, Hukuki En Güvenli Mod tekil ilan sözlüğü oluşturur."""
    clean_kurum = normalize_whitespace(kurum_adi)
    clean_baslik = normalize_whitespace(baslik)
    clean_metin = mask_personal_data(normalize_whitespace(ham_metin))

    # Yapılandırılmış alanlar tam metinden çıkarılır, veritabanına yalnızca kısa özet yazılır
    fields = parse_rule_based_fields(clean_kurum, clean_baslik, clean_metin)
    deadline = (
        son_basvuru_tarihi
        or parse_deadline_from_card(date_range_text)
        or extract_deadline_from_text(clean_metin)
    )
    ilan_hash = compute_ilan_hash(clean_kurum, clean_baslik, deadline)
    safe_summary = build_legal_safe_summary(clean_metin)

    return {
        "ilan_hash": ilan_hash,
        "kaynak": kaynak,
        "kurum_adi": clean_kurum,
        "baslik": clean_baslik,
        "kadro_unvani": fields["kadro_unvani"],
        "egitim_duzeyi": fields["egitim_duzeyi"],
        "puan_turu": fields["puan_turu"],
        "taban_puan": fields["taban_puan"],
        "nitelik_kodlari": fields["nitelik_kodlari"],
        "mezuniyet_bolumleri": fields["mezuniyet_bolumleri"],
        "sehir": fields["sehir"],
        "son_basvuru_tarihi": deadline,
        "kaynak_url": kaynak_url,
        "ham_metin": safe_summary,
        "olusturulma_tarihi": olusturulma_tarihi
        or datetime.now(timezone.utc).isoformat(),
    }
