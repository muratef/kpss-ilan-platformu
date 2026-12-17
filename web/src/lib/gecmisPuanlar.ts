import type { Ilan } from "@/types/ilan";

export interface GecmisPuanReferansi {
  baslik: string;
  osymMin: number | null;
  osymMax: number | null;
  sozlesmeliMin: number;
  mulakatMin: number | null;
  donem: string;
  not: string;
}

interface ReferansKaydi {
  anahtarlar: string[];
  egitim?: "Ortaöğretim" | "Ön Lisans" | "Lisans";
  veri: GecmisPuanReferansi;
}

const TR_MAP: Record<string, string> = {
  İ: "i",
  I: "i",
  ı: "i",
  Ş: "s",
  ş: "s",
  Ğ: "g",
  ğ: "g",
  Ü: "u",
  ü: "u",
  Ö: "o",
  ö: "o",
  Ç: "c",
  ç: "c",
};

function normAscii(text: string): string {
  return text
    .replace(/[İIıŞşĞğÜüÖöÇç]/g, (ch) => TR_MAP[ch] ?? ch)
    .toLowerCase()
    .trim();
}

const GECMIS_ARSIV: ReferansKaydi[] = [
  {
    anahtarlar: [
      "bilgisayar muhendisi",
      "yazilim muhendisi",
      "bilisim personeli",
      "cozumleyici",
      "programci",
      "sistem muhendisi",
      "siber guvenlik",
    ],
    egitim: "Lisans",
    veri: {
      baslik: "Bilişim & Yazılım Personeli (Lisans)",
      osymMin: 81.65,
      osymMax: 92.4,
      sozlesmeliMin: 70.0,
      mulakatMin: 72.5,
      donem: "ÖSYM 2023/2 – 2024/1 & 4/B",
      not: "Merkezi atamada taban ~81,65; sözleşmeli bilişim alımlarında 70–73 bandından mülakat çağrısı yapılmıştır.",
    },
  },
  {
    anahtarlar: [
      "mufettis yardimcisi",
      "uzman yardimcisi",
      "denetmen yardimcisi",
      "kontrolor",
      "stajyer muhasebat",
      "kaymakam",
    ],
    egitim: "Lisans",
    veri: {
      baslik: "Müfettiş / Uzman Yardımcısı & Kontrolör (A Grubu)",
      osymMin: 78.5,
      osymMax: 94.0,
      sozlesmeliMin: 75.0,
      mulakatMin: 76.5,
      donem: "Bakanlık & Üst Kurul Giriş Sınavları",
      not: "Kontenjanın 4–20 katı aday yazılı/sözlü sınava çağrılır; çağrı barajı çoğunlukla 76–83 aralığında oluşur.",
    },
  },
  {
    anahtarlar: ["avukat", "hukuk musaviri"],
    egitim: "Lisans",
    veri: {
      baslik: "Avukat (Lisans)",
      osymMin: 84.2,
      osymMax: 93.0,
      sozlesmeliMin: 75.0,
      mulakatMin: 77.5,
      donem: "ÖSYM 2023/2 – 2024/1 & Kurum Alımları",
      not: "Merkezi atamalarda 84+, sözleşmeli kurum alımlarında 75–80 KPSS P3 aralığında kapatmıştır.",
    },
  },
  {
    anahtarlar: ["hemsire", "ebe", "saglik memuru", "fizyoterapist", "diyetisyen"],
    egitim: "Lisans",
    veri: {
      baslik: "Hemşire / Sağlık Personeli (Lisans)",
      osymMin: 69.4,
      osymMax: 82.5,
      sozlesmeliMin: 67.8,
      mulakatMin: 68.0,
      donem: "Sağlık Bakanlığı 2023/5 – 2024/5",
      not: "Büyükşehirlerde 72–76, taşra ve üniversite hastanelerinde 67,8–71 aralığında yerleşimler olmuştur.",
    },
  },
  {
    anahtarlar: ["elektrik", "elektronik muhendisi", "elektrik-elektronik"],
    egitim: "Lisans",
    veri: {
      baslik: "Elektrik-Elektronik Mühendisi",
      osymMin: 83.9,
      osymMax: 93.1,
      sozlesmeliMin: 74.0,
      mulakatMin: 75.5,
      donem: "ÖSYM 2023/2 & KİT Alımları",
      not: "KİT ve bakanlık merkezi atamalarında 83–86+, sözleşmeli alımlarda 74–78 bandında kapatmıştır.",
    },
  },
  {
    anahtarlar: ["makine muhendisi", "insaat muhendisi", "cevre muhendisi", "harita muhendisi"],
    egitim: "Lisans",
    veri: {
      baslik: "Mühendis (Makine / İnşaat / Çevre)",
      osymMin: 82.7,
      osymMax: 91.5,
      sozlesmeliMin: 73.5,
      mulakatMin: 74.0,
      donem: "DSİ, Karayolları & ÖSYM Dönemi",
      not: "Merkezi atamada ~82,7; sözleşmeli kurum alımlarında 74–78 puanla mülakat çağrısı yapılmıştır.",
    },
  },
  {
    anahtarlar: ["zabit katibi", "icra katibi", "katip", "yazi isleri"],
    veri: {
      baslik: "Zabıt / İcra Katibi",
      osymMin: null,
      osymMax: null,
      sozlesmeliMin: 70.0,
      mulakatMin: 70.0,
      donem: "Adalet Bakanlığı Son Dönem",
      not: "Başvuru tabanı 70 KPSS'dir; klavye uygulama sınavını geçen adaylarda nihai puan 74–78 bandında oluşur.",
    },
  },
  {
    anahtarlar: ["infaz ve koruma", "ikm", "gardiyan"],
    veri: {
      baslik: "İnfaz ve Koruma Memuru (İKM)",
      osymMin: null,
      osymMax: null,
      sozlesmeliMin: 70.0,
      mulakatMin: 71.8,
      donem: "Adalet Bakanlığı CTE Son Alımı",
      not: "Mülakat çağrı barajı erkek adaylarda ~71–73, kadın adaylarda ~75–78 puan aralığında oluşmuştur.",
    },
  },
  {
    anahtarlar: ["buro personeli", "buro memuru", "vhki", "veri hazirlama", "idari personel", "memur"],
    egitim: "Lisans",
    veri: {
      baslik: "Büro Personeli / VHKİ (Lisans)",
      osymMin: 76.85,
      osymMax: 88.2,
      sozlesmeliMin: 71.4,
      mulakatMin: 70.0,
      donem: "ÖSYM 2023/2 & Üniversite 4/B",
      not: "Bakanlık büro alımlarında 73–77, üniversite 4/B alımlarında 70–74 bandında kapatmıştır.",
    },
  },
  {
    anahtarlar: ["buro personeli", "tibbi sekreter", "sekreter", "buro yonetimi", "vhki"],
    egitim: "Ön Lisans",
    veri: {
      baslik: "Büro Personeli / Sekreter (Ön Lisans)",
      osymMin: 72.4,
      osymMax: 84.1,
      sozlesmeliMin: 68.2,
      mulakatMin: 69.5,
      donem: "Sağlık Bakanlığı & Üniversite 4/B",
      not: "Üniversite ve kurum 4/B alımlarında KPSS P93 69–75 bandında yerleşimler görülmüştür.",
    },
  },
  {
    anahtarlar: ["tekniker", "teknisyen", "saglik teknikeri"],
    veri: {
      baslik: "Tekniker / Teknisyen",
      osymMin: 74.5,
      osymMax: 86.0,
      sozlesmeliMin: 68.5,
      mulakatMin: 70.0,
      donem: "ÖSYM 2023/2 & 4/B Alımları",
      not: "Branşa göre değişmekle birlikte sözleşmeli alımlarda 68,5–76 puan aralığında kapatmıştır.",
    },
  },
  {
    anahtarlar: ["koruma ve guvenlik", "guvenlik gorevlisi", "ozel guvenlik"],
    veri: {
      baslik: "Koruma ve Güvenlik Görevlisi",
      osymMin: 72.8,
      osymMax: 81.5,
      sozlesmeliMin: 66.5,
      mulakatMin: 67.0,
      donem: "KYK, Üniversite & Bakanlık 4/B",
      not: "Sözleşmeli güvenlik alımlarında erkek adaylarda ~67–72, kadın adaylarda ~73–77 aralığında kapatmıştır.",
    },
  },
  {
    anahtarlar: ["destek personeli", "temizlik", "hizmetli", "asci", "sofor", "bakim", "kalorifer"],
    veri: {
      baslik: "Destek Personeli (Hizmetli / Şoför / Aşçı)",
      osymMin: 71.2,
      osymMax: 82.0,
      sozlesmeliMin: 65.4,
      mulakatMin: 66.0,
      donem: "Üniversite & Bakanlık 4/B",
      not: "Mülakatsız KPSS sıralamalı 4/B destek personeli alımlarında 66–74 puan aralığında atamalar olmuştur.",
    },
  },
];

/** İlanın kadro başlığı ve eğitim düzeyine göre geçmiş ÖSYM/4B taban puan referansını döndürür. */
export function gecmisPuanBul(ilan: Ilan): GecmisPuanReferansi | null {
  const metin = normAscii(
    [ilan.kadro_unvani ?? "", ilan.baslik, ilan.mezuniyet_bolumleri.join(" ")].join(" ")
  );

  for (const kayit of GECMIS_ARSIV) {
    if (
      kayit.egitim &&
      ilan.egitim_duzeyi &&
      ilan.egitim_duzeyi !== "Karma" &&
      kayit.egitim !== ilan.egitim_duzeyi
    ) {
      continue;
    }
    if (kayit.anahtarlar.some((kw) => metin.includes(kw))) {
      return kayit.veri;
    }
  }

  if (ilan.egitim_duzeyi === "Lisans") {
    return {
      baslik: "Genel Lisans Kamu Alımları (P3)",
      osymMin: 74.5,
      osymMax: 86.0,
      sozlesmeliMin: 70.0,
      mulakatMin: 70.0,
      donem: "ÖSYM & Bakanlık 2023–2024 Referansı",
      not: "Lisans 4/B ve kurum alımlarında taban puanlar kurum ve şehre göre çoğunlukla 70–78 aralığındadır.",
    };
  }
  if (ilan.egitim_duzeyi === "Ön Lisans") {
    return {
      baslik: "Genel Ön Lisans Kamu Alımları (P93)",
      osymMin: 72.0,
      osymMax: 83.5,
      sozlesmeliMin: 68.0,
      mulakatMin: 69.0,
      donem: "ÖSYM & Bakanlık 2023–2024 Referansı",
      not: "Ön lisans 4/B alımlarında ortalama taban puanlar 68–75 KPSS P93 bandında seyretmektedir.",
    };
  }
  if (ilan.egitim_duzeyi === "Ortaöğretim") {
    return {
      baslik: "Genel Ortaöğretim Kamu Alımları (P94)",
      osymMin: 71.0,
      osymMax: 82.0,
      sozlesmeliMin: 66.0,
      mulakatMin: 67.5,
      donem: "ÖSYM & Bakanlık 2023–2024 Referansı",
      not: "Lise mezunu 4/B alımlarında taban puanlar çoğunlukla 66–75 KPSS P94 bandında oluşmaktadır.",
    };
  }

  return null;
}

export type PuanKiyasDurumu = "guclu" | "sinirda" | "dusuk";

export interface PuanKiyasSonucu {
  durum: PuanKiyasDurumu;
  etiket: string;
}

export interface GecmisArsivOgesi extends GecmisPuanReferansi {
  id: string;
  egitim: "Ortaöğretim" | "Ön Lisans" | "Lisans" | "Tümü";
}

/** Karşılaştırma sayfası için tüm geçmiş ÖSYM / 4B kadro arşivini döndürür. */
export function tumGecmisPuanArsivi(): GecmisArsivOgesi[] {
  return GECMIS_ARSIV.map((item, idx) => ({
    id: `kadro-${idx + 1}`,
    egitim: item.egitim ?? "Tümü",
    ...item.veri,
  }));
}

/** Adayın KPSS puanını geçmiş 4/B ve ÖSYM taban puanıyla kıyaslar. */
export function gecmisPuanKiyasla(
  adayPuani: number | null,
  ref: GecmisPuanReferansi | null
): PuanKiyasSonucu | null {
  if (adayPuani === null || !ref) return null;

  const hedef = ref.osymMin ?? ref.sozlesmeliMin;
  if (adayPuani >= hedef) {
    return { durum: "guclu", etiket: "Geçmiş tabanın üstünde" };
  }
  if (adayPuani >= ref.sozlesmeliMin) {
    return { durum: "sinirda", etiket: "Sözleşmeli / mülakat bandında" };
  }
  return { durum: "dusuk", etiket: "Geçmiş tabanın altında" };
}
