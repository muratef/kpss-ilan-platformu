"use client";

import { useState } from "react";

interface PaylasButonuProps {
  baslik: string;
}

export default function PaylasButonu({ baslik }: PaylasButonuProps) {
  const [kopyalandi, setKopyalandi] = useState(false);

  const kopyala = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: baslik, url });
        return;
      }
    } catch {
      // Paylaşım penceresi kapatıldıysa panoya kopyalamaya devam et
    }

    try {
      await navigator.clipboard.writeText(url);
      setKopyalandi(true);
      window.setTimeout(() => setKopyalandi(false), 2000);
    } catch {
      // Pano erişimi yoksa sessizce yoksay
    }
  };

  return (
    <button
      type="button"
      onClick={kopyala}
      className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
        kopyalandi
          ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300"
          : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
      }`}
    >
      <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
        <path d="M13 4.5a2.5 2.5 0 1 1 .702 1.737L6.97 9.604a2.518 2.518 0 0 1 0 .792l6.733 3.367a2.5 2.5 0 1 1-.671 1.341l-6.733-3.367a2.5 2.5 0 1 1 0-3.475l6.733-3.366A2.52 2.52 0 0 1 13 4.5Z" />
      </svg>
      {kopyalandi ? "Link Kopyalandı ✓" : "Linki Paylaş"}
    </button>
  );
}
