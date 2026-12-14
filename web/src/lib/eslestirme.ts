import {
  parseAdayPuani,
  puanKodlari,
  trNormalize,
  type FiltreDurumu,
} from "@/lib/filtre";
import type { EgitimDuzeyi, Ilan } from "@/types/ilan";

export type EslestirmeDurumu = "uygun" | "kontrol" | "uymadi" | "notr";

export interface EslestirmeSonucu {
  durum: EslestirmeDurumu;
  etiket: string;
  ozetNeden: string;
  nedenler: string[];
  uyarilar: string[];
}

const EGITIM_PUAN_ESLESMESI: Record<Exclude<EgitimDuzeyi, "Karma">, string> = {
  Ortaöğretim: "P94",
  "Ön Lisans": "P93",
  Lisans: "P3",
};

const ANA_PUAN_TURLERI = new Set(["P3", "P93", "P94"]);

/** İlan metninde başvuru engelleyici olabilecek kritik özel şartları tespit eder. */
function ozelSartUyarilari(ilan: Ilan): { kritik: string[]; bilgi: string[] } {
  const metin = trNormalize(`${ilan.baslik} ${ilan.ham_metin ?? ""}`);
  if (!metin) return { kritik: [], bilgi: [] };
  const kritik: string[] = [];
  const bilgi: string[] = [];

  if (/\byds\b|\byökdil\b|yabancı dil/.test(metin)) {
    kritik.push("Yabancı dil (YDS/YÖKDİL) şartı geçiyor");
  }
  if (/35 yaş|30 yaş|yaşını doldurmamış/.test(metin)) {
    bilgi.push("Yaş sınırı şartı bulunuyor");
  }
  if (/sözlü sınav|mülakat/.test(metin)) {
    bilgi.push("Sözlü sınav / mülakat içeriyor");
  }
  if (/sertifika|ehliyet|sürücü belgesi|özel güvenlik kimlik/.test(metin)) {
    bilgi.push("Belge / sertifika şartı aranıyor");
  }

  return { kritik: kritik.slice(0, 2), bilgi: bilgi.slice(0, 2) };
}

/** Kullanıcının profil filtrelerine göre ilan için Uygun / Kontrol Et / Uymadı değerlendirmesi yapar. */
export function degerlendirIlan(ilan: Ilan, filtre: FiltreDurumu): EslestirmeSonucu {
  const adayPuani = parseAdayPuani(filtre.adayPuani);
  const profilGirildi =
    filtre.egitim !== "Tümü" || filtre.puanTuru !== "Tümü" || adayPuani !== null;

  const { kritik, bilgi } = ozelSartUyarilari(ilan);
  const uyarilar = [...kritik, ...bilgi];

  if (!profilGirildi) {
    return {
      durum: "notr",
      etiket: "Profil Girilmedi",
      ozetNeden: "Kişisel uyumluluk için sol panelden eğitim veya KPSS puanını seç.",
      nedenler: [],
      uyarilar,
    };
  }

  const olumsuzluklar: string[] = [];
  const kontroller: string[] = [];
  const olumlular: string[] = [];

  const kodlar = puanKodlari(ilan);

  // 1. Eğitim düzeyi kontrolü
  if (filtre.egitim !== "Tümü") {
    if (ilan.egitim_duzeyi === filtre.egitim) {
      olumlular.push(`${filtre.egitim} düzeyi eşleşiyor`);
    } else if (ilan.egitim_duzeyi === "Karma") {
      const beklenenPuan = EGITIM_PUAN_ESLESMESI[filtre.egitim];
      if (kodlar.includes(beklenenPuan)) {
        kontroller.push(`Karma ilan — ${filtre.egitim} (${beklenenPuan}) kadrolarını metinden kontrol et`);
      } else {
        olumsuzluklar.push(`Karma ilanda ${filtre.egitim} (${beklenenPuan}) puanı görünmüyor`);
      }
    } else if (ilan.egitim_duzeyi) {
      olumsuzluklar.push(`Eğitim düzeyi uymuyor (İlan: ${ilan.egitim_duzeyi})`);
    } else {
      kontroller.push("Eğitim düzeyi metinde net ayrıştırılamadı");
    }
  }

  // 2. Puan türü kontrolü
  if (filtre.puanTuru !== "Tümü") {
    if (filtre.puanTuru === "Diğer") {
      const digerVar = kodlar.length === 0 || kodlar.some((k) => !ANA_PUAN_TURLERI.has(k));
      if (digerVar) {
        olumlular.push("A Grubu / diğer puan türü eşleşiyor");
      } else {
        olumsuzluklar.push(`Puan türü uymuyor (İlan: ${kodlar.join(", ")})`);
      }
    } else if (kodlar.includes(filtre.puanTuru)) {
      olumlular.push(`${filtre.puanTuru} puan türü eşleşiyor`);
    } else if (kodlar.length > 0) {
      olumsuzluklar.push(`Puan türü uymuyor (İlan: ${kodlar.slice(0, 3).join(", ")})`);
    } else {
      kontroller.push("Puan türü metinde açıkça belirtilmemiş");
    }
  }

  // 3. KPSS Taban Puan kontrolü
  if (adayPuani !== null) {
    if (ilan.taban_puan === null) {
      olumlular.push("Taban puan şartı yok (KPSS puan sıralamalı)");
    } else if (adayPuani >= ilan.taban_puan) {
      const fark = (adayPuani - ilan.taban_puan).toFixed(2).replace(".", ",");
      olumlular.push(`Puanın tabanın +${fark} puan üstünde (Taban: ${ilan.taban_puan.toLocaleString("tr-TR")})`);
    } else {
      const eksik = (ilan.taban_puan - adayPuani).toFixed(2).replace(".", ",");
      olumsuzluklar.push(
        `Taban puan ${ilan.taban_puan.toLocaleString("tr-TR")} (puanın ${eksik} puan eksik)`
      );
    }
  }

  if (olumsuzluklar.length > 0) {
    return {
      durum: "uymadi",
      etiket: "Uymadı",
      ozetNeden: olumsuzluklar[0],
      nedenler: olumsuzluklar,
      uyarilar,
    };
  }

  if (kontroller.length > 0 || kritik.length > 0) {
    const tumKontroller = [...kontroller, ...kritik];
    return {
      durum: "kontrol",
      etiket: "Kontrol Et",
      ozetNeden: tumKontroller[0],
      nedenler: [...olumlular, ...tumKontroller, ...bilgi],
      uyarilar,
    };
  }

  return {
    durum: "uygun",
    etiket: "Uygun",
    ozetNeden: olumlular[olumlular.length - 1] ?? "Profilinle tam uyumlu",
    nedenler: [...olumlular, ...bilgi],
    uyarilar,
  };
}
