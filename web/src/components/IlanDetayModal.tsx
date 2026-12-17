"use client";

import { useEffect, useMemo } from "react";

import { type EslestirmeSonucu } from "@/lib/eslestirme";
import { resmiPortalEtiketi, resmiPortalUrl } from "@/lib/filtre";
import { gecmisPuanBul, gecmisPuanKiyasla } from "@/lib/gecmisPuanlar";
import type { Ilan } from "@/types/ilan";

const HIGHLIGHT_RE =
  /(?<![A-Za-zÇĞİÖŞÜçğıöşü])([Kk][Pp][Ss][Ss]|P(?:94|93|3)|[Yy][Aa][Şş][A-Za-zÇĞİÖŞÜçğıöşü]*|[Bb][Aa][Şş][Vv][Uu][Rr][Uu][A-Za-zÇĞİÖŞÜçğıöşü]*|[Ss][Ee][Rr][Tt][İIİi][Ff][İIİi][Kk][Aa][A-Za-zÇĞİÖŞÜçğıöşü]*|[Bb][Ee][Ll][Gg][Ee][A-Za-zÇĞİÖŞÜçğıöşü]*)(?![A-Za-zÇĞİÖŞÜçğıöşü0-9])/g;

function formatTarih(iso: string | null): string {
  if (!iso) return "Belirtilmemiş";
  const [y, m, d] = iso.split("-");
  return `${d}.${m}.${y}`;
}

/** İlan ham metnini okunaklı paragraflara ayırır. */
function splitParagraphs(text: string | null): string[] {
  if (!text) return [];
  const normalized = text.replace(/\r\n/g, "\n").trim();
  const blocks = normalized
    .split(/\n{2,}/)
    .map((b) => b.replace(/\n+/g, " ").replace(/\s{2,}/g, " ").trim())
    .filter(Boolean);

  if (blocks.length > 1) return blocks;

  return normalized
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function HighlightedText({ text }: { text: string }) {
  const parts = text.split(HIGHLIGHT_RE);
  return (
    <>
      {parts.map((part, idx) =>
        idx % 2 === 1 ? (
          <mark
            key={idx}
            className="rounded bg-amber-100 px-1 py-0.5 font-medium text-amber-950 dark:bg-amber-400/25 dark:text-amber-200"
          >
            {part}
          </mark>
        ) : (
          <span key={idx}>{part}</span>
        )
      )}
    </>
  );
}

interface IlanDetayModalProps {
  ilan: Ilan;
  isFavori: boolean;
  eslestirme: EslestirmeSonucu;
  adayPuani: number | null;
  onToggleFavori: () => void;
  onClose: () => void;
}

const DURUM_KUTU_STIL = {
  uygun:
    "border-emerald-200 bg-emerald-50/80 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-100",
  kontrol:
    "border-amber-200 bg-amber-50/80 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100",
  uymadi:
    "border-rose-200 bg-rose-50/80 text-rose-900 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-100",
  notr: "border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200",
} as const;

export default function IlanDetayModal({
  ilan,
  isFavori,
  eslestirme,
  adayPuani,
  onToggleFavori,
  onClose,
}: IlanDetayModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  const paragraflar = useMemo(() => splitParagraphs(ilan.ham_metin), [ilan.ham_metin]);
  const gecmisPuan = useMemo(() => gecmisPuanBul(ilan), [ilan]);
  const puanKiyas = useMemo(
    () => gecmisPuanKiyasla(adayPuani, gecmisPuan),
    [adayPuani, gecmisPuan]
  );

  const ozetSatirlari: [string, string][] = [
    ["Kurum", ilan.kurum_adi],
    ["Kadro / Unvan", ilan.kadro_unvani ?? ilan.baslik],
    ["Kaynak", ilan.kaynak],
    ["Eğitim Düzeyi", ilan.egitim_duzeyi ?? "Belirtilmemiş"],
    ["Puan Türü", ilan.puan_turu ?? "Belirtilmemiş"],
    [
      "Taban Puan",
      ilan.taban_puan !== null
        ? ilan.taban_puan.toLocaleString("tr-TR")
        : "Taban Puan Şartı Yok",
    ],
    ["Şehir", ilan.sehir ?? "Çeşitli / Belirtilmemiş"],
    ["Son Başvuru Tarihi", formatTarih(ilan.son_basvuru_tarihi)],
    [
      "Nitelik Kodları",
      ilan.nitelik_kodlari.length ? ilan.nitelik_kodlari.join(", ") : "Belirtilmemiş",
    ],
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-[2px] dark:bg-slate-950/75 sm:p-6"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ilan-detay-baslik"
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#DFD7C8] bg-[#FFFDF9] shadow-2xl dark:border-[#262E2A] dark:bg-[#191F1C]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Üst Başlık ve Sağ Üst Aksiyonlar */}
        <div className="flex flex-col gap-3 border-b border-[#E5DDD0] bg-[#F5EFE4] px-5 py-4 dark:border-[#262E2A] dark:bg-[#1E2521] sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-[#1D5C4B] dark:text-[#66C3A6]">
              {ilan.kurum_adi}
            </p>
            <h3
              id="ilan-detay-baslik"
              className="mt-1 text-lg font-bold leading-snug text-[#1E2421] dark:text-[#F2EDE4]"
            >
              {ilan.kadro_unvani ?? ilan.baslik}
            </h3>
            {ilan.kadro_unvani && ilan.kadro_unvani !== ilan.baslik && (
              <p className="mt-0.5 text-xs text-[#6C665B] dark:text-[#96A29B]">{ilan.baslik}</p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onToggleFavori}
              aria-label={isFavori ? "Favorilerden çıkar" : "Favoriye ekle"}
              aria-pressed={isFavori}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                isFavori
                  ? "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300 dark:hover:bg-amber-500/25"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              }`}
            >
              <svg
                className={`h-4 w-4 ${isFavori ? "fill-amber-400 text-amber-500" : "fill-none text-slate-400"}`}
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
              {isFavori ? "Kaydedildi" : "Kaydet"}
            </button>

            <a
              href={resmiPortalUrl(ilan)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D5C4B] px-3.5 py-2 text-xs font-semibold text-[#FAF6EE] shadow-xs transition hover:bg-[#164A3C] dark:bg-[#24735D] dark:hover:bg-[#2C8A70]"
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
              onClick={onClose}
              aria-label="Kapat"
              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-100"
            >
              <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
              </svg>
            </button>
          </div>
        </div>

        {/* İçerik Alanı */}
        <div className="custom-scrollbar space-y-5 overflow-y-auto p-5 sm:p-6">
          {/* Profil Uyumluluk Analizi (Profil girildiyse) */}
          {eslestirme.durum !== "notr" && (
            <section
              className={`rounded-xl border p-4 ${DURUM_KUTU_STIL[eslestirme.durum]}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-bold uppercase tracking-wider">
                  Profil Uyumluluk Analizi
                </h4>
                <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-xs font-bold shadow-xs dark:bg-slate-900/70">
                  {eslestirme.durum === "uygun"
                    ? "✓ Uygun"
                    : eslestirme.durum === "kontrol"
                      ? "! Kontrol Et"
                      : "✕ Uymadı"}
                </span>
              </div>
              {eslestirme.nedenler.length > 0 && (
                <ul className="mt-2 space-y-1 text-xs leading-relaxed">
                  {eslestirme.nedenler.map((neden) => (
                    <li key={neden} className="flex items-start gap-1.5">
                      <span className="mt-0.5">•</span>
                      <span>{neden}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {/* Geçmiş Dönem ÖSYM / 4B Taban Puan Arşivi */}
          {gecmisPuan && (
            <section className="rounded-xl border border-[#CFE0D7] bg-[#EFF6F2] p-4 dark:border-[#284238] dark:bg-[#1B2B25]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#1D5C4B] dark:text-[#66C3A6]">
                    Geçmiş Dönem KPSS Taban Puan Referansı
                  </h4>
                  <p className="mt-0.5 text-xs font-semibold text-[#1E2421] dark:text-[#F2EDE4]">
                    {gecmisPuan.baslik}{" "}
                    <span className="font-normal text-[#6C665B] dark:text-[#96A29B]">
                      ({gecmisPuan.donem})
                    </span>
                  </p>
                </div>
                {puanKiyas && (
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ${
                      puanKiyas.durum === "guclu"
                        ? "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300 dark:ring-emerald-400/30"
                        : puanKiyas.durum === "sinirda"
                          ? "bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/20 dark:text-amber-300 dark:ring-amber-400/30"
                          : "bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/20 dark:text-rose-300 dark:ring-rose-400/30"
                    }`}
                  >
                    {puanKiyas.etiket}
                  </span>
                )}
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div className="rounded-lg border border-indigo-100 bg-white/90 px-3 py-2 dark:border-slate-800 dark:bg-slate-900/80">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Merkezi ÖSYM Aralığı
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900 tabular-nums dark:text-slate-100">
                    {gecmisPuan.osymMin !== null && gecmisPuan.osymMax !== null
                      ? `${gecmisPuan.osymMin.toLocaleString("tr-TR")} – ${gecmisPuan.osymMax.toLocaleString("tr-TR")}`
                      : "Kurum Sınavı"}
                  </p>
                </div>
                <div className="rounded-lg border border-indigo-100 bg-white/90 px-3 py-2 dark:border-slate-800 dark:bg-slate-900/80">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Sözleşmeli 4/B Tabanı
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-indigo-700 tabular-nums dark:text-indigo-300">
                    {gecmisPuan.sozlesmeliMin.toLocaleString("tr-TR")}
                  </p>
                </div>
                <div className="rounded-lg border border-indigo-100 bg-white/90 px-3 py-2 dark:border-slate-800 dark:bg-slate-900/80">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Mülakat Çağrı Barajı
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900 tabular-nums dark:text-slate-100">
                    {gecmisPuan.mulakatMin !== null
                      ? gecmisPuan.mulakatMin.toLocaleString("tr-TR")
                      : "Mülakatsız / Belirtilmemiş"}
                  </p>
                </div>
              </div>

              <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {gecmisPuan.not}
              </p>

              {/* Görsel 50-100 Puan Karşılaştırma Çubuğu */}
              <div className="mt-3">
                <div className="relative h-3 w-full rounded-full bg-[#DFECE5] dark:bg-[#14201B]">
                  <div
                    className="absolute top-0 h-full rounded-full bg-[#4C8C79]/80"
                    style={{
                      left: `${((Math.min(100, Math.max(50, gecmisPuan.sozlesmeliMin)) - 50) / 50) * 100}%`,
                      width: `${Math.max(
                        6,
                        ((Math.min(100, Math.max(50, gecmisPuan.osymMax ?? gecmisPuan.sozlesmeliMin + 10)) -
                          Math.min(100, Math.max(50, gecmisPuan.sozlesmeliMin))) /
                          50) *
                          100
                      )}%`,
                    }}
                  />
                  {adayPuani !== null && (
                    <div
                      className="absolute -top-0.5 h-4 w-1.5 -translate-x-1/2 rounded-full bg-[#C86432] ring-2 ring-white dark:ring-[#1B2B25]"
                      style={{
                        left: `${((Math.min(100, Math.max(50, adayPuani)) - 50) / 50) * 100}%`,
                      }}
                      title={`Senin KPSS puanın: ${adayPuani}`}
                    />
                  )}
                </div>
                <div className="mt-1 flex justify-between text-[10px] font-medium text-[#6C665B] tabular-nums dark:text-[#8E9A94]">
                  <span>50</span>
                  <span>
                    {adayPuani !== null
                      ? `Senin puanın: ${adayPuani.toLocaleString("tr-TR")} (turuncu çizgi)`
                      : "Geçmiş atama bandı (50–100)"}
                  </span>
                  <span>100</span>
                </div>
              </div>
            </section>
          )}

          <section>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Ayrıştırılan İlan Özeti
            </h4>
            <dl className="mt-3 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-950/60 sm:grid-cols-2">
              {ozetSatirlari.map(([etiket, deger]) => (
                <div
                  key={etiket}
                  className="border-b border-slate-200/70 pb-2.5 last:border-b-0 dark:border-slate-800 sm:pb-2"
                >
                  <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {etiket}
                  </dt>
                  <dd className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {deger}
                  </dd>
                </div>
              ))}
              {ilan.mezuniyet_bolumleri.length > 0 && (
                <div className="sm:col-span-2">
                  <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Mezuniyet Bölümleri
                  </dt>
                  <dd className="mt-1 flex flex-wrap gap-1.5">
                    {ilan.mezuniyet_bolumleri.map((bolum) => (
                      <span
                        key={bolum}
                        className="rounded-md bg-white px-2 py-0.5 text-xs font-medium text-slate-700 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700"
                      >
                        {bolum}
                      </span>
                    ))}
                  </dd>
                </div>
              )}
            </dl>
          </section>

          <section className="mt-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                İlan Kısa Özeti (Bilgilendirme)
              </h4>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E7F2EC] px-2.5 py-0.5 text-[11px] font-semibold text-[#1D5C4B] dark:bg-[#1D5C4B]/25 dark:text-[#7AD1B5]">
                Hukuki Güvenli Mod · KVKK Maskeli
              </span>
            </div>

            <div className="custom-scrollbar mt-3 max-h-[36vh] space-y-3 overflow-y-auto rounded-xl border border-[#E5DDD0] bg-[#FAF7F1] p-4 dark:border-[#262E2A] dark:bg-[#141917] sm:p-5">
              {paragraflar.length > 0 ? (
                paragraflar.map((paragraf, index) => (
                  <p key={index} className="text-sm leading-7 text-[#3A433E] dark:text-[#D5CFC3]">
                    <HighlightedText text={paragraf} />
                  </p>
                ))
              ) : (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Kısa özet bulunamadı; resmî ilan belgesini aşağıdaki bağlantıdan inceleyebilirsiniz.
                </p>
              )}

              <div className="rounded-xl border border-[#CFE0D7] bg-[#EFF6F2] p-3 text-xs text-[#2B4A3E] dark:border-[#284238] dark:bg-[#1B2B25] dark:text-[#B9DDD0]">
                Telif ve KVKK güvenliği gereği yalnızca kısa özet sunulur. Tüm başvuru şartları,
                özel nitelikler ve resmî belge için{" "}
                <a
                  href={resmiPortalUrl(ilan)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold underline"
                >
                  {resmiPortalEtiketi(ilan)} ↗
                </a>{" "}
                sayfasını açınız.
              </div>
            </div>
          </section>
        </div>

        {/* Alt Kapanış Çubuğu */}
        <div className="flex items-center justify-between border-t border-[#E5DDD0] bg-[#F5EFE4] px-5 py-3 dark:border-[#262E2A] dark:bg-[#1E2521]">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Resmî başvuru koşulları için kaynak PDF belgesini esas alınız.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Kapat
          </button>
        </div>
      </div>
    </div>
  );
}
