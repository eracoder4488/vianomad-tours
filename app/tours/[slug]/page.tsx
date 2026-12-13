import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TOURS, seasonOf } from "@/lib/tours";
import { ExampleNotice, SiteHeader, TourCard, WhatsAppButton } from "@/components/tours";
import { Calculator } from "./Calculator";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const t = TOURS.find((x) => x.slug === slug);
  return { title: `${t?.title ?? "Tour"} (example) — viaNomad.Tours`, robots: { index: false, follow: false } };
}

export function generateStaticParams() {
  return TOURS.map((t) => ({ slug: t.slug }));
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const t = TOURS.find((x) => x.slug === slug);
  if (!t) notFound();
  const others = TOURS.filter((x) => x.slug !== t.slug && x.loves.some((l) => t.loves.includes(l))).slice(0, 3);

  return (
    <main className="min-h-screen bg-[#0e1c16] pb-24 text-felt md:pb-0">
      <ExampleNotice />
      <SiteHeader />

      <section className="relative isolate flex min-h-[56svh] items-end overflow-hidden">
        <img src={t.img} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0e1c16] via-[#0e1c16]/30 to-transparent" />
        <div className="mx-auto w-full max-w-6xl px-5 pb-8 md:px-10">
          <Link href="/tours" className="vn-focus vn-ghost text-sm">← All tours</Link>
          <h1 className="mt-3 font-display text-[clamp(2.75rem,9vw,5.5rem)] leading-[0.98]">{t.title}</h1>
          <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-felt/85">
            <span>{t.days} days</span>
            <span>{seasonOf(t)}</span>
            <span>{t.level}</span>
            <span>max {t.maxAltitude.toLocaleString()} m</span>
            <span>{t.types.join(" or ")}</span>
          </p>
        </div>
      </section>

      {/* Route strip */}
      <section className="border-y border-felt/10 bg-[#13241c]">
        <ol className="mx-auto flex max-w-6xl snap-x items-stretch gap-0 overflow-x-auto px-5 py-5 md:px-10">
          {t.route.map((s, i) => (
            <li key={i} className="flex shrink-0 snap-start items-center">
              <div className="w-32 md:w-40">
                <img src={s.img} alt="" className="aspect-[4/3] w-full rounded-sm object-cover" />
                <p className="mt-2 font-display text-lg leading-tight">{s.place}</p>
                <p className="text-xs text-felt/60">{s.nights ? `${s.nights} night${s.nights > 1 ? "s" : ""}` : "visit"}</p>
              </div>
              {i < t.route.length - 1 && <span aria-hidden className="mx-3 h-px w-8 bg-gold-light/60 md:w-12" />}
            </li>
          ))}
        </ol>
      </section>

      <div className="mx-auto grid max-w-6xl gap-12 px-5 py-12 md:grid-cols-[1fr_24rem] md:px-10">
        <div className="space-y-12">
          <section>
            <h2 className="font-display text-3xl">Day by day</h2>
            <ol className="mt-4 divide-y divide-felt/10 border-y border-felt/10">
              {t.dayPlan.map((d, i) => (
                <li key={i}>
                  <details open={i === 0}>
                    <summary className="vn-focus flex min-h-14 cursor-pointer list-none items-center gap-4">
                      <span className="vn-eyebrow w-14 shrink-0 text-gold-light">Day {i + 1}</span>
                      <span className="flex-1">{d.title}</span>
                      <span className="text-xs text-felt/55">{d.sleep}</span>
                    </summary>
                    <p className="pb-5 pl-[4.5rem] text-sm text-felt/60">Details, distances and meals: to be supplied.</p>
                  </details>
                </li>
              ))}
            </ol>
          </section>

          {t.permit && (
            <section className="rounded-md border border-gold-light/40 bg-gold/5 p-5">
              <p className="vn-eyebrow text-gold-light">Border-zone permit</p>
              <p className="mt-2 leading-relaxed">
                This route enters a border zone (Kel-Suu), so a permit is needed. We guide you through it — apply well before you travel.
              </p>
              <p className="mt-2 text-xs text-felt/60">Cost and processing time: to be confirmed from an official source.</p>
            </section>
          )}

          <section className="grid gap-6 sm:grid-cols-2">
            {["Included", "Not included"].map((h) => (
              <div key={h}>
                <h3 className="vn-eyebrow text-felt/70">{h}</h3>
                <p className="mt-3 rounded-sm border border-dashed border-gold-light/50 p-4 text-sm text-gold-light/85">List · to be supplied</p>
              </div>
            ))}
          </section>
        </div>

        <aside className="md:sticky md:top-20 md:self-start">
          <Calculator t={t} />
        </aside>
      </div>

      {others.length > 0 && (
        <section className="border-t border-felt/10">
          <div className="mx-auto max-w-6xl px-5 py-12 md:px-10">
            <h2 className="font-display text-3xl">You may also like</h2>
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {others.map((o) => (
                <TourCard key={o.slug} t={o} compact />
              ))}
            </div>
          </div>
        </section>
      )}

      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-2 border-t border-felt/10 bg-forest/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur md:hidden">
        <a href="#plan" className="vn-focus vn-btn vn-btn--primary flex-1 justify-center">
          See price & dates
        </a>
        <WhatsAppButton label="Chat" />
      </div>
    </main>
  );
}
