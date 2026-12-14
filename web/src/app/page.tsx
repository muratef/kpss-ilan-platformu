import Link from "next/link";

import IlanFiltre from "@/components/IlanFiltre";
import TemaSecici from "@/components/TemaSecici";
import { bugunIso } from "@/lib/filtre";
import { getIlanlar } from "@/lib/ilanlar";

// JSON / Supabase verisinin her istekte güncel okunması için
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { ilanlar, kaynak, hata } = await getIlanlar();
  const bugun = bugunIso();

  return (
    <div className="min-h-screen bg-slate-50 transition-colors dark:bg-slate-950">
      <header className="hero-surface border-b border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:py-8">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm dark:bg-indigo-500">
              <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M9 12.75 11.25 15 15 9.75m-3-7.036A11.959 11.959 0 0 1 3.598 6 11.99 11.99 0 0 0 3 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285Z"
                />
              </svg>
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
                  KPSS İlan Eşleştirme Platformu
                </h1>
                <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-200/70 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-400/30">
                  {kaynak === "supabase" ? "Canlı Supabase" : "Yerel Veri • 3 Kaynak"}
                </span>
              </div>
              <p className="mt-1 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
                Kariyer Kapısı, Resmî Gazete ve SBB Kamu İlan üzerindeki güncel alımlardan yalnızca
                KPSS (P3, P93, P94 vb.) şartı içeren ilanları profilinize göre eşleştirin.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 self-start sm:self-center">
            <Link
              href="/harita"
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/80 px-3.5 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300 dark:hover:bg-indigo-500/25"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M9 6.75V15m6-6v8.25m.503 3.498 4.875-2.437c.381-.19.622-.58.622-1.006V4.82c0-.836-.88-1.38-1.628-1.006l-3.869 1.934c-.317.159-.69.159-1.006 0L9.503 3.252a1.125 1.125 0 0 0-1.006 0L3.622 5.689C3.24 5.88 3 6.27 3 6.695V19.18c0 .836.88 1.38 1.628 1.006l3.869-1.934c.317-.159.69-.159 1.006 0l4.994 2.497c.317.158.69.158 1.006 0Z"
                />
              </svg>
              Türkiye Haritası
            </Link>
            <TemaSecici />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
        <IlanFiltre ilanlar={ilanlar} kaynak={kaynak} hata={hata} initialBugun={bugun} />
      </main>

      <footer className="mt-10 border-t border-slate-200/80 bg-white/80 dark:border-slate-800 dark:bg-slate-900/70">
        <div className="mx-auto max-w-7xl px-4 py-6 text-xs leading-relaxed text-slate-500 dark:text-slate-400 sm:px-6">
          <p className="font-semibold text-slate-700 dark:text-slate-300">Yasal Uyarı ve Sorumluluk Reddi</p>
          <p className="mt-1">
            Bu platform bağımsız ve ücretsiz bir bilgilendirme aracıdır; T.C. Cumhurbaşkanlığı Strateji ve
            Bütçe Başkanlığı veya herhangi bir kamu kurumu ile bağlantısı yoktur. İlan özetleri kamuya açık
            kaynaklardan otomatik ayrıştırıldığı için hata içerebilir; başvuru öncesinde mutlaka{" "}
            <a
              href="https://kamuilan.sbb.gov.tr/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-indigo-600 underline hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
            >
              kamuilan.sbb.gov.tr
            </a>{" "}
            ve{" "}
            <a
              href="https://kariyerkapisi.gov.tr/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-indigo-600 underline hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
            >
              Kariyer Kapısı
            </a>{" "}
            ve{" "}
            <a
              href="https://www.resmigazete.gov.tr/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-indigo-600 underline hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
            >
              Resmî Gazete
            </a>{" "}
            üzerindeki resmî ilan metni esas alınmalıdır.
          </p>
        </div>
      </footer>
    </div>
  );
}
