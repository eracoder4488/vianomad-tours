import type { Metadata } from "next";
import Link from "next/link";
import type { Love } from "@/lib/tours";
import { ExampleNotice, SiteHeader, WhatsAppButton } from "@/components/tours";
import { Finder } from "./Finder";

export const metadata: Metadata = { title: "Explore tours — viaNomad.Tours", robots: { index: false, follow: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ love?: string }> }) {
  const { love } = await searchParams;
  const initial = (["mountains", "nature", "culture"] as const).includes(love as Love) ? (love as Love) : null;
  return (
    <main className="min-h-screen bg-[#0e1c16] pb-24 text-felt md:pb-0">
      <ExampleNotice />
      <SiteHeader />
      <section className="mx-auto max-w-6xl px-5 pb-6 pt-10 md:px-10 md:pt-14">
        <p className="vn-eyebrow text-gold-light">Tours</p>
        <h1 className="mt-2 font-display text-[clamp(2.5rem,8vw,4.5rem)] leading-[1]">Find your journey</h1>
        <p className="mt-3 max-w-xl text-felt/75">Three quick choices. Group departures or private on any date in season — you always talk to a real person before anything is confirmed.</p>
      </section>
      <Finder key={initial ?? "all"} initialLove={initial} />
      <div className="fixed inset-x-0 bottom-0 z-40 flex gap-2 border-t border-felt/10 bg-forest/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur md:hidden">
        <Link href="/" className="vn-focus vn-btn vn-btn--ghost flex-1 justify-center">
          ← Journey
        </Link>
        <WhatsAppButton label="Chat" />
      </div>
    </main>
  );
}
