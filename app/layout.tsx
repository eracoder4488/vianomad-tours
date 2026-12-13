import type { Metadata, Viewport } from "next";
import { EB_Garamond, Manrope } from "next/font/google";
import "./globals.css";
import { asset } from "@/lib/asset";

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
    <html
      lang="en"
      className={`${display.variable} ${sans.variable}`}
      style={{ "--vn-grain": `url("${asset("/media/fx/grain.png")}")` } as React.CSSProperties}
      suppressHydrationWarning
    >
      <head>
        {/* Hide the entry gate before first paint for visitors who already entered this session. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(sessionStorage.getItem("vn-entered"))document.documentElement.dataset.entered="1"}catch(e){}`,
          }}
        />
        <noscript>
          <style>{`.vn-gate{display:none!important}.vn-gated{opacity:1!important}`}</style>
        </noscript>
      </head>
      <body>
        <a href="#after" className="vn-focus sr-only z-50 rounded-sm bg-felt px-3 py-2 text-forest focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
          Skip the cinematic intro
        </a>
        {children}
      </body>
    </html>
  );
}
