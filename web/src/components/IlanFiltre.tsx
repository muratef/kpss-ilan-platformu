"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import IlanDetayModal from "@/components/IlanDetayModal";
import { degerlendirIlan, type EslestirmeDurumu } from "@/lib/eslestirme";
import {
  VARSAYILAN_FILTRE,
  hesaplaOzetIstatistikler,
  ilanAnahtari,
  kalanGun,
  parseAdayPuani,
  puanKodlari,
  resmiPortalEtiketi,
  resmiPortalUrl,
  sanitizeStoredFiltre,
  trNormalize,
  type EgitimFiltresi,
  type FiltreDurumu,
  type PuanFiltresi,
} from "@/lib/filtre";
import { gecmisPuanBul, gecmisPuanKiyasla } from "@/lib/gecmisPuanlar";
import type { Ilan, VeriKaynagi } from "@/types/ilan";

type UyumSekmesi = "uyanlar" | "uygun" | "kontrol" | "uymadi";

const PROFIL_STORAGE_KEY = "kpss_ilan_profil_v1";
const FAVORI_STORAGE_KEY = "kpss_ilan_favoriler_v1";

const EGITIM_SECENEKLERI: EgitimFiltresi[] = ["Tümü", "Ortaöğretim", "Ön Lisans", "Lisans"];
const PUAN_SECENEKLERI: PuanFiltresi[] = ["Tümü", "P94", "P93", "P3", "Diğer"];

const EGITIM_ROZET: Record<string, string> = {
  Ortaöğretim:
    "bg-amber-50 text-amber-800 ring-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/30",
  "Ön Lisans":
    "bg-sky-50 text-sky-800 ring-sky-200/80 dark:bg-sky-500/15 dark:text-sky-300 dark:ring-sky-400/30",
  Lisans:
    "bg-emerald-50 text-emerald-800 ring-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/30",
  Karma:
    "bg-violet-50 text-violet-800 ring-violet-200/80 dark:bg-violet-500/15 dark:text-violet-300 dark:ring-violet-400/30",
};

const KAYNAK_ROZET: Record<string, string> = {
  "Kariyer Kapısı":
    "bg-teal-50 text-teal-800 ring-teal-200/80 dark:bg-teal-500/15 dark:text-teal-300 dark:ring-teal-400/30",
  "Resmî Gazete":
    "bg-rose-50 text-rose-800 ring-rose-200/80 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-400/30",
  "SBB Kamu İlan":
    "bg-slate-100 text-slate-700 ring-slate-200/80 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700",
};

const DURUM_ROZET: Record<Exclude<EslestirmeDurumu, "notr">, string> = {
  uygun:
    "bg-emerald-50 text-emerald-800 ring-emerald-300/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/35",
  kontrol:
    "bg-amber-50 text-amber-800 ring-amber-300/80 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/35",
  uymadi:
    "bg-rose-50 text-rose-800 ring-rose-300/80 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-400/35",
};

const DURUM_KART_KENAR: Record<EslestirmeDurumu, string> = {
  uygun: "border-l-4 border-l-emerald-500 dark:border-l-emerald-400",
  kontrol: "border-l-4 border-l-amber-400 dark:border-l-amber-400",
  uymadi: "border-l-4 border-l-rose-500/80 dark:border-l-rose-400/80",
  notr: "",
};

const DURUM_SIRA: Record<EslestirmeDurumu, number> = {
  uygun: 0,
  kontrol: 1,
  notr: 2,
  uymadi: 3,
};

function formatTarih(iso: string | null): string {
  if (!iso) return "Belirtilmemiş";
  const [y, m, d] = iso.split("-");
  return `${d}.${m}.${y}`;
}

interface Props {
  ilanlar: Ilan[];
  kaynak: VeriKaynagi;
  hata: string | null;
  initialBugun: string;
}

export default function IlanFiltre({ ilanlar, kaynak, hata, initialBugun }: Props) {
  const [filtre, setFiltre] = useState<FiltreDurumu>(VARSAYILAN_FILTRE);
  const [taslakFiltre, setTaslakFiltre] = useState<FiltreDurumu>(VARSAYILAN_FILTRE);
  const [favoriler, setFavoriler] = useState<Set<string>>(() => new Set());
  const [hydrated, setHydrated] = useState(false);
  const [seciliIlan, setSeciliIlan] = useState<Ilan | null>(null);
  const [uyumSekmesi, setUyumSekmesi] = useState<UyumSekmesi>("uyanlar");
  const [kopyalananId, setKopyalananId] = useState<string | null>(null);

  useEffect(() => {
    try {
      const storedProfil = window.localStorage.getItem(PROFIL_STORAGE_KEY);
      if (storedProfil) {
        const yuklenen = sanitizeStoredFiltre(JSON.parse(storedProfil));
        setFiltre(yuklenen);
        setTaslakFiltre(yuklenen);
      }
      const storedFavoriler = window.localStorage.getItem(FAVORI_STORAGE_KEY);
      if (storedFavoriler) {
        const parsed: unknown = JSON.parse(storedFavoriler);
        if (Array.isArray(parsed)) {
          setFavoriler(new Set(parsed.filter((item): item is string => typeof item === "string")));
        }
      }
    } catch {
      // Depolama erişimi kısıtlıysa varsayılanlarla devam et
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(
        PROFIL_STORAGE_KEY,
        JSON.stringify({
          egitimDuzeyi: filtre.egitim,
          puanTuru: filtre.puanTuru,
          adayPuani: filtre.adayPuani,
          sehir: filtre.sehir,
          anahtarKelime: filtre.arama,
          suresiDolanlariGizle: filtre.suresiDolanlariGizle,
          sadeceKaydedilenler: filtre.sadeceKaydedilenler,
        })
      );
    } catch {
      // Depolama doluysa sessizce yoksay
    }
  }, [filtre, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(FAVORI_STORAGE_KEY, JSON.stringify(Array.from(favoriler)));
    } catch {
      // Depolama doluysa sessizce yoksay
    }
  }, [favoriler, hydrated]);

  const adayPuaniNum = useMemo(() => parseAdayPuani(filtre.adayPuani), [filtre.adayPuani]);
  const profilAktif =
    filtre.egitim !== "Tümü" || filtre.puanTuru !== "Tümü" || adayPuaniNum !== null;

  // Temel filtreler (süre, favori, şehir, arama) + her ilan için akıllı profil eşleştirme
  const degerlendirilmisler = useMemo(() => {
    const sehirSorgu = trNormalize(filtre.sehir);
    const aramaTerimleri = trNormalize(filtre.arama).split(/\s+/).filter(Boolean);

    return ilanlar
      .filter((ilan) => {
        if (
          filtre.sadeceKaydedilenler &&
          !favoriler.has(ilanAnahtari(ilan)) &&
          !favoriler.has(ilan.kaynak_url)
        ) {
          return false;
        }
        if (
          filtre.suresiDolanlariGizle &&
          ilan.son_basvuru_tarihi &&
          ilan.son_basvuru_tarihi < initialBugun
        ) {
          return false;
        }
        if (
          sehirSorgu &&
          !trNormalize(`${ilan.sehir ?? ""} ${ilan.kurum_adi}`).includes(sehirSorgu)
        ) {
          return false;
        }
        if (aramaTerimleri.length > 0) {
          const metin = trNormalize(
            [
              ilan.kurum_adi,
              ilan.baslik,
              ilan.kadro_unvani ?? "",
              ilan.kaynak,
              ilan.sehir ?? "",
              ilan.puan_turu ?? "",
              ilan.nitelik_kodlari.join(" "),
              ilan.mezuniyet_bolumleri.join(" "),
              ilan.ham_metin ?? "",
            ].join("\n")
          );
          if (!aramaTerimleri.every((t) => metin.includes(t))) return false;
        }
        return true;
      })
      .map((ilan) => ({
        ilan,
        eslestirme: degerlendirIlan(ilan, filtre),
        gecmisPuan: gecmisPuanBul(ilan),
      }))
      .sort((a, b) => {
        const siraFark = DURUM_SIRA[a.eslestirme.durum] - DURUM_SIRA[b.eslestirme.durum];
        if (siraFark !== 0) return siraFark;
        return (a.ilan.son_basvuru_tarihi ?? "9999").localeCompare(
          b.ilan.son_basvuru_tarihi ?? "9999"
        );
      });
  }, [ilanlar, filtre, initialBugun, favoriler]);

  const uyumSayilari = useMemo(() => {
    let uygun = 0;
    let kontrol = 0;
    let uymadi = 0;
    for (const item of degerlendirilmisler) {
      if (item.eslestirme.durum === "uygun") uygun += 1;
      else if (item.eslestirme.durum === "kontrol") kontrol += 1;
      else if (item.eslestirme.durum === "uymadi") uymadi += 1;
    }
    return { uygun, kontrol, uymadi, uyanlar: uygun + kontrol };
  }, [degerlendirilmisler]);

  const sonuclar = useMemo(() => {
    if (!profilAktif) return degerlendirilmisler;
    if (uyumSekmesi === "uygun") {
      return degerlendirilmisler.filter((x) => x.eslestirme.durum === "uygun");
    }
    if (uyumSekmesi === "kontrol") {
      return degerlendirilmisler.filter((x) => x.eslestirme.durum === "kontrol");
    }
    if (uyumSekmesi === "uymadi") {
      return degerlendirilmisler.filter((x) => x.eslestirme.durum === "uymadi");
    }
    return degerlendirilmisler.filter((x) => x.eslestirme.durum !== "uymadi");
  }, [degerlendirilmisler, profilAktif, uyumSekmesi]);

  const ozet = useMemo(
    () =>
      hesaplaOzetIstatistikler(
        ilanlar,
        profilAktif ? uyumSayilari.uyanlar : degerlendirilmisler.length,
        initialBugun
      ),
    [ilanlar, profilAktif, uyumSayilari.uyanlar, degerlendirilmisler.length, initialBugun]
  );

  const sehirler = useMemo(
    () =>
      Array.from(new Set(ilanlar.map((i) => i.sehir).filter((s): s is string => Boolean(s)))).sort(
        (a, b) => a.localeCompare(b, "tr")
      ),
    [ilanlar]
  );

  const taslakGuncelle = <K extends keyof FiltreDurumu>(key: K, value: FiltreDurumu[K]) =>
    setTaslakFiltre((prev) => ({ ...prev, [key]: value }));

  const anlikGuncelle = <K extends keyof FiltreDurumu>(key: K, value: FiltreDurumu[K]) => {
    setFiltre((prev) => ({ ...prev, [key]: value }));
    setTaslakFiltre((prev) => ({ ...prev, [key]: value }));
  };

  const filtreleriUygula = () => {
    setFiltre(taslakFiltre);
    setUyumSekmesi("uyanlar");
  };

  const filtreleriSifirla = () => {
    setFiltre(VARSAYILAN_FILTRE);
    setTaslakFiltre(VARSAYILAN_FILTRE);
    setUyumSekmesi("uyanlar");
    try {
      window.localStorage.removeItem(PROFIL_STORAGE_KEY);
    } catch {
      // Yoksay
    }
  };

  const linkKopyala = async (ilan: Ilan) => {
    const url = `${window.location.origin}/ilan/${encodeURIComponent(ilan.id)}`;
    try {
      await navigator.clipboard.writeText(url);
      setKopyalananId(ilan.id);
      window.setTimeout(() => {
        setKopyalananId((prev) => (prev === ilan.id ? null : prev));
      }, 1800);
    } catch {
      // Pano erişimi yoksa sessizce yoksay
    }
  };

  const uygulanmamisDegisiklikVar =
    taslakFiltre.egitim !== filtre.egitim ||
    taslakFiltre.puanTuru !== filtre.puanTuru ||
    taslakFiltre.adayPuani !== filtre.adayPuani ||
    taslakFiltre.sehir !== filtre.sehir ||
    taslakFiltre.arama !== filtre.arama ||
    taslakFiltre.suresiDolanlariGizle !== filtre.suresiDolanlariGizle ||
    taslakFiltre.sadeceKaydedilenler !== filtre.sadeceKaydedilenler;

  const toggleFavori = (kaynakUrl: string) => {
    setFavoriler((prev) => {
      const next = new Set(prev);
      if (next.has(kaynakUrl)) {
        next.delete(kaynakUrl);
      } else {
        next.add(kaynakUrl);
      }
      return next;
    });
  };

  const aktifFiltreVar =
    filtre.egitim !== VARSAYILAN_FILTRE.egitim ||
    filtre.puanTuru !== VARSAYILAN_FILTRE.puanTuru ||
    filtre.adayPuani !== VARSAYILAN_FILTRE.adayPuani ||
    filtre.sehir !== VARSAYILAN_FILTRE.sehir ||
    filtre.arama !== VARSAYILAN_FILTRE.arama ||
    filtre.suresiDolanlariGizle !== VARSAYILAN_FILTRE.suresiDolanlariGizle ||
    filtre.sadeceKaydedilenler !== VARSAYILAN_FILTRE.sadeceKaydedilenler ||
    uygulanmamisDegisiklikVar;

  return (
    <div className="space-y-6">
      {/* Üst Özet İstatistik Şeridi (3 Kompakt Kart) */}
      <section
        aria-label="İlan özet istatistikleri"
        className="grid grid-cols-1 gap-4 sm:grid-cols-3"
      >
        <div className="flex items-center gap-4 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-400 dark:ring-indigo-400/25">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z"
              />
            </svg>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Toplam Aktif İlan
            </p>
            <p
              data-testid="stat-toplam-aktif"
              className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-slate-100"
            >
              {ozet.toplamAktif}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100 dark:bg-emerald-500/15 dark:text-emerald-400 dark:ring-emerald-400/25">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M9 12.75 11.25 15 15 9.75M21 12c0 1.268-.63 2.39-1.593 3.068a3.745 3.745 0 0 1-1.043 3.296 3.745 3.745 0 0 1-3.296 1.043A3.745 3.745 0 0 1 12 21c-1.268 0-2.39-.63-3.068-1.593a3.746 3.746 0 0 1-3.296-1.043 3.745 3.745 0 0 1-1.043-3.296A3.745 3.745 0 0 1 3 12c0-1.268.63-2.39 1.593-3.068a3.745 3.745 0 0 1 1.043-3.296 3.746 3.746 0 0 1 3.296-1.043A3.746 3.746 0 0 1 12 3c1.268 0 2.39.63 3.068 1.593a3.746 3.746 0 0 1 3.296 1.043 3.746 3.746 0 0 1 1.043 3.296A3.745 3.745 0 0 1 21 12Z"
              />
            </svg>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Profiline Uyan İlan
            </p>
            <p
              data-testid="stat-profile-uyan"
              className="mt-0.5 text-2xl font-bold tracking-tight text-emerald-700 tabular-nums dark:text-emerald-400"
            >
              {ozet.profileUyan}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-amber-100 dark:bg-amber-500/15 dark:text-amber-400 dark:ring-amber-400/25">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
              />
            </svg>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Son 3 Günü Kalan (Acil)
            </p>
            <p
              data-testid="stat-acil-ilan"
              className="mt-0.5 text-2xl font-bold tracking-tight text-amber-700 tabular-nums dark:text-amber-400"
            >
              {ozet.acilIlan}
            </p>
          </div>
        </div>
      </section>

      {/* Ana İçerik: Sol Profil Paneli + Sağ İlan Listesi */}
      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <aside className="h-fit min-w-0 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:sticky lg:top-6">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Bana Uygun İlanları Bul
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Tercihleriniz tarayıcınızda otomatik saklanır.
            </p>
          </div>

          <form
            className="mt-4 space-y-3.5"
            onSubmit={(e) => {
              e.preventDefault();
              filtreleriUygula();
            }}
            aria-label="İlan filtreleri"
          >
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-1">
              <label className="block">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Eğitim Düzeyi
                </span>
                <select
                  name="egitim"
                  value={taslakFiltre.egitim}
                  onChange={(e) => taslakGuncelle("egitim", e.target.value as EgitimFiltresi)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-indigo-400 dark:focus:ring-indigo-500/30"
                >
                  {EGITIM_SECENEKLERI.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Puan Türü
                </span>
                <select
                  name="puanTuru"
                  value={taslakFiltre.puanTuru}
                  onChange={(e) => taslakGuncelle("puanTuru", e.target.value as PuanFiltresi)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-indigo-400 dark:focus:ring-indigo-500/30"
                >
                  {PUAN_SECENEKLERI.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-1">
              <label className="block">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  KPSS Puanım
                </span>
                <input
                  name="adayPuani"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={100}
                  step="0.01"
                  placeholder="ör. 82,5"
                  value={taslakFiltre.adayPuani}
                  onChange={(e) => taslakGuncelle("adayPuani", e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 transition placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400 dark:focus:ring-indigo-500/30"
                />
                <span className="mt-1 block text-[11px] text-slate-500 dark:text-slate-400">
                  Taban puanı üstündeki ilanlar gizlenir; şartsızlar gösterilir.
                </span>
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Şehir
                </span>
                <input
                  name="sehir"
                  type="text"
                  list="sehir-listesi"
                  placeholder="ör. İstanbul"
                  value={taslakFiltre.sehir}
                  onChange={(e) => taslakGuncelle("sehir", e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 transition placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400 dark:focus:ring-indigo-500/30"
                />
                <datalist id="sehir-listesi">
                  {sehirler.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </label>
            </div>

            <label className="block">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Anahtar Kelime / Bölüm / Nitelik Kodu
              </span>
              <input
                name="arama"
                type="search"
                placeholder="ör. Bilişim, YBS, 2025, 4429"
                value={taslakFiltre.arama}
                onChange={(e) => taslakGuncelle("arama", e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 transition placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400 dark:focus:ring-indigo-500/30"
              />
            </label>

            <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300">
                <input
                  name="suresiDolanlariGizle"
                  type="checkbox"
                  checked={taslakFiltre.suresiDolanlariGizle}
                  onChange={(e) => taslakGuncelle("suresiDolanlariGizle", e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-900"
                />
                Süresi dolmuş ilanları gizle
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-2 text-sm text-slate-700 dark:text-slate-300">
                <span className="flex items-center gap-2.5">
                  <input
                    name="sadeceKaydedilenler"
                    type="checkbox"
                    checked={taslakFiltre.sadeceKaydedilenler}
                    onChange={(e) => taslakGuncelle("sadeceKaydedilenler", e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-amber-500 focus:ring-amber-400 dark:border-slate-600 dark:bg-slate-900"
                  />
                  Sadece kaydettiklerim
                </span>
                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 tabular-nums ring-1 ring-amber-200/70 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/30">
                  {favoriler.size}
                </span>
              </label>
            </div>

            <div className="flex items-center justify-between gap-2.5 pt-2">
              <button
                type="button"
                onClick={filtreleriSifirla}
                disabled={!aktifFiltreVar}
                className="rounded-xl border border-rose-600 bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:border-rose-700 hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-45 dark:border-rose-500 dark:bg-rose-600 dark:hover:border-rose-400 dark:hover:bg-rose-500"
              >
                Filtreleri Sıfırla
              </button>

              <button
                type="submit"
                data-testid="filtre-uygula-btn"
                className={`relative inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-sm transition ${
                  uygulanmamisDegisiklikVar
                    ? "bg-indigo-600 ring-2 ring-indigo-300 hover:bg-indigo-700 dark:bg-indigo-500 dark:ring-indigo-400/50 dark:hover:bg-indigo-400"
                    : "bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600"
                }`}
              >
                {uygulanmamisDegisiklikVar && (
                  <span className="h-2 w-2 rounded-full bg-amber-300" aria-hidden="true" />
                )}
                Filtreleri Uygula
              </button>
            </div>
          </form>

          <p className="mt-4 border-t border-slate-100 pt-3 text-[11px] text-slate-400 dark:border-slate-800 dark:text-slate-500">
            Kaynak: {kaynak === "supabase" ? "Supabase" : "worker/sample_ilanlar.json"} ·{" "}
            {ilanlar.length} toplam kayıt
          </p>
        </aside>

        {/* Sağ Bölüm: Sonuç Araç Çubuğu ve İlan Kartları */}
        <section aria-live="polite" className="min-w-0">
          {hata && (
            <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
              {hata}
            </div>
          )}

          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-baseline gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 sm:text-base">
                <span data-testid="sonuc-sayisi" className="tabular-nums">
                  {sonuclar.length}
                </span>{" "}
                uygun ilan listeleniyor
              </h2>
              <span className="hidden text-xs text-slate-400 dark:text-slate-600 sm:inline">•</span>
              <span className="hidden text-xs text-slate-500 dark:text-slate-400 sm:inline">
                Son başvuru tarihine göre sıralı
              </span>
            </div>

            <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => anlikGuncelle("sadeceKaydedilenler", false)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  !filtre.sadeceKaydedilenler
                    ? "bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                }`}
              >
                Tüm İlanlar
              </button>
              <button
                type="button"
                onClick={() => anlikGuncelle("sadeceKaydedilenler", true)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  filtre.sadeceKaydedilenler
                    ? "bg-white text-amber-800 shadow-sm dark:bg-slate-900 dark:text-amber-300"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                }`}
              >
                Kaydettiklerim
                <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[11px] font-bold text-amber-800 tabular-nums dark:bg-amber-500/20 dark:text-amber-300">
                  {favoriler.size}
                </span>
              </button>
            </div>
          </div>

          {profilAktif && (
            <div
              role="tablist"
              aria-label="Profil uyumluluk sekmeleri"
              className="mb-4 flex flex-wrap items-center gap-2"
            >
              {(
                [
                  {
                    key: "uyanlar",
                    label: "Profilime Uyanlar",
                    count: uyumSayilari.uyanlar,
                    aktifCls:
                      "border-indigo-500 bg-indigo-600 text-white shadow-sm dark:border-indigo-400 dark:bg-indigo-500",
                    pasifCls:
                      "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800",
                  },
                  {
                    key: "uygun",
                    label: "✓ Tam Uygun",
                    count: uyumSayilari.uygun,
                    aktifCls:
                      "border-emerald-600 bg-emerald-600 text-white shadow-sm dark:border-emerald-500 dark:bg-emerald-600",
                    pasifCls:
                      "border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100/70 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:bg-emerald-500/20",
                  },
                  {
                    key: "kontrol",
                    label: "! Kontrol Et",
                    count: uyumSayilari.kontrol,
                    aktifCls:
                      "border-amber-500 bg-amber-500 text-white shadow-sm dark:border-amber-400 dark:bg-amber-500",
                    pasifCls:
                      "border-amber-200 bg-amber-50/70 text-amber-800 hover:bg-amber-100/70 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300 dark:hover:bg-amber-500/20",
                  },
                  {
                    key: "uymadi",
                    label: "✕ Uymayanlar",
                    count: uyumSayilari.uymadi,
                    aktifCls:
                      "border-rose-600 bg-rose-600 text-white shadow-sm dark:border-rose-500 dark:bg-rose-600",
                    pasifCls:
                      "border-rose-200 bg-rose-50/70 text-rose-800 hover:bg-rose-100/70 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20",
                  },
                ] as const
              ).map((sekme) => {
                const aktif = uyumSekmesi === sekme.key;
                return (
                  <button
                    key={sekme.key}
                    type="button"
                    role="tab"
                    aria-selected={aktif}
                    onClick={() => setUyumSekmesi(sekme.key)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                      aktif ? sekme.aktifCls : sekme.pasifCls
                    }`}
                  >
                    <span>{sekme.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
                        aktif
                          ? "bg-white/20 text-white"
                          : "bg-white/80 text-current dark:bg-slate-950/50"
                      }`}
                    >
                      {sekme.count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {sonuclar.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                {filtre.sadeceKaydedilenler
                  ? "Henüz kaydettiğiniz veya mevcut filtrelere uyan favori ilanınız yok."
                  : "Seçili kriterlere uygun KPSS ilanı bulunamadı."}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Filtreleri sıfırlayarak tüm aktif ilanlara dönebilirsiniz.
              </p>
              <button
                type="button"
                onClick={filtreleriSifirla}
                className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600"
              >
                Filtreleri Sıfırla
              </button>
            </div>
          ) : (
            <ul className="grid min-w-0 gap-4 xl:grid-cols-2">
              {sonuclar.map(({ ilan, eslestirme, gecmisPuan }) => {
                const anahtar = ilanAnahtari(ilan);
                const portalUrl = resmiPortalUrl(ilan);
                const kalan = kalanGun(ilan.son_basvuru_tarihi, initialBugun);
                const kodlar = puanKodlari(ilan);
                const isFavori = favoriler.has(anahtar) || favoriler.has(ilan.kaynak_url);
                const etiketler = [...ilan.nitelik_kodlari, ...ilan.mezuniyet_bolumleri];
                const gorunenEtiketler = etiketler.slice(0, 3);
                const fazlaEtiket = etiketler.length - gorunenEtiketler.length;
                const puanKiyas = gecmisPuanKiyasla(adayPuaniNum, gecmisPuan);

                return (
                  <li
                    key={anahtar}
                    data-testid="ilan-karti"
                    className={`flex min-w-0 flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500/40 ${DURUM_KART_KENAR[eslestirme.durum]}`}
                  >
                    <div className="min-w-0">
                      {/* 1. Kurum Adı, Başlık ve Favori Butonu */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                            {ilan.kurum_adi}
                          </p>
                          <h3 className="mt-1 text-base font-bold leading-snug text-slate-900 dark:text-slate-100">
                            {ilan.kadro_unvani ?? ilan.baslik}
                          </h3>
                          {ilan.kadro_unvani && ilan.kadro_unvani !== ilan.baslik && (
                            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                              {ilan.baslik}
                            </p>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleFavori(anahtar)}
                          aria-label={isFavori ? "Favorilerden çıkar" : "Favoriye ekle"}
                          aria-pressed={isFavori}
                          title={isFavori ? "Kaydedilenlerden çıkar" : "Favoriye ekle"}
                          className={`shrink-0 rounded-xl border p-2 transition ${
                            isFavori
                              ? "border-amber-200 bg-amber-50 text-amber-500 hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-400 dark:hover:bg-amber-500/25"
                              : "border-slate-200 bg-slate-50/70 text-slate-400 hover:border-amber-200 hover:bg-amber-50/60 hover:text-amber-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:border-amber-500/40 dark:hover:bg-amber-500/15 dark:hover:text-amber-400"
                          }`}
                        >
                          <svg
                            className={`h-4 w-4 ${isFavori ? "fill-amber-400" : "fill-none"}`}
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth={2}
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M11.48 3.499a.562.562 0 0 1 1.04 0l2.125 5.111a.563.563 0 0 0 .475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 0 0-.182.557l1.285 5.385a.562.562 0 0 1-.84.61l-4.725-2.885a.562.562 0 0 0-.586 0L6.982 20.54a.562.562 0 0 1-.84-.61l1.285-5.386a.562.562 0 0 0-.182-.557l-4.204-3.602a.562.562 0 0 1 .321-.988l5.518-.442a.563.563 0 0 0 .475-.345L11.48 3.5Z"
                            />
                          </svg>
                        </button>
                      </div>

                      {/* 2. Renk Kodlu Rozetler (Uyumluluk + Kaynak + Eğitim + Puan Türü + Puan Durumu) */}
                      <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                        {eslestirme.durum !== "notr" && (
                          <span
                            data-testid={`uyum-rozet-${eslestirme.durum}`}
                            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ${DURUM_ROZET[eslestirme.durum]}`}
                          >
                            {eslestirme.durum === "uygun"
                              ? "✓ Uygun"
                              : eslestirme.durum === "kontrol"
                                ? "! Kontrol Et"
                                : "✕ Uymadı"}
                          </span>
                        )}

                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${
                            KAYNAK_ROZET[ilan.kaynak] ?? KAYNAK_ROZET["SBB Kamu İlan"]
                          }`}
                        >
                          {ilan.kaynak}
                        </span>

                        {ilan.egitim_duzeyi && (
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${EGITIM_ROZET[ilan.egitim_duzeyi]}`}
                          >
                            {ilan.egitim_duzeyi}
                          </span>
                        )}

                        {kodlar.slice(0, 4).map((kod) => (
                          <span
                            key={kod}
                            className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200/80 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-400/30"
                          >
                            {kod}
                          </span>
                        ))}
                        {kodlar.length > 4 && (
                          <span className="rounded-full bg-indigo-50/70 px-2 py-0.5 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200/70 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-400/30">
                            +{kodlar.length - 4}
                          </span>
                        )}

                        {adayPuaniNum !== null ? (
                          ilan.taban_puan === null ? (
                            <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 ring-1 ring-blue-200/80 dark:bg-blue-500/15 dark:text-blue-300 dark:ring-blue-400/30">
                              Taban Puan Şartı Yok
                            </span>
                          ) : (
                            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/30">
                              Puanın Uygun (Taban: {ilan.taban_puan.toLocaleString("tr-TR")})
                            </span>
                          )
                        ) : (
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${
                              ilan.taban_puan === null
                                ? "bg-blue-50/70 text-blue-700 ring-blue-200/70 dark:bg-blue-500/15 dark:text-blue-300 dark:ring-blue-400/30"
                                : "bg-slate-100 text-slate-700 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700"
                            }`}
                          >
                            {ilan.taban_puan !== null
                              ? `Taban: ${ilan.taban_puan.toLocaleString("tr-TR")}`
                              : "Taban Puan Şartı Yok"}
                          </span>
                        )}
                      </div>

                      {/* 2b. Akıllı Uyumluluk Gerekçesi & Geçmiş ÖSYM Referansı */}
                      {(eslestirme.durum !== "notr" || gecmisPuan) && (
                        <div className="mt-3 space-y-1.5 rounded-xl bg-slate-50/90 px-3 py-2 text-[11px] ring-1 ring-slate-200/70 dark:bg-slate-950/60 dark:ring-slate-800">
                          {eslestirme.durum !== "notr" && (
                            <p
                              className={`font-medium ${
                                eslestirme.durum === "uygun"
                                  ? "text-emerald-700 dark:text-emerald-300"
                                  : eslestirme.durum === "kontrol"
                                    ? "text-amber-800 dark:text-amber-300"
                                    : "text-rose-700 dark:text-rose-300"
                              }`}
                            >
                              {eslestirme.ozetNeden}
                            </p>
                          )}

                          {gecmisPuan && (
                            <div className="flex flex-wrap items-center justify-between gap-1.5 text-slate-600 dark:text-slate-400">
                              <span className="inline-flex items-center gap-1 font-medium">
                                <span className="text-indigo-500 dark:text-indigo-400">★</span>
                                Geçmiş 4/B:{" "}
                                <strong className="font-semibold text-slate-800 tabular-nums dark:text-slate-200">
                                  {gecmisPuan.sozlesmeliMin.toLocaleString("tr-TR")}
                                </strong>
                                {gecmisPuan.osymMin !== null && (
                                  <>
                                    {" "}
                                    · ÖSYM:{" "}
                                    <strong className="font-semibold text-slate-800 tabular-nums dark:text-slate-200">
                                      {gecmisPuan.osymMin.toLocaleString("tr-TR")}
                                    </strong>
                                  </>
                                )}
                              </span>
                              {puanKiyas && (
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                    puanKiyas.durum === "guclu"
                                      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                                      : puanKiyas.durum === "sinirda"
                                        ? "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                                        : "bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300"
                                  }`}
                                >
                                  {puanKiyas.etiket}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {/* 3. Şehir ve Kalan Gün Sayacı */}
                      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                          <svg
                            className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500"
                            viewBox="0 0 20 20"
                            fill="currentColor"
                          >
                            <path
                              fillRule="evenodd"
                              d="m9.69 18.933.003.001C9.89 19.02 10 19 10 19s.11.02.308-.066l.002-.001.006-.003.018-.008a5.741 5.741 0 0 0 .281-.14c.186-.096.446-.24.757-.433.62-.384 1.445-.966 2.274-1.765C15.302 14.988 17 12.493 17 9A7 7 0 1 0 3 9c0 3.492 1.698 5.988 3.355 7.584a13.731 13.731 0 0 0 2.273 1.765 11.842 11.842 0 0 0 .976.544l.062.029.018.008.006.003ZM10 11.25a2.25 2.25 0 1 0 0-4.5 2.25 2.25 0 0 0 0 4.5Z"
                              clipRule="evenodd"
                            />
                          </svg>
                          {ilan.sehir ?? "Çeşitli / Belirtilmemiş"}
                        </span>

                        <div className="flex items-center gap-2">
                          <span className="text-slate-500 tabular-nums dark:text-slate-400">
                            Son: {formatTarih(ilan.son_basvuru_tarihi)}
                          </span>
                          {kalan !== null && (
                            <span
                              className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                                kalan < 0
                                  ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-400/30"
                                  : kalan <= 1
                                    ? "bg-rose-100 text-rose-800 ring-1 ring-rose-300 dark:bg-rose-500/20 dark:text-rose-200 dark:ring-rose-400/40"
                                    : kalan <= 3
                                      ? "bg-orange-100 text-orange-800 ring-1 ring-orange-300 dark:bg-orange-500/20 dark:text-orange-200 dark:ring-orange-400/40"
                                      : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                              }`}
                            >
                              {kalan < 0
                                ? "Süresi Doldu"
                                : kalan === 0
                                  ? "Son Gün!"
                                  : kalan <= 3
                                    ? `Son ${kalan} Gün!`
                                    : `${kalan} gün`}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* 4. Nitelik Kodları / Mezuniyet Bölümleri (En fazla 3 + "+X daha") */}
                      {gorunenEtiketler.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                          {gorunenEtiketler.map((etiket) => (
                            <span
                              key={etiket}
                              className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                            >
                              {etiket}
                            </span>
                          ))}
                          {fazlaEtiket > 0 && (
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                              +{fazlaEtiket} daha
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Kart Aksiyonları */}
                    <div className="mt-4 flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setSeciliIlan(ilan)}
                        className="flex-1 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600"
                      >
                        Detayı İncele
                      </button>
                      <a
                        href={portalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      >
                        {resmiPortalEtiketi(ilan)}
                        <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                          <path
                            fillRule="evenodd"
                            d="M4.25 5.5a.75.75 0 0 0-.75.75v8.5c0 .414.336.75.75.75h8.5a.75.75 0 0 0 .75-.75v-4a.75.75 0 0 1 1.5 0v4A2.25 2.25 0 0 1 12.75 17h-8.5A2.25 2.25 0 0 1 2 14.75v-8.5A2.25 2.25 0 0 1 4.25 4h5a.75.75 0 0 1 0 1.5h-5Zm7.5-1.5a.75.75 0 0 1 .75-.75h4.5a.75.75 0 0 1 .75.75v4.5a.75.75 0 0 1-1.5 0V5.81l-5.72 5.72a.75.75 0 1 1-1.06-1.06l5.72-5.72H12.5a.75.75 0 0 1-.75-.75Z"
                            clipRule="evenodd"
                          />
                        </svg>
                      </a>
                      <button
                        type="button"
                        onClick={() => linkKopyala(ilan)}
                        title="Paylaşılabilir ilan linkini kopyala"
                        aria-label="Paylaşılabilir ilan linkini kopyala"
                        className={`shrink-0 rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                          kopyalananId === ilan.id
                            ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300"
                            : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                        }`}
                      >
                        {kopyalananId === ilan.id ? "✓" : (
                          <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                            <path d="M13 4.5a2.5 2.5 0 1 1 .702 1.737L6.97 9.604a2.518 2.518 0 0 1 0 .792l6.733 3.367a2.5 2.5 0 1 1-.671 1.341l-6.733-3.367a2.5 2.5 0 1 1 0-3.475l6.733-3.366A2.52 2.52 0 0 1 13 4.5Z" />
                          </svg>
                        )}
                      </button>
                      <Link
                        href={`/ilan/${encodeURIComponent(ilan.id)}`}
                        title="İlanın kendi sayfasını aç"
                        aria-label="İlanın kendi sayfasını aç"
                        className="shrink-0 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                      >
                        <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                          <path
                            fillRule="evenodd"
                            d="M5.22 14.78a.75.75 0 0 0 1.06 0l7.22-7.22v5.69a.75.75 0 0 0 1.5 0v-7.5a.75.75 0 0 0-.75-.75h-7.5a.75.75 0 0 0 0 1.5h5.69l-7.22 7.22a.75.75 0 0 0 0 1.06Z"
                            clipRule="evenodd"
                          />
                        </svg>
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {seciliIlan && (
        <IlanDetayModal
          ilan={seciliIlan}
          isFavori={favoriler.has(ilanAnahtari(seciliIlan)) || favoriler.has(seciliIlan.kaynak_url)}
          eslestirme={degerlendirIlan(seciliIlan, filtre)}
          adayPuani={adayPuaniNum}
          onToggleFavori={() => toggleFavori(ilanAnahtari(seciliIlan))}
          onClose={() => setSeciliIlan(null)}
        />
      )}
    </div>
  );
}
