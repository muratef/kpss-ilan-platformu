import Link from "next/link";

import IlanFiltre from "@/components/IlanFiltre";
import UstMenu from "@/components/UstMenu";
import { bugunIso } from "@/lib/filtre";
import { getIlanlar } from "@/lib/ilanlar";

// JSON / Supabase verisinin her istekte güncel okunması için
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { ilanlar, kaynak, hata } = await getIlanlar();
  const bugun = bugunIso();

  return (
    <div className="min-h-screen bg-[#F6F1E7] transition-colors dark:bg-[#131715]">
      <UstMenu aktifSayfa="ilanlar" kaynak={kaynak} />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-7">
        <IlanFiltre ilanlar={ilanlar} kaynak={kaynak} hata={hata} initialBugun={bugun} />
      </main>

      <footer className="mt-12 border-t border-[#E5DDD0] bg-[#EFE9DD]/70 dark:border-[#242C28] dark:bg-[#171C19]">
        <div className="mx-auto max-w-7xl px-4 py-6 text-xs leading-relaxed text-[#655F54] dark:text-[#8E9A94] sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold text-[#3C4640] dark:text-[#D5CFC3]">
              Yasal Uyarı ve Hukuki En Güvenli Mod
            </p>
            <Link
              href="/hukuki"
              className="font-semibold text-[#1D5C4B] underline hover:text-[#154437] dark:text-[#57B89A]"
            >
              Hukuki Bilgilendirme & KVKK →
            </Link>
          </div>
          <p className="mt-1">
            Kamu Rota bağımsız ve ücretsiz bir bilgilendirme aracıdır; hiçbir kamu kurumu ile resmî
            bağlantısı yoktur. İlan özetleri kamuya açık kaynaklardan otomatik ayrıştırıldığı için
            hata içerebilir; başvuru öncesinde mutlaka{" "}
            <a
              href="https://kamuilan.sbb.gov.tr/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#1D5C4B] underline hover:text-[#154437] dark:text-[#57B89A] dark:hover:text-[#7CD0B5]"
            >
              kamuilan.sbb.gov.tr
            </a>
            ,{" "}
            <a
              href="https://kariyerkapisi.gov.tr/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#1D5C4B] underline hover:text-[#154437] dark:text-[#57B89A] dark:hover:text-[#7CD0B5]"
            >
              Kariyer Kapısı
            </a>{" "}
            ve{" "}
            <a
              href="https://www.resmigazete.gov.tr/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#1D5C4B] underline hover:text-[#154437] dark:text-[#57B89A] dark:hover:text-[#7CD0B5]"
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
