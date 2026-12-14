import type { EgitimDuzeyi, Ilan } from "@/types/ilan";

export type EgitimFiltresi = "Tümü" | Exclude<EgitimDuzeyi, "Karma">;
export type PuanFiltresi = "Tümü" | "P94" | "P93" | "P3" | "Diğer";

export interface FiltreDurumu {
  egitim: EgitimFiltresi;
  puanTuru: PuanFiltresi;
  adayPuani: string;
  sehir: string;
  arama: string;
  suresiDolanlariGizle: boolean;
  sadeceKaydedilenler: boolean;
}

export interface OzetIstatistikler {
  toplamAktif: number;
  profileUyan: number;
  acilIlan: number;
}

export const VARSAYILAN_FILTRE: FiltreDurumu = {
  egitim: "Tümü",
  puanTuru: "Tümü",
  adayPuani: "",
  sehir: "",
  arama: "",
  suresiDolanlariGizle: true,
  sadeceKaydedilenler: false,
};

const EGITIM_SET = new Set<EgitimFiltresi>(["Tümü", "Ortaöğretim", "Ön Lisans", "Lisans"]);
const PUAN_SET = new Set<PuanFiltresi>(["Tümü", "P94", "P93", "P3", "Diğer"]);

const ANA_PUAN_TURLERI = new Set(["P3", "P93", "P94"]);
const EGITIM_PUAN_ESLESMESI: Record<Exclude<EgitimDuzeyi, "Karma">, string> = {
  Ortaöğretim: "P94",
  "Ön Lisans": "P93",
  Lisans: "P3",
};

const TR_LOWER_MAP: Record<string, string> = { İ: "i", I: "ı" };

/** Türkçe uyumlu küçük harf + aksan duyarlı arama normalizasyonu. */
export function trNormalize(value: string): string {
  return value
    .replace(/[İI]/g, (ch) => TR_LOWER_MAP[ch] ?? ch)
    .toLocaleLowerCase("tr-TR")
    .replace(/\u0307/g, "")
    .trim();
}

export function ilanAnahtari(ilan: Ilan): string {
  return ilan.ilan_hash ?? ilan.kaynak_url;
}

/** SBB oturuma bağlı şifreli detay linki dışarıdan 404 döndüğünden çalışan resmî portala yönlendirir. */
export function resmiPortalUrl(ilan: Ilan): string {
  if (!ilan.kaynak_url || ilan.kaynak_url.includes("ilanDetay.aspx?kod=")) {
    return "https://kamuilan.sbb.gov.tr/";
  }
  return ilan.kaynak_url;
}

export function resmiPortalEtiketi(ilan: Ilan): string {
  if (ilan.kaynak === "Kariyer Kapısı" || ilan.kaynak_url.includes("kariyerkapisi.gov.tr")) {
    return "Kariyer Kapısı İlanı";
  }
  if (ilan.kaynak === "Resmî Gazete" || ilan.kaynak_url.includes("resmigazete.gov.tr")) {
    return "Resmî Gazete İlanı";
  }
  return "SBB Resmî Portalı";
}

export function puanKodlari(ilan: Ilan): string[] {
  return ilan.puan_turu
    ? ilan.puan_turu
        .split(",")
        .map((p) => p.trim().toUpperCase())
        .filter(Boolean)
    : [];
}

/** Yerel saat dilimine göre bugünün YYYY-MM-DD karşılığı. */
export function bugunIso(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function kalanGun(sonTarih: string | null, bugun: string): number | null {
  if (!sonTarih) return null;
  const diff = Date.parse(`${sonTarih}T00:00:00Z`) - Date.parse(`${bugun}T00:00:00Z`);
  return Number.isFinite(diff) ? Math.round(diff / 86_400_000) : null;
}

export function parseAdayPuani(adayPuani: string): number | null {
  const trimmed = adayPuani.trim();
  if (!trimmed) return null;
  const puan = Number(trimmed.replace(",", "."));
  return Number.isFinite(puan) ? puan : null;
}

export function sanitizeStoredFiltre(raw: unknown): FiltreDurumu {
  if (!raw || typeof raw !== "object") return VARSAYILAN_FILTRE;
  const obj = raw as Record<string, unknown>;

  const rawEgitim = (obj.egitimDuzeyi ?? obj.egitim) as EgitimFiltresi;
  const rawPuan = obj.puanTuru as PuanFiltresi;
  const rawArama = obj.anahtarKelime ?? obj.arama;

  return {
    egitim: EGITIM_SET.has(rawEgitim) ? rawEgitim : VARSAYILAN_FILTRE.egitim,
    puanTuru: PUAN_SET.has(rawPuan) ? rawPuan : VARSAYILAN_FILTRE.puanTuru,
    adayPuani: typeof obj.adayPuani === "string" ? obj.adayPuani : VARSAYILAN_FILTRE.adayPuani,
    sehir: typeof obj.sehir === "string" ? obj.sehir : VARSAYILAN_FILTRE.sehir,
    arama: typeof rawArama === "string" ? rawArama : VARSAYILAN_FILTRE.arama,
    suresiDolanlariGizle:
      typeof obj.suresiDolanlariGizle === "boolean"
        ? obj.suresiDolanlariGizle
        : VARSAYILAN_FILTRE.suresiDolanlariGizle,
    sadeceKaydedilenler:
      typeof obj.sadeceKaydedilenler === "boolean"
        ? obj.sadeceKaydedilenler
        : VARSAYILAN_FILTRE.sadeceKaydedilenler,
  };
}

export function hesaplaOzetIstatistikler(
  ilanlar: Ilan[],
  eslesenSayisi: number,
  bugun: string
): OzetIstatistikler {
  let toplamAktif = 0;
  let acilIlan = 0;

  for (const ilan of ilanlar) {
    const aktif = !ilan.son_basvuru_tarihi || ilan.son_basvuru_tarihi >= bugun;
    if (!aktif) continue;
    toplamAktif += 1;
    const kalan = kalanGun(ilan.son_basvuru_tarihi, bugun);
    if (kalan !== null && kalan >= 0 && kalan <= 3) {
      acilIlan += 1;
    }
  }

  return {
    toplamAktif,
    profileUyan: eslesenSayisi,
    acilIlan,
  };
}

function egitimEslesir(ilan: Ilan, secim: EgitimFiltresi): boolean {
  if (secim === "Tümü") return true;
  if (ilan.egitim_duzeyi === secim) return true;
  // Karma ilanlar yalnızca seçilen düzeyin puan türünü içeriyorsa gösterilir
  if (ilan.egitim_duzeyi === "Karma") {
    return puanKodlari(ilan).includes(EGITIM_PUAN_ESLESMESI[secim]);
  }
  return false;
}

function puanTuruEslesir(ilan: Ilan, secim: PuanFiltresi): boolean {
  if (secim === "Tümü") return true;
  const kodlar = puanKodlari(ilan);
  if (secim === "Diğer") {
    return kodlar.length === 0 || kodlar.some((k) => !ANA_PUAN_TURLERI.has(k));
  }
  return kodlar.includes(secim);
}

function adayPuaniEslesir(ilan: Ilan, adayPuani: string): boolean {
  const puan = parseAdayPuani(adayPuani);
  if (puan === null) return true;
  // Taban puanı belirtilmemiş ilanlar gösterilir
  if (ilan.taban_puan === null) return true;
  return ilan.taban_puan <= puan;
}

function aramaMetni(ilan: Ilan): string {
  return trNormalize(
    [
      ilan.kurum_adi,
      ilan.baslik,
      ilan.kadro_unvani ?? "",
      ilan.kaynak,
      ilan.sehir ?? "",
      ilan.puan_turu ?? "",
      ilan.nitelik_kodlari.join(" "),
      ilan.mezuniyet_bolumleri.join(" "),
      ilan.ham_metin ?? "",
    ].join("\n")
  );
}

export function filtreleIlanlar(
  ilanlar: Ilan[],
  filtre: FiltreDurumu,
  bugun: string = bugunIso(),
  favoriUrller?: ReadonlySet<string>
): Ilan[] {
  const sehirSorgu = trNormalize(filtre.sehir);
  const aramaTerimleri = trNormalize(filtre.arama).split(/\s+/).filter(Boolean);

  return ilanlar
    .filter((ilan) => {
      if (
        filtre.sadeceKaydedilenler &&
        (!favoriUrller ||
          (!favoriUrller.has(ilanAnahtari(ilan)) && !favoriUrller.has(ilan.kaynak_url)))
      ) {
        return false;
      }
      if (filtre.suresiDolanlariGizle && ilan.son_basvuru_tarihi && ilan.son_basvuru_tarihi < bugun) {
        return false;
      }
      if (!egitimEslesir(ilan, filtre.egitim)) return false;
      if (!puanTuruEslesir(ilan, filtre.puanTuru)) return false;
      if (!adayPuaniEslesir(ilan, filtre.adayPuani)) return false;
      if (sehirSorgu && !trNormalize(`${ilan.sehir ?? ""} ${ilan.kurum_adi}`).includes(sehirSorgu)) {
        return false;
      }
      if (aramaTerimleri.length > 0) {
        const metin = aramaMetni(ilan);
        if (!aramaTerimleri.every((t) => metin.includes(t))) return false;
      }
      return true;
    })
    .sort((a, b) => (a.son_basvuru_tarihi ?? "9999").localeCompare(b.son_basvuru_tarihi ?? "9999"));
}
