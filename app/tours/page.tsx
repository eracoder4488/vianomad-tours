import type { Metadata } from "next";
import type { Love } from "@/lib/tours";
import { SiteHeader, WhatsAppButton } from "@/components/tours";
import { Finder } from "./Finder";


export const metadata: Metadata = { title: "Explore tours — viaNomad.Tours", robots: { index: false, follow: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ love?: string }> }) {
  const { love } = await searchParams;
  const initial = (["mountains", "nature", "culture"] as const).includes(love as Love) ? (love as Love) : null;
  return (
    <main className="tv min-h-screen">
      <SiteHeader />
      <section className="mx-auto max-w-6xl px-4 pb-5 pt-7 sm:px-6 md:pb-12 md:pt-16">
        <h1 className="font-display text-[clamp(2.6rem,10vw,6rem)] leading-[0.92] tracking-tight">Find your journey</h1>
        <p className="mt-3 max-w-[34rem] text-[0.98rem] leading-relaxed md:mt-5 md:text-[1.0625rem] text-felt/75">
          Choose what you love and when you can come. Join a small group or travel privately; a real person plans the details with you
          before anything is confirmed.
        </p>
      </section>
      <Finder key={initial ?? "all"} initialLove={initial} />
      <div className="fixed inset-x-0 bottom-0 z-40 flex justify-end bg-gradient-to-t from-[#0e1c16] via-[#0e1c16]/90 to-transparent px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-6 md:hidden">
        <WhatsAppButton label="Ask a question" />
      </div>
    </main>
  );
}
