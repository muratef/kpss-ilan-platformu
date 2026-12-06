import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "KPSS İlan Eşleştirme Platformu",
  description:
    "KPSS puanı ile personel alımı yapan güncel kamu ilanlarını profilinize göre akıllıca eşleştirin.",
};

const TEMA_BASLANGIC_SCRIPT = `
(function() {
  try {
    var saved = localStorage.getItem("kpss_tema_v1");
    var isDark = saved ? saved === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.classList.toggle("dark", isDark);
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: TEMA_BASLANGIC_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased selection:bg-indigo-100 selection:text-indigo-900 dark:bg-slate-950 dark:text-slate-100 dark:selection:bg-indigo-500/30 dark:selection:text-indigo-200">
        {children}
      </body>
    </html>
  );
}
