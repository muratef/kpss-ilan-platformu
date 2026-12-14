"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { TR_ILLER } from "@/data/tr-harita";
import {
  kalanGun,
  puanKodlari,
  resmiPortalEtiketi,
  resmiPortalUrl,
  trNormalize,
} from "@/lib/filtre";
import type { Ilan } from "@/types/ilan";

interface TurkiyeHaritasiProps {
  ilanlar: Ilan[];
  bugun: string;
}

function formatTarih(iso: string | null): string {
  if (!iso) return "Belirtilmemiş";
  const [y, m, d] = iso.split("-");
  return `${d}.${m}.${y}`;
}

export default function TurkiyeHaritasi({ ilanlar, bugun }: TurkiyeHaritasiProps) {
  const [sadeceAktif, setSadeceAktif] = useState(true);
  const [seciliIl, setSeciliIl] = useState<string | null>(null);
  const [hoverIl, setHoverIl] = useState<string | null>(null);

  const filtrelenmis = useMemo(
    () =>
      sadeceAktif
        ? ilanlar.filter((i) => !i.son_basvuru_tarihi || i.son_basvuru_tarihi >= bugun)
        : ilanlar,
    [ilanlar, sadeceAktif, bugun]
  );

  // Her il için ilanları eşleştir (ilan.sehir veya kurum adında il adı geçiyorsa)
  const { ilBazli, genelIlanlar, enCokIller } = useMemo(() => {
    const map = new Map<string, Ilan[]>();
    for (const il of TR_ILLER) {
      map.set(il.ad, []);
    }

    const normMap = TR_ILLER.map((il) => ({ ad: il.ad, norm: trNormalize(il.ad) }));
    const genel: Ilan[] = [];

    for (const ilan of filtrelenmis) {
      const sehirNorm = trNormalize(ilan.sehir ?? "");
      const kurumNorm = trNormalize(ilan.kurum_adi);

      let eslesen: string | null = null;
      if (sehirNorm) {
        const direct = normMap.find((x) => x.norm === sehirNorm || sehirNorm.includes(x.norm));
        if (direct) eslesen = direct.ad;
      }
      if (!eslesen) {
        const fromKurum = normMap.find((x) => kurumNorm.includes(x.norm));
        if (fromKurum) eslesen = fromKurum.ad;
      }

      if (eslesen) {
        map.get(eslesen)?.push(ilan);
      } else {
        genel.push(ilan);
      }
    }

    const sirali = Array.from(map.entries())
      .filter(([, list]) => list.length > 0)
      .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], "tr"));

    return {
      ilBazli: map,
      genelIlanlar: genel,
      enCokIller: sirali.slice(0, 10),
    };
  }, [filtrelenmis]);

  const gosterilenIlanlar = useMemo(() => {
    if (seciliIl === "__GENEL__") return genelIlanlar;
    if (seciliIl) return ilBazli.get(seciliIl) ?? [];
    return filtrelenmis;
  }, [seciliIl, ilBazli, genelIlanlar, filtrelenmis]);

  const ilRengi = (ad: string, sayi: number) => {
    if (seciliIl === ad) {
      return "fill-emerald-500 stroke-emerald-700 dark:fill-emerald-500 dark:stroke-emerald-300";
    }
    if (sayi >= 4) {
      return "fill-indigo-600 hover:fill-indigo-500 stroke-white dark:fill-indigo-500 dark:hover:fill-indigo-400 dark:stroke-slate-900";
    }
    if (sayi >= 2) {
      return "fill-indigo-400 hover:fill-indigo-500 stroke-white dark:fill-indigo-600/80 dark:hover:fill-indigo-500 dark:stroke-slate-900";
    }
    if (sayi === 1) {
      return "fill-indigo-200 hover:fill-indigo-300 stroke-white dark:fill-indigo-900/90 dark:hover:fill-indigo-700 dark:stroke-slate-900";
    }
    return "fill-slate-200/90 hover:fill-slate-300 stroke-white dark:fill-slate-800 dark:hover:fill-slate-700 dark:stroke-slate-900";
  };

  const hoverSayi = hoverIl ? (ilBazli.get(hoverIl)?.length ?? 0) : 0;

  return (
    <div className="space-y-6">
      {/* Üst Harita Kartı */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 sm:text-lg">
              İllere Göre KPSS İlan Haritası
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Bir şehre tıklayarak o ildeki KPSS personel alımlarını filtreleyin.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={sadeceAktif}
                onChange={(e) => setSadeceAktif(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-900"
              />
              Sadece aktif ilanlar ({filtrelenmis.length})
            </label>

            {seciliIl && (
              <button
                type="button"
                onClick={() => setSeciliIl(null)}
                className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
              >
                Seçimi Temizle
              </button>
            )}
          </div>
        </div>

        {/* Hover bilgi çubuğu + Renk skalası */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2 text-xs dark:bg-slate-950/60">
          <div className="font-semibold text-slate-700 dark:text-slate-200">
            {hoverIl ? (
              <span>
                {hoverIl}:{" "}
                <span className="text-indigo-600 dark:text-indigo-400">{hoverSayi} ilan</span>
              </span>
            ) : seciliIl === "__GENEL__" ? (
              <span>Türkiye Geneli / Belirtilmemiş: {genelIlanlar.length} ilan</span>
            ) : seciliIl ? (
              <span>
                Seçili İl: <span className="text-emerald-600 dark:text-emerald-400">{seciliIl}</span>{" "}
                ({ilBazli.get(seciliIl)?.length ?? 0} ilan)
              </span>
            ) : (
              <span className="font-normal text-slate-500 dark:text-slate-400">
                İlan sayısını görmek için haritada bir ilin üzerine gelin veya tıklayın
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-slate-200 dark:bg-slate-800" /> 0
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-indigo-200 dark:bg-indigo-900" /> 1
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-indigo-400 dark:bg-indigo-600" /> 2–3
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-indigo-600 dark:bg-indigo-500" /> 4+
            </span>
          </div>
        </div>

        {/* 81 İl SVG Haritası */}
        <div className="mt-4 overflow-hidden rounded-xl border border-slate-100 bg-slate-50/50 p-2 dark:border-slate-800 dark:bg-slate-950/40">
          <svg
            viewBox="0 0 1000 440"
            role="img"
            aria-label="Türkiye 81 İl KPSS İlan Haritası"
            className="h-auto w-full select-none"
          >
            {TR_ILLER.map((il) => {
              const sayi = ilBazli.get(il.ad)?.length ?? 0;
              return (
                <path
                  key={il.id}
                  d={il.d}
                  strokeWidth={seciliIl === il.ad ? 1.8 : 0.9}
                  onMouseEnter={() => setHoverIl(il.ad)}
                  onMouseLeave={() => setHoverIl((prev) => (prev === il.ad ? null : prev))}
                  onClick={() => setSeciliIl((prev) => (prev === il.ad ? null : il.ad))}
                  className={`cursor-pointer transition-colors duration-150 ${ilRengi(il.ad, sayi)}`}
                >
                  <title>{`${il.ad}: ${sayi} ilan`}</title>
                </path>
              );
            })}

            {/* İlanı olan illerin üstünde sayı rozetleri */}
            {TR_ILLER.map((il) => {
              const sayi = ilBazli.get(il.ad)?.length ?? 0;
              if (sayi === 0) return null;
              return (
                <g key={`lbl-${il.id}`} className="pointer-events-none">
                  <circle
                    cx={il.cx}
                    cy={il.cy}
                    r={sayi >= 10 ? 10 : 8.5}
                    className={
                      seciliIl === il.ad
                        ? "fill-white stroke-emerald-600"
                        : "fill-white/95 stroke-indigo-600 dark:fill-slate-900 dark:stroke-indigo-400"
                    }
                    strokeWidth={1.2}
                  />
                  <text
                    x={il.cx}
                    y={il.cy + 3.2}
                    textAnchor="middle"
                    className="fill-slate-900 text-[9px] font-bold dark:fill-slate-100"
                  >
                    {sayi}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* En Çok İlan Olan İller + Türkiye Geneli Çipleri */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSeciliIl(null)}
            className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
              seciliIl === null
                ? "border-indigo-600 bg-indigo-600 text-white"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            }`}
          >
            Tümü ({filtrelenmis.length})
          </button>

          {enCokIller.map(([ad, list]) => (
            <button
              key={ad}
              type="button"
              onClick={() => setSeciliIl((prev) => (prev === ad ? null : ad))}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                seciliIl === ad
                  ? "border-emerald-600 bg-emerald-600 text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-indigo-500/50"
              }`}
            >
              {ad} ({list.length})
            </button>
          ))}

          {genelIlanlar.length > 0 && (
            <button
              type="button"
              onClick={() => setSeciliIl((prev) => (prev === "__GENEL__" ? null : "__GENEL__"))}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                seciliIl === "__GENEL__"
                  ? "border-amber-500 bg-amber-500 text-white"
                  : "border-amber-200 bg-amber-50/70 text-amber-800 hover:bg-amber-100/70 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300"
              }`}
            >
              Türkiye Geneli / Belirtilmemiş ({genelIlanlar.length})
            </button>
          )}
        </div>
      </section>

      {/* Seçili İlin İlan Kartları */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 sm:text-base">
            {seciliIl === "__GENEL__"
              ? "Türkiye Geneli / Çoklu İl İlanları"
              : seciliIl
                ? `${seciliIl} KPSS İlanları`
                : "Tüm Aktif KPSS İlanları"}{" "}
            <span className="font-normal text-slate-500 dark:text-slate-400">
              ({gosterilenIlanlar.length})
            </span>
          </h3>
        </div>

        {gosterilenIlanlar.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
              Bu ilde şu an aktif KPSS ilanı bulunmuyor.
            </p>
            <button
              type="button"
              onClick={() => setSeciliIl(null)}
              className="mt-3 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Tüm Türkiye’yi Göster
            </button>
          </div>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {gosterilenIlanlar.map((ilan) => {
              const kalan = kalanGun(ilan.son_basvuru_tarihi, bugun);
              const kodlar = puanKodlari(ilan);
              return (
                <li
                  key={ilan.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm transition hover:border-indigo-200 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500/40"
                >
                  <div>
                    <p className="truncate text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                      {ilan.kurum_adi}
                    </p>
                    <h4 className="mt-1 text-sm font-bold leading-snug text-slate-900 dark:text-slate-100">
                      {ilan.kadro_unvani ?? ilan.baslik}
                    </h4>

                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800 ring-1 ring-teal-200/80 dark:bg-teal-500/15 dark:text-teal-300">
                        {ilan.kaynak}
                      </span>
                      {ilan.egitim_duzeyi && (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {ilan.egitim_duzeyi}
                        </span>
                      )}
                      {kodlar.slice(0, 3).map((kod) => (
                        <span
                          key={kod}
                          className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                        >
                          {kod}
                        </span>
                      ))}
                    </div>

                    <div className="mt-3 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span>Son: {formatTarih(ilan.son_basvuru_tarihi)}</span>
                      {kalan !== null && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            kalan < 0
                              ? "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                              : kalan <= 3
                                ? "bg-orange-100 text-orange-800 dark:bg-orange-500/20 dark:text-orange-200"
                                : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                          }`}
                        >
                          {kalan < 0 ? "Doldu" : kalan === 0 ? "Son Gün!" : `${kalan} gün`}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex gap-2">
                    <Link
                      href={`/ilan/${encodeURIComponent(ilan.id)}`}
                      className="flex-1 rounded-xl bg-indigo-600 px-3 py-2 text-center text-xs font-semibold text-white transition hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600"
                    >
                      İlan Sayfası
                    </Link>
                    <a
                      href={resmiPortalUrl(ilan)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-center text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      {resmiPortalEtiketi(ilan)}
                    </a>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
