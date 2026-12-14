import type { Metadata } from "next";

import TurkiyeHaritasi from "@/components/TurkiyeHaritasi";
import UstMenu from "@/components/UstMenu";
import { bugunIso } from "@/lib/filtre";
import { getIlanlar } from "@/lib/ilanlar";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Türkiye Haritası — Kamu Rota",
  description:
    "81 ildeki güncel KPSS kamu personel alım ilanlarını interaktif Türkiye haritası üzerinden keşfedin.",
};

export default async function HaritaPage() {
  const { ilanlar, kaynak } = await getIlanlar();
  const bugun = bugunIso();

  return (
    <div className="min-h-screen bg-[#F6F1E7] transition-colors dark:bg-[#131715]">
      <UstMenu aktifSayfa="harita" kaynak={kaynak} />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-7">
        <TurkiyeHaritasi ilanlar={ilanlar} bugun={bugun} />
      </main>
    </div>
  );
}
