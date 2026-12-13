import type { Metadata, Viewport } from "next";
import { EB_Garamond, Manrope } from "next/font/google";
import "./globals.css";

const display = EB_Garamond({ subsets: ["latin"], variable: "--font-eb-garamond", display: "swap" });
const sans = Manrope({ subsets: ["latin"], variable: "--font-manrope", display: "swap" });

export const metadata: Metadata = {
  title: "viaNomad.Tours — Beyond the known.",
  description: "An interactive photographic journey into the mountains of Kyrgyzstan. Prototype V0.4 — Chapter I.",
  robots: { index: false, follow: false }, // prototype: not for indexing until approved
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#162820",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable}`}>
      <body>
        <a href="#after" className="vn-focus sr-only z-50 rounded-sm bg-felt px-3 py-2 text-forest focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
          Skip the cinematic intro
        </a>
        {children}
      </body>
    </html>
  );
}
