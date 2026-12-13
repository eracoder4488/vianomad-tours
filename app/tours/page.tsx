import type { Metadata } from "next";
import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";

export const metadata: Metadata = {
  title: "Tours (concept) — viaNomad.Tours",
  robots: { index: false, follow: false },
};

export default function ToursConcept() {
  return (
    <main className="vn-safe min-h-[100svh] bg-forest text-felt">
      <header className="flex items-center justify-between">
        <BrandMark />
        <Link href="/" className="vn-focus vn-ghost inline-flex min-h-11 items-center rounded-sm px-2 text-sm">
          ← Back to the journey
        </Link>
      </header>
      <section className="mx-auto max-w-3xl py-20 md:py-32">
        <p className="vn-eyebrow text-gold-light">Concept page · Prototype V0.4</p>
        <h1 className="mt-4 font-display text-[clamp(2.5rem,8vw,4.5rem)] leading-[1.02]">Explore tours</h1>
        <p className="mt-6 max-w-prose leading-relaxed text-felt/85">
          This is a placeholder for the tour catalogue. No tours, prices, dates or availability have been published yet, and
          enquiries are not open in this prototype.
        </p>
        <p className="mt-4 max-w-prose leading-relaxed text-felt/70">
          The finished page will list real itineraries with verified duration, season, difficulty and inclusions, and lead to an
          enquiry — never an instant booking.
        </p>
        <Link href="/" className="vn-focus vn-btn vn-btn--ghost mt-10">Return to Chapter I</Link>
      </section>
    </main>
  );
}
