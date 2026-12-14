"use client";

import { useEffect, useState } from "react";

const TEMA_STORAGE_KEY = "kpss_tema_v1";

export default function TemaSecici() {
  const [tema, setTema] = useState<"light" | "dark" | null>(null);

  useEffect(() => {
    setTema(document.documentElement.classList.contains("dark") ? "dark" : "light");
  }, []);

  const temaDegistir = () => {
    const yeniTema = tema === "dark" ? "light" : "dark";
    document.documentElement.classList.toggle("dark", yeniTema === "dark");
    setTema(yeniTema);
    try {
      window.localStorage.setItem(TEMA_STORAGE_KEY, yeniTema);
    } catch {
      // Depolama erişimi kısıtlıysa sessizce yoksay
    }
  };

  const koyuMu = tema === "dark";

  return (
    <button
      type="button"
      onClick={temaDegistir}
      data-testid="tema-degistir"
      aria-label={koyuMu ? "Açık moda geç" : "Koyu moda geç"}
      aria-pressed={koyuMu}
      className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-[#DFD7C8] bg-[#FFFDF9] px-3.5 py-2 text-xs font-semibold text-[#3C4640] shadow-xs transition hover:border-[#C9BDA8] hover:bg-[#F3ECE0] dark:border-[#2B332F] dark:bg-[#1C221F] dark:text-[#DFD8CC] dark:hover:bg-[#242C28]"
    >
      {koyuMu ? (
        <svg className="h-4 w-4 text-amber-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 3v2.25m6.364.386-1.591 1.591M21 12h-2.25m-.386 6.364-1.591-1.591M12 18.75V21m-4.773-4.227-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0Z"
          />
        </svg>
      ) : (
        <svg className="h-4 w-4 text-[#1D5C4B] dark:text-[#57B89A]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M21.752 15.002A9.72 9.72 0 0 1 18 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 0 0 3 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 0 0 9.002-5.998Z"
          />
        </svg>
      )}
      <span>{tema === null ? "Tema" : koyuMu ? "Açık Mod" : "Koyu Mod"}</span>
    </button>
  );
}
