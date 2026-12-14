import type { Metadata } from "next";
import Link from "next/link";

import TemaSecici from "@/components/TemaSecici";
import TurkiyeHaritasi from "@/components/TurkiyeHaritasi";
import { bugunIso } from "@/lib/filtre";
import { getIlanlar } from "@/lib/ilanlar";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Türkiye İlan Haritası | KPSS İlan Eşleştirme Platformu",
  description:
    "81 ildeki güncel KPSS kamu personel alım ilanlarını interaktif Türkiye haritası üzerinden keşfedin.",
};

export default async function HaritaPage() {
  const { ilanlar, kaynak } = await getIlanlar();
  const bugun = bugunIso();

  return (
    <div className="min-h-screen bg-slate-50 transition-colors dark:bg-slate-950">
      <header className="hero-surface border-b border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm dark:bg-indigo-500"
              aria-label="Ana Sayfa"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M9 12.75 11.25 15 15 9.75m-3-7.036A11.959 11.959 0 0 1 3.598 6 11.99 11.99 0 0 0 3 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285Z"
                />
              </svg>
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-xl">
                  Türkiye KPSS İlan Haritası
                </h1>
                <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-200/70 dark:bg-indigo-500/15 dark:text-indigo-300">
                  {kaynak === "supabase" ? "Canlı Supabase" : "Yerel Veri"}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                81 ildeki aktif kamu personel alımlarını harita üzerinden inceleyin.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              ← İlan Listesi
            </Link>
            <TemaSecici />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
        <TurkiyeHaritasi ilanlar={ilanlar} bugun={bugun} />
      </main>
    </div>
  );
}
