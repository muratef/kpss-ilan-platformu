import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kamu Rota — KPSS İlan Eşleştirme Platformu",
  description:
    "Kariyer Kapısı, Resmî Gazete ve SBB üzerindeki güncel KPSS personel alım ilanlarını profilinize göre akıllıca eşleştirin.",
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
      <body className="min-h-screen bg-[#F6F1E7] text-[#1E2421] antialiased selection:bg-[#D8ECE4] selection:text-[#144336] dark:bg-[#131715] dark:text-[#EDE8DF] dark:selection:bg-[#1D5C4B]/45 dark:selection:text-[#D5EFE5]">
        {children}
      </body>
    </html>
  );
}
