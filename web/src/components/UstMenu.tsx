import Link from "next/link";

import TemaSecici from "@/components/TemaSecici";
import type { VeriKaynagi } from "@/types/ilan";

interface UstMenuProps {
  aktifSayfa: "ilanlar" | "harita" | "puan" | "detay" | "hukuki";
  kaynak?: VeriKaynagi;
}

export default function UstMenu({ aktifSayfa, kaynak }: UstMenuProps) {
  return (
    <header className="hero-surface sticky top-0 z-30 border-b border-[#E5DDD0] bg-[#FFFDF9]/95 backdrop-blur-md dark:border-[#262E2A] dark:bg-[#181D1A]/95">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
        {/* Tıklanabilir Özgün Kamu Rota Logosu (Ana Menüye Dönüş) */}
        <Link
          href="/"
          data-testid="marka-logo"
          className="group flex items-center gap-3 rounded-xl pr-2 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1D5C4B]"
        >
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1D5C4B] text-[#FAF6EE] shadow-sm transition group-hover:scale-[1.03] group-hover:bg-[#174B3D] dark:bg-[#236E59] dark:group-hover:bg-[#2B826A]">
            <svg className="h-6 w-6" viewBox="0 0 28 28" fill="none" aria-hidden="true">
              {/* Dış rota halkası */}
              <circle
                cx="14"
                cy="14"
                r="10.5"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeOpacity="0.35"
              />
              {/* Rota çizgisi + yön oku */}
              <path
                d="M8.5 18.5C9.5 14.5 12.5 14 14 14C15.5 14 17.5 13.2 19 9.5"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path
                d="M15.2 9.4L19.4 9L19.6 13.2"
                stroke="#F2A46D"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="8.5" cy="18.5" r="2.1" fill="#F2A46D" />
            </svg>
          </div>

          <div className="leading-tight">
            <div className="flex items-center gap-2">
              <span className="text-lg font-extrabold tracking-tight text-[#1E2421] dark:text-[#F2EDE4]">
                Kamu <span className="text-[#1D5C4B] dark:text-[#57B89A]">Rota</span>
              </span>
              {kaynak && (
                <span className="hidden rounded-full bg-[#EBF3EE] px-2 py-0.5 text-[10px] font-bold tracking-wide text-[#1D5C4B] ring-1 ring-[#CFE3D8] dark:bg-[#1D5C4B]/25 dark:text-[#7CD0B5] dark:ring-[#2E7A64]/40 sm:inline-flex">
                  {kaynak === "supabase" ? "Canlı Veri" : "Yerel Veri"}
                </span>
              )}
            </div>
            <p className="text-[11px] font-medium text-[#6C665B] dark:text-[#98A39D]">
              KPSS Personel Alım Rehberi
            </p>
          </div>
        </Link>

        {/* Orta / Sağ Navigasyon */}
        <nav aria-label="Ana menü" className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-[#E5DDD0] bg-[#F4EEE3] p-1 dark:border-[#262E2A] dark:bg-[#131715]">
            <Link
              href="/"
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                aktifSayfa === "ilanlar"
                  ? "bg-[#1D5C4B] text-[#FAF6EE] shadow-xs dark:bg-[#25745E]"
                  : "text-[#4D5650] hover:text-[#1E2421] dark:text-[#A4B0A9] dark:hover:text-[#F2EDE4]"
              }`}
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                <path
                  fillRule="evenodd"
                  d="M4.5 2A1.5 1.5 0 0 0 3 3.5v13A1.5 1.5 0 0 0 4.5 18h11a1.5 1.5 0 0 0 1.5-1.5V7.621a1.5 1.5 0 0 0-.44-1.06l-4.12-4.122A1.5 1.5 0 0 0 11.378 2H4.5Zm2.25 8.5a.75.75 0 0 0 0 1.5h6.5a.75.75 0 0 0 0-1.5h-6.5Zm0 3a.75.75 0 0 0 0 1.5h6.5a.75.75 0 0 0 0-1.5h-6.5Z"
                  clipRule="evenodd"
                />
              </svg>
              İlanlar
            </Link>
            <Link
              href="/harita"
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                aktifSayfa === "harita"
                  ? "bg-[#1D5C4B] text-[#FAF6EE] shadow-xs dark:bg-[#25745E]"
                  : "text-[#4D5650] hover:text-[#1E2421] dark:text-[#A4B0A9] dark:hover:text-[#F2EDE4]"
              }`}
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                <path
                  fillRule="evenodd"
                  d="M8.157 2.176a1.5 1.5 0 0 0-1.147 0l-4.084 1.69A1.5 1.5 0 0 0 2 5.25v10.877a1.5 1.5 0 0 0 2.074 1.386l3.51-1.452 4.26 1.762a1.5 1.5 0 0 0 1.146 0l4.083-1.69A1.5 1.5 0 0 0 18 14.75V3.872a1.5 1.5 0 0 0-2.073-1.386l-3.51 1.452-4.26-1.762Z"
                  clipRule="evenodd"
                />
              </svg>
              Türkiye Haritası
            </Link>
            <Link
              href="/puan-karsilastir"
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                aktifSayfa === "puan"
                  ? "bg-[#1D5C4B] text-[#FAF6EE] shadow-xs dark:bg-[#25745E]"
                  : "text-[#4D5650] hover:text-[#1E2421] dark:text-[#A4B0A9] dark:hover:text-[#F2EDE4]"
              }`}
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                <path d="M15.5 2A1.5 1.5 0 0 0 14 3.5v13a1.5 1.5 0 0 0 1.5 1.5h1a1.5 1.5 0 0 0 1.5-1.5v-13A1.5 1.5 0 0 0 16.5 2h-1ZM9.5 6A1.5 1.5 0 0 0 8 7.5v9A1.5 1.5 0 0 0 9.5 18h1a1.5 1.5 0 0 0 1.5-1.5v-9A1.5 1.5 0 0 0 10.5 6h-1ZM3.5 10A1.5 1.5 0 0 0 2 11.5v5A1.5 1.5 0 0 0 3.5 18h1A1.5 1.5 0 0 0 6 16.5v-5A1.5 1.5 0 0 0 4.5 10h-1Z" />
              </svg>
              Puan Karşılaştır
            </Link>
          </div>

          <TemaSecici />
        </nav>
      </div>
    </header>
  );
}
