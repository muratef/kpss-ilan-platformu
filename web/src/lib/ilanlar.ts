// Yalnızca sunucu tarafında (Server Component) kullanılır: node:fs içerir.
import { promises as fs } from "node:fs";
import path from "node:path";

import { createSupabaseClient } from "@/lib/supabase";
import type { EgitimDuzeyi, Ilan, VeriKaynagi } from "@/types/ilan";

const SAMPLE_JSON_PATH = path.resolve(process.cwd(), "..", "worker", "sample_ilanlar.json");
const EGITIM_DEGERLERI: EgitimDuzeyi[] = ["Ortaöğretim", "Ön Lisans", "Lisans", "Karma"];

function hasSupabaseEnv(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  );
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

function asNullableString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

/** Ham kaydı (Supabase satırı veya JSON nesnesi) güvenli `Ilan` tipine dönüştürür. */
function normalize(raw: Record<string, unknown>, index: number): Ilan {
  const egitim = raw.egitim_duzeyi;
  const taban = raw.taban_puan;
  const tabanNum = typeof taban === "number" ? taban : typeof taban === "string" ? Number(taban) : NaN;

  const ilanHash = asNullableString(raw.ilan_hash);

  return {
    id: asNullableString(raw.id) ?? ilanHash ?? `json-${index}`,
    ilan_hash: ilanHash,
    kurum_adi: String(raw.kurum_adi ?? ""),
    baslik: String(raw.baslik ?? ""),
    kadro_unvani: asNullableString(raw.kadro_unvani),
    egitim_duzeyi: EGITIM_DEGERLERI.includes(egitim as EgitimDuzeyi) ? (egitim as EgitimDuzeyi) : null,
    puan_turu: asNullableString(raw.puan_turu),
    taban_puan: Number.isFinite(tabanNum) ? tabanNum : null,
    nitelik_kodlari: asStringArray(raw.nitelik_kodlari),
    mezuniyet_bolumleri: asStringArray(raw.mezuniyet_bolumleri),
    sehir: asNullableString(raw.sehir),
    son_basvuru_tarihi: asNullableString(raw.son_basvuru_tarihi),
    kaynak: asNullableString(raw.kaynak) ?? "SBB Kamu İlan",
    kaynak_url: String(raw.kaynak_url ?? ""),
    ham_metin: asNullableString(raw.ham_metin),
    olusturulma_tarihi: String(raw.olusturulma_tarihi ?? ""),
  };
}

async function fetchFromSupabase(): Promise<Ilan[]> {
  const supabase = createSupabaseClient();
  const { data, error } = await supabase
    .from("ilanlar")
    .select("*")
    .order("son_basvuru_tarihi", { ascending: true, nullsFirst: false })
    .limit(1000);

  if (error) {
    throw new Error(`Supabase sorgusu başarısız: ${error.message}`);
  }
  return (data ?? []).map((row, i) => normalize(row as Record<string, unknown>, i));
}

async function fetchFromJson(): Promise<Ilan[]> {
  const content = await fs.readFile(SAMPLE_JSON_PATH, "utf-8");
  const parsed: unknown = JSON.parse(content);
  if (!Array.isArray(parsed)) {
    throw new Error("sample_ilanlar.json bir dizi içermiyor.");
  }
  return parsed.map((row, i) => normalize(row as Record<string, unknown>, i));
}

export interface IlanVerisi {
  ilanlar: Ilan[];
  kaynak: VeriKaynagi;
  hata: string | null;
}

/** Supabase tanımlıysa oradan, değilse worker çıktısı JSON dosyasından ilanları okur. */
export async function getIlanlar(): Promise<IlanVerisi> {
  if (hasSupabaseEnv()) {
    try {
      return { ilanlar: await fetchFromSupabase(), kaynak: "supabase", hata: null };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      try {
        return { ilanlar: await fetchFromJson(), kaynak: "json", hata: message };
      } catch {
        return { ilanlar: [], kaynak: "supabase", hata: message };
      }
    }
  }

  try {
    return { ilanlar: await fetchFromJson(), kaynak: "json", hata: null };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { ilanlar: [], kaynak: "json", hata: `İlan verisi okunamadı: ${message}` };
  }
}

/** Tek bir ilanı `id` veya `ilan_hash` değerine göre getirir (paylaşılabilir /ilan/[id] sayfası için). */
export async function getIlanById(rawId: string): Promise<Ilan | null> {
  const id = decodeURIComponent(rawId).trim();
  if (!id) return null;

  if (hasSupabaseEnv()) {
    try {
      const supabase = createSupabaseClient();
      const isUuid =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
      const query = isUuid
        ? supabase.from("ilanlar").select("*").eq("id", id).maybeSingle()
        : supabase.from("ilanlar").select("*").eq("ilan_hash", id).maybeSingle();
      const { data, error } = await query;
      if (!error && data) {
        return normalize(data as Record<string, unknown>, 0);
      }
    } catch {
      // Yedek JSON okumaya düş
    }
  }

  try {
    const all = await fetchFromJson();
    return all.find((item) => item.id === id || item.ilan_hash === id) ?? null;
  } catch {
    return null;
  }
}
