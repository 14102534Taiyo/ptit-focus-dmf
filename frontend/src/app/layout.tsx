import type { Metadata } from "next";
import { IBM_Plex_Sans_Thai, Inter, JetBrains_Mono, Sarabun } from "next/font/google";
import "./globals.css";

export const metadata: Metadata = {
  title: "PTIT Focus Statistics - Siam Hydrocarbon Intelligence",
  description: "Sovereign Domestic Petroleum Production & Fiscal Sales Analytics Platform | Petroleum Institute of Thailand",
  icons: {
    icon: "/favicon.ico",
  },
};

// Self-hosted at build time (no request chain to Google Fonts at runtime); only the
// four families the site uses. Each one is exposed as a CSS variable for globals.css.
const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600", "700"], display: "swap", variable: "--ff-inter" });
const sarabun = Sarabun({ subsets: ["thai", "latin"], weight: ["400", "500", "600", "700"], display: "swap", variable: "--ff-sarabun" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["400", "500", "600", "700"], display: "swap", variable: "--ff-mono" });
// Used only on the Sales pages, so it is not preloaded on the first screen
const plex = IBM_Plex_Sans_Thai({ subsets: ["thai", "latin"], weight: ["400", "500", "600", "700"], display: "swap", variable: "--ff-plex", preload: false });

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" className={`scroll-smooth ${inter.variable} ${sarabun.variable} ${mono.variable} ${plex.variable}`}>
      <body className="bg-mesh-pattern selection:bg-sky-500 selection:text-white">
        {children}
      </body>
    </html>
  );
}
