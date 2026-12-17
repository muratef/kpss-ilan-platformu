"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import {
  gecmisPuanKiyasla,
  tumGecmisPuanArsivi,
  type GecmisArsivOgesi,
} from "@/lib/gecmisPuanlar";

const PROFIL_STORAGE_KEY = "kpss_ilan_profil_v1";
const EGITIM_FILTRELERI = ["Tümü", "Ortaöğretim", "Ön Lisans", "Lisans"] as const;
type EgitimSecim = (typeof EGITIM_FILTRELERI)[number];

function yuzdeKonum(puan: number): number {
  // 50 - 100 aralığını 0% - 100% konumuna çevirir
  const clamped = Math.min(100, Math.max(50, puan));
  return ((clamped - 50) / 50) * 100;
}

export default function PuanKarsilastirClient() {
  const [puanMetin, setPuanMetin] = useState("78");
  const [egitim, setEgitim] = useState<EgitimSecim>("Tümü");
  const [arama, setArama] = useState("");

  // Kullanıcının ana sayfada kaydettiği KPSS puanını otomatik yükle
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(PROFIL_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      if (typeof parsed.adayPuani === "string" && parsed.adayPuani.trim()) {
        setPuanMetin(parsed.adayPuani);
      }
      if (
        parsed.egitimDuzeyi === "Ortaöğretim" ||
        parsed.egitimDuzeyi === "Ön Lisans" ||
        parsed.egitimDuzeyi === "Lisans"
      ) {
        setEgitim(parsed.egitimDuzeyi);
      }
    } catch {
      // Yoksay
    }
  }, []);

  const adayPuani = useMemo(() => {
    const num = Number(puanMetin.replace(",", ".").trim());
    return Number.isFinite(num) && num >= 0 && num <= 100 ? num : null;
  }, [puanMetin]);

  const arsiv = useMemo(() => tumGecmisPuanArsivi(), []);

  const filtrelenmis = useMemo(() => {
    const q = arama.trim().toLocaleLowerCase("tr-TR");
    return arsiv
      .filter((item) => {
        if (egitim !== "Tümü" && item.egitim !== "Tümü" && item.egitim !== egitim) {
          return false;
        }
        if (q && !`${item.baslik} ${item.not} ${item.donem}`.toLocaleLowerCase("tr-TR").includes(q)) {
          return false;
        }
        return true;
      })
      .map((item) => ({
        item,
        kiyas: gecmisPuanKiyasla(adayPuani, item),
      }))
      .sort((a, b) => {
        const rank = (d?: string) => (d === "guclu" ? 0 : d === "sinirda" ? 1 : 2);
        return rank(a.kiyas?.durum) - rank(b.kiyas?.durum) || a.item.sozlesmeliMin - b.item.sozlesmeliMin;
      });
  }, [arsiv, egitim, arama, adayPuani]);

  const sayac = useMemo(() => {
    let guclu = 0;
    let sinirda = 0;
    let dusuk = 0;
    for (const row of filtrelenmis) {
      if (row.kiyas?.durum === "guclu") guclu += 1;
      else if (row.kiyas?.durum === "sinirda") sinirda += 1;
      else if (row.kiyas?.durum === "dusuk") dusuk += 1;
    }
    return { guclu, sinirda, dusuk };
  }, [filtrelenmis]);

  return (
    <div className="space-y-6">
      {/* Üst Kontrol Paneli */}
      <section className="rounded-2xl border border-[#DDD3C3] bg-[#FFFDF9] p-5 shadow-xs dark:border-[#262E2A] dark:bg-[#191F1C] sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-xl">
            <span className="inline-flex items-center rounded-full bg-[#E7F2EC] px-2.5 py-0.5 text-[11px] font-bold text-[#1D5C4B] dark:bg-[#1D5C4B]/25 dark:text-[#7AD1B5]">
              ÖSYM 2023–2024 & 4/B Arşivi
            </span>
            <h1 className="mt-2 text-xl font-extrabold tracking-tight text-[#1E2421] dark:text-[#F2EDE4] sm:text-2xl">
              Geçmiş Yıl ÖSYM Taban Puan Karşılaştırması
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-[#6C665B] dark:text-[#96A29B] sm:text-sm">
              KPSS puanını gir veya kaydır; geçmiş merkezi atama (ÖSYM) ve 4/B sözleşmeli alım
              taban puanlarına göre hangi kadrolarda avantajlı olduğunu görsel çubuklar üzerinde
              anında kıyasla.
            </p>
          </div>

          <div className="grid w-full gap-3 sm:grid-cols-2 lg:w-auto lg:min-w-[440px]">
            <div className="rounded-xl border border-[#E5DDD0] bg-[#F8F4EC] p-3.5 dark:border-[#27302B] dark:bg-[#141917]">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="kiyas-puan-input"
                  className="text-xs font-bold text-[#3A433E] dark:text-[#D5CFC3]"
                >
                  KPSS Puanım
                </label>
                <span className="rounded-md bg-[#1D5C4B] px-2 py-0.5 text-xs font-bold text-[#FAF6EE] tabular-nums">
                  {adayPuani !== null ? adayPuani.toLocaleString("tr-TR") : "—"}
                </span>
              </div>
              <input
                id="kiyas-puan-input"
                type="number"
                min={50}
                max={100}
                step="0.1"
                value={puanMetin}
                onChange={(e) => setPuanMetin(e.target.value)}
                className="mt-2 w-full rounded-lg border border-[#DDD3C3] bg-[#FFFDF9] px-3 py-1.5 text-sm font-bold text-[#1E2421] focus:border-[#1D5C4B] focus:outline-none dark:border-[#2E3833] dark:bg-[#1B221F] dark:text-[#F2EDE4]"
              />
              <input
                type="range"
                aria-label="KPSS puanı karşılaştırma kaydırıcısı"
                min={50}
                max={100}
                step={0.5}
                value={adayPuani ?? 75}
                onChange={(e) => setPuanMetin(e.target.value)}
                className="puan-slider mt-2 w-full"
              />
            </div>

            <div className="flex flex-col justify-between gap-2.5 rounded-xl border border-[#E5DDD0] bg-[#F8F4EC] p-3.5 dark:border-[#27302B] dark:bg-[#141917]">
              <div>
                <span className="text-xs font-bold text-[#3A433E] dark:text-[#D5CFC3]">
                  Eğitim Düzeyi
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                  {EGITIM_FILTRELERI.map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setEgitim(sec)}
                      className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                        egitim === sec
                          ? "border-[#1D5C4B] bg-[#1D5C4B] text-[#FAF6EE]"
                          : "border-[#DFD7C8] bg-[#FFFDF9] text-[#454E48] hover:bg-[#EFE8DB] dark:border-[#2B3430] dark:bg-[#1C221F] dark:text-[#C0CAC4]"
                      }`}
                    >
                      {sec}
                    </button>
                  ))}
                </div>
              </div>

              <input
                type="search"
                value={arama}
                onChange={(e) => setArama(e.target.value)}
                placeholder="Kadro ara (ör. Bilişim, Büro, Hemşire)"
                className="w-full rounded-lg border border-[#DDD3C3] bg-[#FFFDF9] px-2.5 py-1.5 text-xs text-[#1E2421] placeholder:text-[#9B9385] focus:border-[#1D5C4B] focus:outline-none dark:border-[#2E3833] dark:bg-[#1B221F] dark:text-[#F2EDE4]"
              />
            </div>
          </div>
        </div>

        {/* 3 Özet Kutu */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-[#C8E2D4] bg-[#E8F4ED] px-4 py-3 dark:border-emerald-500/30 dark:bg-emerald-500/10">
            <p className="text-xs font-semibold text-[#17523E] dark:text-emerald-300">
              Geçmiş Tabanın Üstünde
            </p>
            <p className="mt-0.5 text-2xl font-extrabold text-[#17523E] tabular-nums dark:text-emerald-300">
              {sayac.guclu} <span className="text-xs font-medium">kadro</span>
            </p>
          </div>

          <div className="rounded-xl border border-[#EED6B5] bg-[#FDF2E2] px-4 py-3 dark:border-amber-500/30 dark:bg-amber-500/10">
            <p className="text-xs font-semibold text-[#9A531E] dark:text-amber-300">
              Sözleşmeli 4/B / Mülakat Bandı
            </p>
            <p className="mt-0.5 text-2xl font-extrabold text-[#9A531E] tabular-nums dark:text-amber-300">
              {sayac.sinirda} <span className="text-xs font-medium">kadro</span>
            </p>
          </div>

          <div className="rounded-xl border border-[#F0C8C3] bg-[#FCECE9] px-4 py-3 dark:border-rose-500/30 dark:bg-rose-500/10">
            <p className="text-xs font-semibold text-[#A2352C] dark:text-rose-300">
              Geçmiş Tabanın Altında
            </p>
            <p className="mt-0.5 text-2xl font-extrabold text-[#A2352C] tabular-nums dark:text-rose-300">
              {sayac.dusuk} <span className="text-xs font-medium">kadro</span>
            </p>
          </div>
        </div>
      </section>

      {/* Görsel Karşılaştırma Kartları */}
      <section className="grid gap-4 md:grid-cols-2">
        {filtrelenmis.map(({ item, kiyas }: { item: GecmisArsivOgesi; kiyas: ReturnType<typeof gecmisPuanKiyasla> }) => {
          const minBand = item.sozlesmeliMin;
          const maxBand = item.osymMax ?? Math.max(item.sozlesmeliMin + 10, 82);
          const solYuzde = yuzdeKonum(minBand);
          const genislikYuzde = Math.max(6, yuzdeKonum(maxBand) - solYuzde);
          const adayYuzde = adayPuani !== null ? yuzdeKonum(adayPuani) : null;

          return (
            <article
              key={item.id}
              className="rounded-2xl border border-[#E5DDD0] bg-[#FFFDF9] p-5 shadow-xs dark:border-[#262E2A] dark:bg-[#191F1C]"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-[#1E2421] dark:text-[#F2EDE4] sm:text-base">
                    {item.baslik}
                  </h2>
                  <p className="mt-0.5 text-[11px] text-[#7A7367] dark:text-[#96A29B]">
                    {item.donem} · {item.egitim === "Tümü" ? "Karma Düzey" : item.egitim}
                  </p>
                </div>

                {kiyas && (
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ${
                      kiyas.durum === "guclu"
                        ? "bg-[#E3F2EA] text-[#17523E] ring-[#BBDCC9] dark:bg-emerald-500/15 dark:text-emerald-300"
                        : kiyas.durum === "sinirda"
                          ? "bg-[#FDF1DF] text-[#9A531E] ring-[#EED3AC] dark:bg-amber-500/15 dark:text-amber-300"
                          : "bg-[#FCEAE8] text-[#A2352C] ring-[#F0C4BF] dark:bg-rose-500/15 dark:text-rose-300"
                    }`}
                  >
                    {kiyas.etiket}
                  </span>
                )}
              </div>

              {/* Görsel 50–100 Puan Çubuğu */}
              <div className="mt-4">
                <div className="relative h-3.5 w-full rounded-full bg-[#EFE9DD] dark:bg-[#242D28]">
                  {/* Geçmiş atama bandı */}
                  <div
                    className="absolute top-0 h-full rounded-full bg-[#4C8C79]/75 dark:bg-[#3A8C74]/75"
                    style={{ left: `${solYuzde}%`, width: `${genislikYuzde}%` }}
                    title={`Geçmiş aralık: ${minBand} – ${maxBand}`}
                  />
                  {/* ÖSYM Merkezi Min çizgisi */}
                  {item.osymMin !== null && (
                    <div
                      className="absolute top-0 h-full w-0.5 bg-[#1D5C4B] dark:bg-[#7AD1B5]"
                      style={{ left: `${yuzdeKonum(item.osymMin)}%` }}
                      title={`Merkezi ÖSYM Min: ${item.osymMin}`}
                    />
                  )}
                  {/* Adayın Puan İşaretçisi */}
                  {adayYuzde !== null && (
                    <div
                      className="absolute -top-1 h-5.5 w-1.5 -translate-x-1/2 rounded-full bg-[#C86432] ring-2 ring-[#FFFDF9] dark:ring-[#191F1C]"
                      style={{ left: `${adayYuzde}%` }}
                      title={`Senin puanın: ${adayPuani}`}
                    />
                  )}
                </div>
                <div className="mt-1.5 flex justify-between text-[10px] font-medium text-[#8C8476] tabular-nums dark:text-[#7E8A84]">
                  <span>50</span>
                  <span>65</span>
                  <span>80</span>
                  <span>100</span>
                </div>
              </div>

              {/* 3 Sayısal Referans */}
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-[#F7F2E8] px-2 py-2 dark:bg-[#141917]">
                  <p className="text-[10px] text-[#7A7367] dark:text-[#8E9A94]">4/B Taban</p>
                  <p className="text-xs font-bold text-[#1D5C4B] tabular-nums dark:text-[#66C3A6]">
                    {item.sozlesmeliMin.toLocaleString("tr-TR")}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F7F2E8] px-2 py-2 dark:bg-[#141917]">
                  <p className="text-[10px] text-[#7A7367] dark:text-[#8E9A94]">ÖSYM Min</p>
                  <p className="text-xs font-bold text-[#1E2421] tabular-nums dark:text-[#F2EDE4]">
                    {item.osymMin !== null ? item.osymMin.toLocaleString("tr-TR") : "Kurum"}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F7F2E8] px-2 py-2 dark:bg-[#141917]">
                  <p className="text-[10px] text-[#7A7367] dark:text-[#8E9A94]">Mülakat</p>
                  <p className="text-xs font-bold text-[#1E2421] tabular-nums dark:text-[#F2EDE4]">
                    {item.mulakatMin !== null ? item.mulakatMin.toLocaleString("tr-TR") : "—"}
                  </p>
                </div>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-[#5F594F] dark:text-[#A4B0A9]">
                {item.not}
              </p>
            </article>
          );
        })}
      </section>

      <div className="rounded-2xl border border-[#E5DDD0] bg-[#EFE9DD]/60 p-4 text-xs text-[#655F54] dark:border-[#262E2A] dark:bg-[#191F1C] dark:text-[#96A29B]">
        <strong className="text-[#3A433E] dark:text-[#DFD8CC]">Bilgilendirme:</strong> Geçmiş yıl
        taban puanları ÖSYM 2023–2024 merkezi atamaları ve kamuya açık kurum çağrı listelerinden
        derlenmiş <em>referans tahminleridir</em>. Güncel alımlarda taban puanlar kontenjana ve
        başvuru yoğunluğuna göre değişebilir. Güncel ilanlara dönmek için{" "}
        <Link href="/" className="font-semibold text-[#1D5C4B] underline dark:text-[#66C3A6]">
          İlanlar sayfasına
        </Link>{" "}
        göz atabilirsin.
      </div>
    </div>
  );
}
