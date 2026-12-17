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
import { gecmisPuanBul } from "@/lib/gecmisPuanlar";
import type { Ilan, VeriKaynagi } from "@/types/ilan";

type UyumSekmesi = "uyanlar" | "uygun" | "kontrol" | "uymadi";

const PROFIL_STORAGE_KEY = "kpss_ilan_profil_v1";
const FAVORI_STORAGE_KEY = "kpss_ilan_favoriler_v1";

const EGITIM_SECENEKLERI: EgitimFiltresi[] = ["Tümü", "Ortaöğretim", "Ön Lisans", "Lisans"];
const PUAN_SECENEKLERI: PuanFiltresi[] = ["Tümü", "P94", "P93", "P3", "Diğer"];

const DURUM_ROZET: Record<Exclude<EslestirmeDurumu, "notr">, string> = {
  uygun:
    "bg-[#E3F2EA] text-[#17523E] ring-[#BBDCC9] dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/30",
  kontrol:
    "bg-[#FDF1DF] text-[#9A531E] ring-[#EED3AC] dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/30",
  uymadi:
    "bg-[#FCEAE8] text-[#A2352C] ring-[#F0C4BF] dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-400/30",
};

const DURUM_KART_KENAR: Record<EslestirmeDurumu, string> = {
  uygun: "border-l-[3px] border-l-[#1D5C4B] dark:border-l-[#4EB696]",
  kontrol: "border-l-[3px] border-l-[#D27B3B] dark:border-l-amber-400",
  uymadi: "border-l-[3px] border-l-[#C4493F] dark:border-l-rose-400",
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
  const taslakPuanNum = useMemo(
    () => parseAdayPuani(taslakFiltre.adayPuani),
    [taslakFiltre.adayPuani]
  );
  const profilAktif =
    filtre.egitim !== "Tümü" || filtre.puanTuru !== "Tümü" || adayPuaniNum !== null;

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

  const toggleFavori = (kaynakUrl: string) => {
    setFavoriler((prev) => {
      const next = new Set(prev);
      if (next.has(kaynakUrl)) next.delete(kaynakUrl);
      else next.add(kaynakUrl);
      return next;
    });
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
      {/* Üst Kompakt Özet İstatistik Şeridi */}
      <section aria-label="İlan özet istatistikleri" className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <div className="flex items-center justify-between gap-2.5 rounded-xl border border-[#E5DDD0] bg-[#FFFDF9] px-3.5 py-2 shadow-xs dark:border-[#262E2A] dark:bg-[#191F1C]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#E7F2EC] text-[#1D5C4B] ring-1 ring-[#CEE3D7] dark:bg-[#1D5C4B]/25 dark:text-[#66C3A6] dark:ring-[#2C6E5A]/40">
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z"
                />
              </svg>
            </div>
            <p className="text-xs font-medium text-[#6C665B] dark:text-[#9AA59F]">
              Toplam Aktif İlan
            </p>
          </div>
          <p
            data-testid="stat-toplam-aktif"
            className="text-base font-extrabold tracking-tight text-[#1E2421] tabular-nums dark:text-[#F2EDE4]"
          >
            {ozet.toplamAktif}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2.5 rounded-xl border border-[#E5DDD0] bg-[#FFFDF9] px-3.5 py-2 shadow-xs dark:border-[#262E2A] dark:bg-[#191F1C]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#E1EFE7] text-[#17523E] ring-1 ring-[#C3DFCF] dark:bg-emerald-500/20 dark:text-emerald-300 dark:ring-emerald-400/30">
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
                />
              </svg>
            </div>
            <p className="text-xs font-medium text-[#6C665B] dark:text-[#9AA59F]">
              Profiline Uyan
            </p>
          </div>
          <p
            data-testid="stat-profile-uyan"
            className="text-base font-extrabold tracking-tight text-[#1D5C4B] tabular-nums dark:text-[#5DC2A2]"
          >
            {ozet.profileUyan}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2.5 rounded-xl border border-[#E5DDD0] bg-[#FFFDF9] px-3.5 py-2 shadow-xs dark:border-[#262E2A] dark:bg-[#191F1C]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FBECE2] text-[#B85725] ring-1 ring-[#F1D2BE] dark:bg-[#C86432]/20 dark:text-[#F2A46D] dark:ring-[#C86432]/35">
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
                />
              </svg>
            </div>
            <p className="text-xs font-medium text-[#6C665B] dark:text-[#9AA59F]">
              Son 3 Gün (Acil)
            </p>
          </div>
          <p
            data-testid="stat-acil-ilan"
            className="text-base font-extrabold tracking-tight text-[#B85725] tabular-nums dark:text-[#F2A46D]"
          >
            {ozet.acilIlan}
          </p>
        </div>
      </section>

      {/* Ana İçerik: Öne Çıkan Görsel Filtre Paneli + Ferah İlan Kartları */}
      <div className="grid gap-6 lg:grid-cols-[350px_1fr]">
        <aside className="h-fit min-w-0 overflow-hidden rounded-2xl border border-[#DDD3C3] bg-[#FFFDF9] shadow-sm dark:border-[#27302C] dark:bg-[#191F1C] lg:sticky lg:top-20">
          {/* Vurgulu Panel Başlığı */}
          <div className="border-b border-[#E5DDD0] bg-[#F2EBE0] px-5 py-4 dark:border-[#262E2A] dark:bg-[#1F2723]">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1D5C4B] text-[#FAF6EE] dark:bg-[#25745E]">
                <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                  <path
                    fillRule="evenodd"
                    d="M2.628 1.601C5.028 1.206 7.49 1 10 1s4.973.206 7.372.601a.75.75 0 0 1 .628.74v2.288a2.25 2.25 0 0 1-.659 1.59l-4.682 4.683a2.25 2.25 0 0 0-.659 1.59v3.037c0 .684-.31 1.33-.844 1.757l-1.937 1.55A.75.75 0 0 1 8 18.25v-5.757a2.25 2.25 0 0 0-.659-1.591L2.659 6.22A2.25 2.25 0 0 1 2 4.629V2.34a.75.75 0 0 1 .628-.74Z"
                    clipRule="evenodd"
                  />
                </svg>
              </span>
              <div>
                <h2 className="text-sm font-bold text-[#1E2421] dark:text-[#F2EDE4]">
                  Aday Profilim & Filtre
                </h2>
                <p className="text-[11px] text-[#6C665B] dark:text-[#96A29B]">
                  Seçimini yap, <strong className="font-semibold">Filtreleri Uygula</strong>’ya bas.
                </p>
              </div>
            </div>
          </div>

          <form
            className="space-y-4 p-5"
            onSubmit={(e) => {
              e.preventDefault();
              filtreleriUygula();
            }}
            aria-label="İlan filtreleri"
          >
            {/* 1. Eğitim Düzeyi — Tıklanabilir Kartlar */}
            <div>
              <span className="text-xs font-bold text-[#3A433E] dark:text-[#D5CFC3]">
                Eğitim Düzeyi
              </span>
              <div className="mt-2 grid grid-cols-2 gap-1.5" role="group" aria-label="Eğitim Düzeyi">
                {EGITIM_SECENEKLERI.map((sec) => {
                  const aktif = taslakFiltre.egitim === sec;
                  return (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => taslakGuncelle("egitim", sec)}
                      aria-pressed={aktif}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        aktif
                          ? "border-[#1D5C4B] bg-[#1D5C4B] text-[#FAF6EE] shadow-xs dark:border-[#2E856C] dark:bg-[#236E59]"
                          : "border-[#E3DACB] bg-[#F8F4EC] text-[#454E48] hover:border-[#C5B9A5] hover:bg-[#EFE8DB] dark:border-[#2A332E] dark:bg-[#141917] dark:text-[#B9C3BD] dark:hover:bg-[#1F2622]"
                      }`}
                    >
                      {sec}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Puan Türü — Tıklanabilir Çipler */}
            <div>
              <span className="text-xs font-bold text-[#3A433E] dark:text-[#D5CFC3]">
                Puan Türü
              </span>
              <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Puan Türü">
                {PUAN_SECENEKLERI.map((sec) => {
                  const aktif = taslakFiltre.puanTuru === sec;
                  return (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => taslakGuncelle("puanTuru", sec)}
                      aria-pressed={aktif}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                        aktif
                          ? "border-[#1D5C4B] bg-[#1D5C4B] text-[#FAF6EE] shadow-xs dark:border-[#2E856C] dark:bg-[#236E59]"
                          : "border-[#E3DACB] bg-[#F8F4EC] text-[#454E48] hover:border-[#C5B9A5] hover:bg-[#EFE8DB] dark:border-[#2A332E] dark:bg-[#141917] dark:text-[#B9C3BD] dark:hover:bg-[#1F2622]"
                      }`}
                    >
                      {sec}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. KPSS Puanı — Sayısal Kutu + Slider */}
            <div className="rounded-xl border border-[#E7DFD2] bg-[#F8F4EC] p-3.5 dark:border-[#27302B] dark:bg-[#141917]">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="kpss-puan-input"
                  className="text-xs font-bold text-[#3A433E] dark:text-[#D5CFC3]"
                >
                  KPSS Puanım
                </label>
                <span className="rounded-md bg-[#E7F2EC] px-2 py-0.5 text-xs font-bold text-[#1D5C4B] tabular-nums dark:bg-[#1D5C4B]/30 dark:text-[#7AD1B5]">
                  {taslakPuanNum !== null ? taslakPuanNum.toLocaleString("tr-TR") : "Girilmedi"}
                </span>
              </div>

              <input
                id="kpss-puan-input"
                name="adayPuani"
                type="number"
                inputMode="decimal"
                min={0}
                max={100}
                step="0.01"
                placeholder="ör. 82,5"
                value={taslakFiltre.adayPuani}
                onChange={(e) => taslakGuncelle("adayPuani", e.target.value)}
                className="mt-2 w-full rounded-xl border border-[#DDD3C3] bg-[#FFFDF9] px-3 py-2 text-sm font-semibold text-[#1E2421] placeholder:font-normal placeholder:text-[#9B9385] focus:border-[#1D5C4B] focus:outline-none focus:ring-2 focus:ring-[#1D5C4B]/20 dark:border-[#2E3833] dark:bg-[#1B221F] dark:text-[#F2EDE4] dark:placeholder:text-[#6C7771]"
              />

              <input
                type="range"
                aria-label="KPSS puanı kaydırıcı"
                min={50}
                max={100}
                step={0.5}
                value={taslakPuanNum !== null ? Math.min(100, Math.max(50, taslakPuanNum)) : 75}
                onChange={(e) => taslakGuncelle("adayPuani", e.target.value)}
                className="puan-slider mt-2.5 w-full"
              />
              <div className="flex justify-between text-[10px] font-medium text-[#847D70] tabular-nums dark:text-[#7E8A84]">
                <span>50</span>
                <span>70</span>
                <span>85</span>
                <span>100</span>
              </div>
            </div>

            {/* 4. Şehir — İkonlu Kutu */}
            <label className="block">
              <span className="text-xs font-bold text-[#3A433E] dark:text-[#D5CFC3]">Şehir</span>
              <div className="relative mt-1.5">
                <svg
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C8476] dark:text-[#7A8780]"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="m9.69 18.933.003.001C9.89 19.02 10 19 10 19s.11.02.308-.066l.002-.001.006-.003.018-.008a5.741 5.741 0 0 0 .281-.14c.186-.096.446-.24.757-.433.62-.384 1.445-.966 2.274-1.765C15.302 14.988 17 12.493 17 9A7 7 0 1 0 3 9c0 3.492 1.698 5.988 3.355 7.584a13.731 13.731 0 0 0 2.273 1.765 11.842 11.842 0 0 0 .976.544l.062.029.018.008.006.003ZM10 11.25a2.25 2.25 0 1 0 0-4.5 2.25 2.25 0 0 0 0 4.5Z"
                    clipRule="evenodd"
                  />
                </svg>
                <input
                  name="sehir"
                  type="text"
                  list="sehir-listesi"
                  placeholder="ör. Ankara, İstanbul"
                  value={taslakFiltre.sehir}
                  onChange={(e) => taslakGuncelle("sehir", e.target.value)}
                  className="w-full rounded-xl border border-[#DDD3C3] bg-[#FAF7F1] py-2 pr-3 pl-9 text-sm text-[#1E2421] placeholder:text-[#9B9385] focus:border-[#1D5C4B] focus:bg-[#FFFDF9] focus:outline-none focus:ring-2 focus:ring-[#1D5C4B]/20 dark:border-[#2E3833] dark:bg-[#141917] dark:text-[#F2EDE4] dark:placeholder:text-[#6C7771]"
                />
                <datalist id="sehir-listesi">
                  {sehirler.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </div>
            </label>

            {/* 5. Anahtar Kelime — İkonlu Kutu */}
            <label className="block">
              <span className="text-xs font-bold text-[#3A433E] dark:text-[#D5CFC3]">
                Bölüm / Kadro / Nitelik Kodu
              </span>
              <div className="relative mt-1.5">
                <svg
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C8476] dark:text-[#7A8780]"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="M9 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM2 9a7 7 0 1 1 12.452 4.391l3.328 3.329a.75.75 0 1 1-1.06 1.06l-3.329-3.328A7 7 0 0 1 2 9Z"
                    clipRule="evenodd"
                  />
                </svg>
                <input
                  name="arama"
                  type="search"
                  placeholder="ör. Bilişim, Mühendis, 4429"
                  value={taslakFiltre.arama}
                  onChange={(e) => taslakGuncelle("arama", e.target.value)}
                  className="w-full rounded-xl border border-[#DDD3C3] bg-[#FAF7F1] py-2 pr-3 pl-9 text-sm text-[#1E2421] placeholder:text-[#9B9385] focus:border-[#1D5C4B] focus:bg-[#FFFDF9] focus:outline-none focus:ring-2 focus:ring-[#1D5C4B]/20 dark:border-[#2E3833] dark:bg-[#141917] dark:text-[#F2EDE4] dark:placeholder:text-[#6C7771]"
                />
              </div>
            </label>

            {/* Ek Seçenekler */}
            <div className="space-y-2 border-t border-[#ECE4D8] pt-3 dark:border-[#252E2A]">
              <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-[#464F4A] dark:text-[#B8C2BC]">
                <input
                  name="suresiDolanlariGizle"
                  type="checkbox"
                  checked={taslakFiltre.suresiDolanlariGizle}
                  onChange={(e) => taslakGuncelle("suresiDolanlariGizle", e.target.checked)}
                  className="h-4 w-4 rounded border-[#CBBFA9] accent-[#1D5C4B]"
                />
                Süresi dolmuş ilanları gizle
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-medium text-[#464F4A] dark:text-[#B8C2BC]">
                <span className="flex items-center gap-2.5">
                  <input
                    name="sadeceKaydedilenler"
                    type="checkbox"
                    checked={taslakFiltre.sadeceKaydedilenler}
                    onChange={(e) => taslakGuncelle("sadeceKaydedilenler", e.target.checked)}
                    className="h-4 w-4 rounded border-[#CBBFA9] accent-[#C86432]"
                  />
                  Sadece kaydettiklerim
                </span>
                <span className="rounded-full bg-[#FBECE2] px-2 py-0.5 text-[11px] font-bold text-[#B85725] tabular-nums dark:bg-[#C86432]/20 dark:text-[#F2A46D]">
                  {favoriler.size}
                </span>
              </label>
            </div>

            {/* Sol Alt Kırmızı Sıfırla + Sağ Alt Çam Yeşili Uygula */}
            <div className="flex items-center justify-between gap-2.5 pt-1">
              <button
                type="button"
                onClick={filtreleriSifirla}
                disabled={!aktifFiltreVar}
                className="rounded-xl border border-[#C2413B] bg-[#C2413B] px-3.5 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:border-[#A63530] hover:bg-[#A63530] disabled:opacity-45"
              >
                Filtreleri Sıfırla
              </button>

              <button
                type="submit"
                data-testid="filtre-uygula-btn"
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold text-[#FAF6EE] shadow-xs transition ${
                  uygulanmamisDegisiklikVar
                    ? "bg-[#1D5C4B] ring-2 ring-[#E08A52] hover:bg-[#164A3C] dark:bg-[#24735D] dark:hover:bg-[#2C8A70]"
                    : "bg-[#1D5C4B] hover:bg-[#164A3C] dark:bg-[#24735D] dark:hover:bg-[#2C8A70]"
                }`}
              >
                {uygulanmamisDegisiklikVar && (
                  <span className="h-2 w-2 rounded-full bg-[#F5B07C]" aria-hidden="true" />
                )}
                Filtreleri Uygula
              </button>
            </div>

            <p className="border-t border-[#ECE4D8] pt-3 text-[11px] text-[#8A8275] dark:border-[#252E2A] dark:text-[#78857E]">
              Kaynak: {kaynak === "supabase" ? "Supabase" : "Yerel JSON"} · {ilanlar.length} kayıt
            </p>
          </form>
        </aside>

        {/* Sağ Bölüm: Sonuç Çubuğu + Sade 3 Katmanlı Kartlar */}
        <section aria-live="polite" className="min-w-0">
          {hata && (
            <div className="mb-4 rounded-xl border border-[#EED3AC] bg-[#FDF1DF] px-4 py-3 text-sm text-[#8F4A18] dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
              {hata}
            </div>
          )}

          {/* Üst Sonuç Barı */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5DDD0] bg-[#FFFDF9] px-4 py-3 shadow-xs dark:border-[#262E2A] dark:bg-[#191F1C]">
            <div className="flex items-baseline gap-2">
              <h2 className="text-sm font-bold text-[#1E2421] dark:text-[#F2EDE4] sm:text-base">
                <span data-testid="sonuc-sayisi" className="tabular-nums">
                  {sonuclar.length}
                </span>{" "}
                ilan listeleniyor
              </h2>
              <span className="hidden text-xs text-[#9C9486] sm:inline">•</span>
              <span className="hidden text-xs text-[#6C665B] dark:text-[#929E97] sm:inline">
                Son başvuru tarihine göre
              </span>
            </div>

            <div className="inline-flex rounded-xl bg-[#F2EBE0] p-1 dark:bg-[#131715]">
              <button
                type="button"
                onClick={() => anlikGuncelle("sadeceKaydedilenler", false)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  !filtre.sadeceKaydedilenler
                    ? "bg-[#FFFDF9] text-[#1E2421] shadow-xs dark:bg-[#222A26] dark:text-[#F2EDE4]"
                    : "text-[#635D52] hover:text-[#1E2421] dark:text-[#96A29B] dark:hover:text-[#F2EDE4]"
                }`}
              >
                Tümü
              </button>
              <button
                type="button"
                onClick={() => anlikGuncelle("sadeceKaydedilenler", true)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  filtre.sadeceKaydedilenler
                    ? "bg-[#FFFDF9] text-[#B85725] shadow-xs dark:bg-[#222A26] dark:text-[#F2A46D]"
                    : "text-[#635D52] hover:text-[#1E2421] dark:text-[#96A29B] dark:hover:text-[#F2EDE4]"
                }`}
              >
                Kaydettiklerim
                <span className="rounded-full bg-[#FBECE2] px-1.5 py-0.5 text-[11px] font-bold text-[#B85725] tabular-nums dark:bg-[#C86432]/25 dark:text-[#F2A46D]">
                  {favoriler.size}
                </span>
              </button>
            </div>
          </div>

          {/* Uyumluluk Sekmeleri (Profil aktifse) */}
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
                    aktifCls: "border-[#1D5C4B] bg-[#1D5C4B] text-[#FAF6EE]",
                    pasifCls:
                      "border-[#E2D9C9] bg-[#FFFDF9] text-[#454E48] hover:bg-[#F3ECE0] dark:border-[#27302C] dark:bg-[#191F1C] dark:text-[#C4CDC8]",
                  },
                  {
                    key: "uygun",
                    label: "✓ Tam Uygun",
                    count: uyumSayilari.uygun,
                    aktifCls: "border-[#186A4D] bg-[#186A4D] text-white",
                    pasifCls:
                      "border-[#C8E2D4] bg-[#E8F4ED] text-[#17523E] hover:bg-[#D9ECE1] dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300",
                  },
                  {
                    key: "kontrol",
                    label: "! Kontrol Et",
                    count: uyumSayilari.kontrol,
                    aktifCls: "border-[#C76A2B] bg-[#C76A2B] text-white",
                    pasifCls:
                      "border-[#EED6B5] bg-[#FDF2E2] text-[#9A531E] hover:bg-[#F8E6CB] dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300",
                  },
                  {
                    key: "uymadi",
                    label: "✕ Uymayanlar",
                    count: uyumSayilari.uymadi,
                    aktifCls: "border-[#B83B35] bg-[#B83B35] text-white",
                    pasifCls:
                      "border-[#F0C8C3] bg-[#FCECE9] text-[#A2352C] hover:bg-[#F7DCD7] dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300",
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
                        aktif ? "bg-white/20 text-white" : "bg-white/80 text-current dark:bg-black/25"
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
            <div className="rounded-2xl border border-dashed border-[#D5C9B6] bg-[#FFFDF9] p-10 text-center dark:border-[#2D3732] dark:bg-[#191F1C]">
              <p className="text-sm font-semibold text-[#2E3631] dark:text-[#E5DFD5]">
                {filtre.sadeceKaydedilenler
                  ? "Henüz kaydettiğiniz veya mevcut filtrelere uyan favori ilanınız yok."
                  : "Seçili kriterlere uygun KPSS ilanı bulunamadı."}
              </p>
              <p className="mt-1 text-xs text-[#6C665B] dark:text-[#96A29B]">
                Filtreleri sıfırlayarak tüm aktif ilanlara dönebilirsiniz.
              </p>
              <button
                type="button"
                onClick={filtreleriSifirla}
                className="mt-4 rounded-xl bg-[#1D5C4B] px-4 py-2 text-xs font-semibold text-[#FAF6EE] hover:bg-[#164A3C]"
              >
                Filtreleri Sıfırla
              </button>
            </div>
          ) : (
            <ul className="flex min-w-0 flex-col gap-3.5">
              {sonuclar.map(({ ilan, eslestirme, gecmisPuan }) => {
                const anahtar = ilanAnahtari(ilan);
                const portalUrl = resmiPortalUrl(ilan);
                const kalan = kalanGun(ilan.son_basvuru_tarihi, initialBugun);
                const kodlar = puanKodlari(ilan);
                const isFavori = favoriler.has(anahtar) || favoriler.has(ilan.kaynak_url);

                return (
                  <li
                    key={anahtar}
                    data-testid="ilan-karti"
                    className={`flex min-w-0 flex-col gap-4 rounded-2xl border border-[#E5DDD0] bg-[#FFFDF9] p-5 shadow-xs transition hover:border-[#C5B9A5] hover:shadow-md dark:border-[#262E2A] dark:bg-[#191F1C] dark:hover:border-[#394740] ${DURUM_KART_KENAR[eslestirme.durum]}`}
                  >
                    <div className="min-w-0">
                      {/* Satır 1: Kurum + Durum Rozeti + Favori */}
                      <div className="flex items-start justify-between gap-3">
                        <p className="min-w-0 truncate text-xs font-bold uppercase tracking-wider text-[#1D5C4B] dark:text-[#66C3A6]">
                          {ilan.kurum_adi}
                        </p>

                        <div className="flex shrink-0 items-center gap-2">
                          {eslestirme.durum !== "notr" && (
                            <span
                              data-testid={`uyum-rozet-${eslestirme.durum}`}
                              className={`rounded-full px-3 py-1 text-xs font-bold ring-1 ${DURUM_ROZET[eslestirme.durum]}`}
                            >
                              {eslestirme.durum === "uygun"
                                ? "✓ Uygun"
                                : eslestirme.durum === "kontrol"
                                  ? "! Kontrol Et"
                                  : "✕ Uymadı"}
                            </span>
                          )}

                          <button
                            type="button"
                            onClick={() => toggleFavori(anahtar)}
                            aria-label={isFavori ? "Favorilerden çıkar" : "Favoriye ekle"}
                            aria-pressed={isFavori}
                            title={isFavori ? "Kaydedilenlerden çıkar" : "Favoriye ekle"}
                            className={`rounded-lg p-1.5 transition ${
                              isFavori
                                ? "bg-[#FBECE2] text-[#C86432] dark:bg-[#C86432]/20 dark:text-[#F2A46D]"
                                : "text-[#A79E8F] hover:bg-[#F3ECE0] hover:text-[#C86432] dark:text-[#6F7B75] dark:hover:bg-[#232B27]"
                            }`}
                          >
                            <svg
                              className={`h-5 w-5 ${isFavori ? "fill-current" : "fill-none"}`}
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
                      </div>

                      {/* Satır 2: İlan Başlığı + Bilgi Çipleri */}
                      <h3 className="mt-1.5 text-lg font-bold leading-snug text-[#1E2421] dark:text-[#F2EDE4]">
                        {ilan.kadro_unvani ?? ilan.baslik}
                      </h3>

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        {ilan.egitim_duzeyi && (
                          <span className="rounded-lg bg-[#F1EAE0] px-3 py-1 text-xs font-semibold text-[#3C4640] dark:bg-[#232B27] dark:text-[#D5CFC3]">
                            {ilan.egitim_duzeyi}
                          </span>
                        )}

                        {kodlar.length > 0 && (
                          <span className="rounded-lg bg-[#E7F2EC] px-3 py-1 text-xs font-semibold text-[#1D5C4B] dark:bg-[#1D5C4B]/25 dark:text-[#7AD1B5]">
                            {kodlar.slice(0, 3).join(", ")}
                            {kodlar.length > 3 ? ` +${kodlar.length - 3}` : ""}
                          </span>
                        )}

                        <span className="rounded-lg bg-[#F6EFE4] px-3 py-1 text-xs font-medium text-[#5A544A] dark:bg-[#202824] dark:text-[#A9B5AF]">
                          {ilan.taban_puan !== null
                            ? `Taban: ${ilan.taban_puan.toLocaleString("tr-TR")}`
                            : gecmisPuan
                              ? `Geçmiş 4/B: ${gecmisPuan.sozlesmeliMin.toLocaleString("tr-TR")}`
                              : "Taban Şartı Yok"}
                        </span>
                      </div>

                      {eslestirme.durum !== "notr" && (
                        <p
                          className={`mt-2.5 text-sm font-medium ${
                            eslestirme.durum === "uygun"
                              ? "text-[#1D5C4B] dark:text-[#66C3A6]"
                              : eslestirme.durum === "kontrol"
                                ? "text-[#A65A22] dark:text-amber-300"
                                : "text-[#B53D35] dark:text-rose-300"
                          }`}
                        >
                          {eslestirme.ozetNeden}
                        </p>
                      )}
                    </div>

                    {/* Satır 3: Alt Meta Bilgisi + Daha Büyük Net Butonlar */}
                    <div className="flex flex-col gap-3 border-t border-[#EFE8DC] pt-3.5 dark:border-[#242D28] sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#6E675C] dark:text-[#96A29B]">
                        <span className="font-medium">
                          {ilan.sehir ?? "Çeşitli İller"} · {ilan.kaynak}
                        </span>
                        <span className="tabular-nums">
                          Son: {formatTarih(ilan.son_basvuru_tarihi)}
                          {kalan !== null && (
                            <span
                              className={`ml-2 rounded-md px-2 py-0.5 text-xs font-bold ${
                                kalan < 0
                                  ? "bg-[#FCEAE8] text-[#A2352C] dark:bg-rose-500/20 dark:text-rose-300"
                                  : kalan <= 3
                                    ? "bg-[#FBECE2] text-[#B85725] dark:bg-[#C86432]/25 dark:text-[#F2A46D]"
                                    : "bg-[#F2EBE0] text-[#5C564C] dark:bg-[#232B27] dark:text-[#B5C0BA]"
                              }`}
                            >
                              {kalan < 0 ? "Doldu" : kalan === 0 ? "Son Gün!" : `${kalan} gün`}
                            </span>
                          )}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSeciliIlan(ilan)}
                          className="rounded-xl bg-[#1D5C4B] px-5 py-2.5 text-sm font-semibold text-[#FAF6EE] transition hover:bg-[#164A3C] dark:bg-[#24735D] dark:hover:bg-[#2C8A70]"
                        >
                          İncele
                        </button>
                        <a
                          href={portalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#DDD3C3] bg-[#FAF7F1] px-4 py-2.5 text-sm font-semibold text-[#3A433E] transition hover:border-[#C5B9A5] hover:bg-[#F1EAE0] dark:border-[#2E3833] dark:bg-[#202824] dark:text-[#DFD8CC] dark:hover:bg-[#28322D]"
                        >
                          {resmiPortalEtiketi(ilan)}
                          <span aria-hidden="true">↗</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => linkKopyala(ilan)}
                          title="Paylaşılabilir linki kopyala"
                          aria-label="Paylaşılabilir ilan linkini kopyala"
                          className={`shrink-0 rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
                            kopyalananId === ilan.id
                              ? "border-[#BBDCC9] bg-[#E3F2EA] text-[#17523E] dark:border-emerald-500/40 dark:bg-emerald-500/20 dark:text-emerald-300"
                              : "border-[#DDD3C3] bg-[#FAF7F1] text-[#665F54] hover:bg-[#F1EAE0] dark:border-[#2E3833] dark:bg-[#202824] dark:text-[#B2BDB7] dark:hover:bg-[#28322D]"
                          }`}
                        >
                          {kopyalananId === ilan.id ? (
                            "✓"
                          ) : (
                            <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                              <path d="M13 4.5a2.5 2.5 0 1 1 .702 1.737L6.97 9.604a2.518 2.518 0 0 1 0 .792l6.733 3.367a2.5 2.5 0 1 1-.671 1.341l-6.733-3.367a2.5 2.5 0 1 1 0-3.475l6.733-3.366A2.52 2.52 0 0 1 13 4.5Z" />
                            </svg>
                          )}
                        </button>
                        <Link
                          href={`/ilan/${encodeURIComponent(ilan.id)}`}
                          title="İlanın kendi sayfasını aç"
                          aria-label="İlanın kendi sayfasını aç"
                          className="shrink-0 rounded-xl border border-[#DDD3C3] bg-[#FAF7F1] px-3 py-2.5 text-sm font-semibold text-[#665F54] transition hover:bg-[#F1EAE0] dark:border-[#2E3833] dark:bg-[#202824] dark:text-[#B2BDB7] dark:hover:bg-[#28322D]"
                        >
                          <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                            <path
                              fillRule="evenodd"
                              d="M5.22 14.78a.75.75 0 0 0 1.06 0l7.22-7.22v5.69a.75.75 0 0 0 1.5 0v-7.5a.75.75 0 0 0-.75-.75h-7.5a.75.75 0 0 0 0 1.5h5.69l-7.22 7.22a.75.75 0 0 0 0 1.06Z"
                              clipRule="evenodd"
                            />
                          </svg>
                        </Link>
                      </div>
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
