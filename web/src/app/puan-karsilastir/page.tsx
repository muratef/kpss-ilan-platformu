import type { Metadata } from "next";

import PuanKarsilastirClient from "@/components/PuanKarsilastirClient";
import UstMenu from "@/components/UstMenu";

export const metadata: Metadata = {
  title: "Geçmiş Yıl ÖSYM Taban Puan Karşılaştırması — Kamu Rota",
  description:
    "KPSS puanınızı 2023–2024 ÖSYM merkezi atama ve 4/B sözleşmeli kamu alımı taban puanlarıyla karşılaştırın.",
};

export default function PuanKarsilastirPage() {
  return (
    <div className="min-h-screen bg-[#F6F1E7] transition-colors dark:bg-[#131715]">
      <UstMenu aktifSayfa="puan" />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
        <PuanKarsilastirClient />
      </main>
    </div>
  );
}
