export type EgitimDuzeyi = "Ortaöğretim" | "Ön Lisans" | "Lisans" | "Karma";

export interface Ilan {
  id: string;
  ilan_hash: string | null;
  kurum_adi: string;
  baslik: string;
  kadro_unvani: string | null;
  egitim_duzeyi: EgitimDuzeyi | null;
  puan_turu: string | null;
  taban_puan: number | null;
  nitelik_kodlari: string[];
  mezuniyet_bolumleri: string[];
  sehir: string | null;
  son_basvuru_tarihi: string | null;
  kaynak: string;
  kaynak_url: string;
  ham_metin: string | null;
  olusturulma_tarihi: string;
}

export type VeriKaynagi = "supabase" | "json";
