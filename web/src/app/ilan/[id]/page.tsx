import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import PaylasButonu from "@/components/PaylasButonu";
import UstMenu from "@/components/UstMenu";
import { bugunIso, kalanGun, puanKodlari, resmiPortalEtiketi, resmiPortalUrl } from "@/lib/filtre";
import { gecmisPuanBul } from "@/lib/gecmisPuanlar";
import { getIlanById } from "@/lib/ilanlar";

export const dynamic = "force-dynamic";

const HIGHLIGHT_RE =
  /(?<![A-Za-zÇĞİÖŞÜçğıöşü])([Kk][Pp][Ss][Ss]|P(?:94|93|3)|[Yy][Aa][Şş][A-Za-zÇĞİÖŞÜçğıöşü]*|[Bb][Aa][Şş][Vv][Uu][Rr][Uu][A-Za-zÇĞİÖŞÜçğıöşü]*|[Ss][Ee][Rr][Tt][İIİi][Ff][İIİi][Kk][Aa][A-Za-zÇĞİÖŞÜçğıöşü]*|[Bb][Ee][Ll][Gg][Ee][A-Za-zÇĞİÖŞÜçğıöşü]*)(?![A-Za-zÇĞİÖŞÜçğıöşü0-9])/g;

function formatTarih(iso: string | null): string {
  if (!iso) return "Belirtilmemiş";
  const [y, m, d] = iso.split("-");
  return `${d}.${m}.${y}`;
}

function splitParagraphs(text: string | null): string[] {
  if (!text) return [];
  const normalized = text.replace(/\r\n/g, "\n").trim();
  const blocks = normalized
    .split(/\n{2,}/)
    .map((b) => b.replace(/\n+/g, " ").replace(/\s{2,}/g, " ").trim())
    .filter(Boolean);
  if (blocks.length > 1) return blocks;
  return normalized
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function HighlightedParagraph({ text }: { text: string }) {
  const parts = text.split(HIGHLIGHT_RE);
  return (
    <>
      {parts.map((part, idx) =>
        idx % 2 === 1 ? (
          <mark
            key={idx}
            className="rounded bg-amber-100 px-1 py-0.5 font-medium text-amber-950 dark:bg-amber-400/25 dark:text-amber-200"
          >
            {part}
          </mark>
        ) : (
          <span key={idx}>{part}</span>
        )
      )}
    </>
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const ilan = await getIlanById(id);
  if (!ilan) {
    return { title: "İlan Bulunamadı | KPSS İlan Platformu" };
  }
  const baslik = ilan.kadro_unvani ?? ilan.baslik;
  return {
    title: `${ilan.kurum_adi} — ${baslik} | Kamu Rota`,
    description: `${ilan.kurum_adi} (${ilan.egitim_duzeyi ?? "KPSS"} · ${ilan.puan_turu ?? "KPSS"}) kamu personel alım ilanı. Son başvuru: ${formatTarih(ilan.son_basvuru_tarihi)}.`,
  };
}

export default async function IlanDetayPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const ilan = await getIlanById(id);
  if (!ilan) notFound();

  const bugun = bugunIso();
  const kalan = kalanGun(ilan.son_basvuru_tarihi, bugun);
  const kodlar = puanKodlari(ilan);
  const gecmisPuan = gecmisPuanBul(ilan);
  const paragraflar = splitParagraphs(ilan.ham_metin);
  const portalUrl = resmiPortalUrl(ilan);
  const portalEtiketi = resmiPortalEtiketi(ilan);

  const ozetSatirlari: [string, string][] = [
    ["Kurum", ilan.kurum_adi],
    ["Kadro / Unvan", ilan.kadro_unvani ?? ilan.baslik],
    ["Kaynak", ilan.kaynak],
    ["Eğitim Düzeyi", ilan.egitim_duzeyi ?? "Belirtilmemiş"],
    ["Puan Türü", ilan.puan_turu ?? "Belirtilmemiş"],
    [
      "Taban Puan",
      ilan.taban_puan !== null
        ? ilan.taban_puan.toLocaleString("tr-TR")
        : "Taban Puan Şartı Yok",
    ],
    ["Şehir", ilan.sehir ?? "Çeşitli / Belirtilmemiş"],
    ["Son Başvuru Tarihi", formatTarih(ilan.son_basvuru_tarihi)],
    [
      "Nitelik Kodları",
      ilan.nitelik_kodlari.length ? ilan.nitelik_kodlari.join(", ") : "Belirtilmemiş",
    ],
  ];

  return (
    <div className="min-h-screen bg-[#F6F1E7] transition-colors dark:bg-[#131715]">
      <UstMenu aktifSayfa="detay" />

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 lg:py-8">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD3C3] bg-[#FFFDF9] px-3.5 py-1.5 text-xs font-semibold text-[#3C4640] transition hover:bg-[#F2EBE0] dark:border-[#262E2A] dark:bg-[#191F1C] dark:text-[#DFD8CC] dark:hover:bg-[#232B27]"
          >
            ← Tüm İlanlara Dön
          </Link>
        </div>

        {/* İlan Üst Kartı */}
        <section className="rounded-2xl border border-[#E5DDD0] bg-[#FFFDF9] p-6 shadow-xs dark:border-[#262E2A] dark:bg-[#191F1C]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-wider text-[#1D5C4B] dark:text-[#66C3A6]">
                {ilan.kurum_adi}
              </p>
              <h1 className="mt-1.5 text-xl font-bold leading-snug text-slate-900 dark:text-slate-100 sm:text-2xl">
                {ilan.kadro_unvani ?? ilan.baslik}
              </h1>
              {ilan.kadro_unvani && ilan.kadro_unvani !== ilan.baslik && (
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{ilan.baslik}</p>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800 ring-1 ring-teal-200/80 dark:bg-teal-500/15 dark:text-teal-300 dark:ring-teal-400/30">
                  {ilan.kaynak}
                </span>
                {ilan.egitim_duzeyi && (
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/30">
                    {ilan.egitim_duzeyi}
                  </span>
                )}
                {kodlar.slice(0, 6).map((kod) => (
                  <span
                    key={kod}
                    className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200/80 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-400/30"
                  >
                    {kod}
                  </span>
                ))}
                {kalan !== null && (
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${
                      kalan < 0
                        ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200 dark:bg-rose-500/15 dark:text-rose-300"
                        : kalan <= 3
                          ? "bg-orange-100 text-orange-800 ring-1 ring-orange-300 dark:bg-orange-500/20 dark:text-orange-200"
                          : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    }`}
                  >
                    {kalan < 0
                      ? "Süresi Doldu"
                      : kalan === 0
                        ? "Son Gün!"
                        : `Son ${kalan} Gün`}
                  </span>
                )}
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <PaylasButonu baslik={`${ilan.kurum_adi} — ${ilan.kadro_unvani ?? ilan.baslik}`} />
              <a
                href={portalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D5C4B] px-4 py-2 text-xs font-semibold text-[#FAF6EE] shadow-xs transition hover:bg-[#164A3C] dark:bg-[#24735D] dark:hover:bg-[#2C8A70]"
              >
                {portalEtiketi}
                <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                  <path
                    fillRule="evenodd"
                    d="M4.25 5.5a.75.75 0 0 0-.75.75v8.5c0 .414.336.75.75.75h8.5a.75.75 0 0 0 .75-.75v-4a.75.75 0 0 1 1.5 0v4A2.25 2.25 0 0 1 12.75 17h-8.5A2.25 2.25 0 0 1 2 14.75v-8.5A2.25 2.25 0 0 1 4.25 4h5a.75.75 0 0 1 0 1.5h-5Zm7.5-1.5a.75.75 0 0 1 .75-.75h4.5a.75.75 0 0 1 .75.75v4.5a.75.75 0 0 1-1.5 0V5.81l-5.72 5.72a.75.75 0 1 1-1.06-1.06l5.72-5.72H12.5a.75.75 0 0 1-.75-.75Z"
                    clipRule="evenodd"
                  />
                </svg>
              </a>
            </div>
          </div>
        </section>

        {/* Geçmiş ÖSYM / 4B Taban Puan Referansı */}
        {gecmisPuan && (
          <section className="rounded-2xl border border-indigo-200/80 bg-indigo-50/50 p-5 dark:border-indigo-500/25 dark:bg-indigo-500/10">
            <h2 className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
              Geçmiş Dönem KPSS Taban Puan Referansı
            </h2>
            <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
              {gecmisPuan.baslik}{" "}
              <span className="font-normal text-slate-500 dark:text-slate-400">
                ({gecmisPuan.donem})
              </span>
            </p>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-indigo-100 bg-white/90 px-4 py-3 dark:border-slate-800 dark:bg-slate-900/80">
                <p className="text-xs text-slate-500 dark:text-slate-400">Merkezi ÖSYM Aralığı</p>
                <p className="mt-0.5 text-base font-bold text-slate-900 tabular-nums dark:text-slate-100">
                  {gecmisPuan.osymMin !== null && gecmisPuan.osymMax !== null
                    ? `${gecmisPuan.osymMin.toLocaleString("tr-TR")} – ${gecmisPuan.osymMax.toLocaleString("tr-TR")}`
                    : "Kurum Sınavı"}
                </p>
              </div>
              <div className="rounded-xl border border-indigo-100 bg-white/90 px-4 py-3 dark:border-slate-800 dark:bg-slate-900/80">
                <p className="text-xs text-slate-500 dark:text-slate-400">Sözleşmeli 4/B Tabanı</p>
                <p className="mt-0.5 text-base font-bold text-indigo-700 tabular-nums dark:text-indigo-300">
                  {gecmisPuan.sozlesmeliMin.toLocaleString("tr-TR")}
                </p>
              </div>
              <div className="rounded-xl border border-indigo-100 bg-white/90 px-4 py-3 dark:border-slate-800 dark:bg-slate-900/80">
                <p className="text-xs text-slate-500 dark:text-slate-400">Mülakat Çağrı Barajı</p>
                <p className="mt-0.5 text-base font-bold text-slate-900 tabular-nums dark:text-slate-100">
                  {gecmisPuan.mulakatMin !== null
                    ? gecmisPuan.mulakatMin.toLocaleString("tr-TR")
                    : "Mülakatsız / Belirtilmemiş"}
                </p>
              </div>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {gecmisPuan.not}
            </p>
          </section>
        )}

        {/* Özet Tablosu */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Ayrıştırılan İlan Özeti
          </h2>
          <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {ozetSatirlari.map(([etiket, deger]) => (
              <div
                key={etiket}
                className="rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">{etiket}</dt>
                <dd className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {deger}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Kısa Özet (Hukuki En Güvenli Mod) */}
        <section className="rounded-2xl border border-[#E5DDD0] bg-[#FFFDF9] p-6 shadow-xs dark:border-[#262E2A] dark:bg-[#191F1C]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#6C665B] dark:text-[#96A29B]">
              İlan Kısa Özeti (Bilgilendirme)
            </h2>
            <span className="rounded-full bg-[#E7F2EC] px-2.5 py-0.5 text-[11px] font-semibold text-[#1D5C4B] dark:bg-[#1D5C4B]/25 dark:text-[#7AD1B5]">
              Hukuki Güvenli Mod · KVKK Maskeli
            </span>
          </div>
          <div className="mt-4 space-y-3">
            {paragraflar.length > 0 ? (
              paragraflar.map((p, idx) => (
                <p key={idx} className="text-sm leading-7 text-[#3A433E] dark:text-[#D5CFC3]">
                  <HighlightedParagraph text={p} />
                </p>
              ))
            ) : (
              <p className="text-sm text-[#6C665B] dark:text-[#96A29B]">
                Kısa özet bulunamadı; resmî ilan belgesini kaynaktan açabilirsiniz.
              </p>
            )}
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#CFE0D7] bg-[#EFF6F2] p-4 dark:border-[#284238] dark:bg-[#1B2B25]">
            <p className="text-xs leading-relaxed text-[#2B4A3E] dark:text-[#B9DDD0]">
              Telif ve KVKK güvenliği gereği yalnızca kısa özet sunulmaktadır. İlanın tam metni ve
              resmî başvuru ekranı için doğrudan resmî kaynağı ziyaret ediniz.
            </p>
            <a
              href={portalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 rounded-xl bg-[#1D5C4B] px-4 py-2 text-xs font-semibold text-[#FAF6EE] transition hover:bg-[#164A3C]"
            >
              Resmî İlan Metnini Aç ↗
            </a>
          </div>
        </section>
      </main>
    </div>
  );
}
