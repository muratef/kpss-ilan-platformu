import type { Metadata } from "next";
import Link from "next/link";

import UstMenu from "@/components/UstMenu";

export const metadata: Metadata = {
  title: "Hukuki Bilgilendirme & KVKK — Kamu Rota",
  description:
    "Kamu Rota Hukuki En Güvenli Mod ilkeleri, veri kaynakları, KVKK gizlilik güvencesi ve sorumluluk reddi.",
};

export default function HukukiPage() {
  return (
    <div className="min-h-screen bg-[#F6F1E7] transition-colors dark:bg-[#131715]">
      <UstMenu aktifSayfa="hukuki" />

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD3C3] bg-[#FFFDF9] px-3.5 py-1.5 text-xs font-semibold text-[#3C4640] transition hover:bg-[#F2EBE0] dark:border-[#262E2A] dark:bg-[#191F1C] dark:text-[#DFD8CC]"
          >
            ← İlanlara Dön
          </Link>
          <span className="rounded-full bg-[#E7F2EC] px-3 py-1 text-xs font-bold text-[#1D5C4B] dark:bg-[#1D5C4B]/25 dark:text-[#7AD1B5]">
            Hukuki En Güvenli Mod Aktif
          </span>
        </div>

        <article className="space-y-6 rounded-2xl border border-[#E5DDD0] bg-[#FFFDF9] p-6 shadow-xs dark:border-[#262E2A] dark:bg-[#191F1C] sm:p-8">
          <header>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#1E2421] dark:text-[#F2EDE4]">
              Hukuki Bilgilendirme, KVKK ve Veri Kaynakları
            </h1>
            <p className="mt-2 text-sm text-[#6C665B] dark:text-[#96A29B]">
              Kamu Rota, kamu personel alım ilanlarına erişimi kolaylaştırmak için tasarlanmış
              bağımsız, ücretsiz ve <strong>Hukuki En Güvenli Mod</strong> ilkeleriyle çalışan bir
              bilgilendirme rehberidir.
            </p>
          </header>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#1D5C4B] dark:text-[#66C3A6]">
              1. Bağımsızlık ve Resmî Kurum Bağlantısı
            </h2>
            <p className="text-sm leading-relaxed text-[#3A433E] dark:text-[#D5CFC3]">
              Kamu Rota’nın T.C. Cumhurbaşkanlığı Strateji ve Bütçe Başkanlığı (SBB), Kariyer
              Kapısı, Resmî Gazete veya herhangi bir kamu kurum ve kuruluşuyla resmî bağlantısı,
              ortaklığı veya temsil yetkisi yoktur. Platformda hiçbir kamu kurumunun resmî amblemi
              veya logosu kullanılmaz.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#1D5C4B] dark:text-[#66C3A6]">
              2. Telif ve İçerik Kopyalamama İlkesi (Hukuki En Güvenli Mod)
            </h2>
            <p className="text-sm leading-relaxed text-[#3A433E] dark:text-[#D5CFC3]">
              Platform, kamuya açık resmî portallardan (<em>Kariyer Kapısı</em>,{" "}
              <em>Resmî Gazete</em> ve <em>kamuilan.sbb.gov.tr</em>) yalnızca temel üst-verileri
              (kurum adı, eğitim düzeyi, KPSS puan türü, taban puan, şehir, son başvuru tarihi) ve
              kısa bilgilendirme özetini (en fazla 550 karakter) indeksler. İlanların tam metni ve
              resmî PDF belgeleri kopyalanmaz; her ilanda doğrudan resmî kaynak bağlantısı verilir.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#1D5C4B] dark:text-[#66C3A6]">
              3. KVKK ve Kişisel Verilerin Korunması
            </h2>
            <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-[#3A433E] dark:text-[#D5CFC3]">
              <li>
                <strong>Kullanıcı Verisi Toplanmaz:</strong> Üyelik, çerez takibi veya reklam
                profili yoktur. Girdiğiniz eğitim düzeyi, KPSS puanı ve favorileriniz yalnızca kendi
                tarayıcınızın yerel belleğinde (<code>localStorage</code>) saklanır ve sunuculara
                gönderilmez.
              </li>
              <li>
                <strong>Otomatik Kişisel Veri Maskeleme:</strong> İlan özetlerinde geçebilecek T.C.
                kimlik numarası, telefon numarası ve e-posta adresleri veritabanına yazılmadan önce
                otomatik olarak maskelenir.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#1D5C4B] dark:text-[#66C3A6]">
              4. Sorumluluk Reddi ve Düzeltme / Kaldırma Talebi
            </h2>
            <p className="text-sm leading-relaxed text-[#3A433E] dark:text-[#D5CFC3]">
              İlan özetleri ve geçmiş yıl ÖSYM taban puan referansları yalnızca ön bilgilendirme
              amaçlıdır; otomatik ayrıştırma nedeniyle eksiklik veya hata içerebilir. Başvuru
              öncesinde mutlaka ilgili kurumun resmî duyurusu esas alınmalıdır. Herhangi bir kaydın
              düzeltilmesi veya kaldırılması talebinde ilgili kayıt derhal yayından kaldırılır.
            </p>
          </section>
        </article>
      </main>
    </div>
  );
}
