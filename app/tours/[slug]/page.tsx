import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader, TourCard, WhatsAppButton, stops } from "@/components/tours";
import { TOURS, seasonOf } from "@/lib/tours";
import { Calculator } from "./Calculator";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const t = TOURS.find((x) => x.slug === slug);
  return { title: `${t?.title ?? "Tour"} (example) — viaNomad.Tours`, robots: { index: false, follow: false } };
}

export const dynamicParams = false;

export function generateStaticParams() {
  return TOURS.map((t) => ({ slug: t.slug }));
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const t = TOURS.find((x) => x.slug === slug);
  if (!t) notFound();
  const route = stops(t);
  const others = TOURS.filter((x) => x.slug !== t.slug && x.loves.some((l) => t.loves.includes(l))).slice(0, 3);
  const places = route.map((s) => s.place).filter((p, i, a) => a.indexOf(p) === i);

  return (
    <main className="tv min-h-screen">
      <SiteHeader />

      {/* Hero: words left, yurt-door arch right */}
      <section className="mx-auto grid max-w-6xl items-end gap-4 px-4 pt-4 sm:px-6 md:grid-cols-[1.1fr_1fr] md:gap-14 md:pt-12">
        <div className="order-2 md:order-1 md:pb-10">
          <Link href="/tours" className="tv-focus inline-flex min-h-11 items-center text-sm underline decoration-gold-light underline-offset-4">
            All tours
          </Link>
          <h1 className="mt-2 font-display text-[clamp(2.6rem,9vw,5.75rem)] leading-[0.92] tracking-tight">{t.title}</h1>
          <p className="mt-3 max-w-[32rem] text-[0.98rem] md:mt-5 md:text-[1.0625rem] leading-relaxed text-felt/75">
            {t.days} days from Bishkek to {places.slice(1).join(", ").replace(/, ([^,]*)$/, " and $1")}, sleeping where the road takes you.
          </p>
          <div className="mt-4 flex flex-wrap gap-1.5 md:mt-6 md:gap-2">
            <span className="tv-patch">{t.days} days</span>
            <span className="tv-patch tv-patch--felt">{seasonOf(t)}</span>
            <span className="tv-patch tv-patch--felt">{t.level} pace</span>
            <span className="tv-patch tv-patch--lake">Up to {t.maxAltitude.toLocaleString("en-US")} m</span>
          </div>
        </div>
        <div className="tv-frame order-1 aspect-[4/3] w-full md:order-2 md:aspect-[4/5]">
          <img src={t.img} alt="" className="h-full w-full object-cover" />
        </div>
      </section>

      <div className="mx-auto grid max-w-6xl gap-10 px-4 pb-28 pt-10 sm:px-6 md:grid-cols-[1fr_23rem] md:gap-12 md:pb-24 md:pt-16">
        <div className="min-w-0 space-y-11 md:space-y-16">
          {/* The route: arches on a stitched thread */}
          <section aria-labelledby="route">
            <h2 id="route" className="font-display text-3xl md:text-4xl">The route</h2>
            <ol className="-mx-4 mt-4 flex snap-x scroll-px-4 gap-0 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:px-0 md:mt-6">
              {route.map((s, i) => (
                <li key={i} className="flex shrink-0 snap-start items-start">
                  <div className="w-24 sm:w-32">
                    <div className="tv-frame aspect-[3/4]">
                      <img src={s.img} alt="" loading="lazy" className="h-full w-full object-cover" />
                    </div>
                    <p className="mt-2 font-display text-lg leading-tight sm:text-xl">{s.place}</p>
                    <p className="text-xs text-felt/60">{s.nights ? `${s.nights} night${s.nights > 1 ? "s" : ""}` : i === route.length - 1 ? "the end" : "a visit"}</p>
                  </div>
                  {i < route.length - 1 && (
                    <div aria-hidden className="mt-16 flex w-6 items-center sm:mt-20 sm:w-12">
                      <span className="tv-thread flex-1" />
                    </div>
                  )}
                </li>
              ))}
            </ol>
          </section>

          {/* Day by day: a real sequence, so it is numbered */}
          <section aria-labelledby="days">
            <h2 id="days" className="font-display text-3xl md:text-4xl">Day by day</h2>
            <ol className="relative mt-3 md:mt-6">
              <span aria-hidden className="tv-thread-v absolute bottom-6 left-[4px] top-3" />
              {t.dayPlan.map((d, i) => (
                <li key={i} className="relative pl-9">
                  <span aria-hidden className={`tv-knot absolute left-0 top-[1.1rem] ${i === 0 || i === t.dayPlan.length - 1 ? "tv-knot--on" : ""}`} />
                  <details open={i === 0} className="group border-b border-felt/10">
                    <summary className="tv-focus flex min-h-14 cursor-pointer list-none items-center gap-4 py-2">
                      <span className="w-11 shrink-0 text-xs sm:w-12 sm:text-sm text-felt/55">Day {i + 1}</span>
                      <span className="flex-1 font-display text-lg leading-snug sm:text-xl">{d.title}</span>
                      <span className="text-xs text-felt/55 max-sm:hidden">{d.sleep}</span>
                      <span aria-hidden className="text-gold-light transition-transform group-open:rotate-45">+</span>
                    </summary>
                    <p className="pb-4 pl-[3.75rem] text-sm text-felt/60">
                      Sleep: {d.sleep}. Distances, meals and details to be supplied.
                    </p>
                  </details>
                </li>
              ))}
            </ol>
          </section>

          {t.permit && (
            <section className="rounded-[18px] bg-[#6c929d]/12 border border-[#6c929d]/30 p-6">
              <h2 className="font-display text-2xl">A permit for the border zone</h2>
              <p className="mt-2 leading-relaxed text-felt/80">
                Kel-Suu lies in a border zone, so every traveller needs a permit. We arrange it with you; apply well before you travel.
              </p>
              <p className="mt-2 text-xs text-felt/55">Cost and processing time to be confirmed from an official source.</p>
            </section>
          )}

          <section className="grid gap-6 sm:grid-cols-2">
            {["What is included", "What is not"].map((h) => (
              <div key={h}>
                <h2 className="font-display text-2xl">{h}</h2>
                <p className="mt-3 rounded-2xl border border-dashed border-gold-light p-4 text-sm text-felt/60">List to be supplied</p>
              </div>
            ))}
          </section>
        </div>

        <aside className="md:sticky md:top-20 md:self-start">
          <Calculator t={t} />
        </aside>
      </div>

      {others.length > 0 && (
        <section aria-labelledby="more" className="border-t border-dashed border-gold-light/60">
          <div className="mx-auto max-w-6xl px-4 pb-28 pt-10 sm:px-6 md:pb-20 md:pt-14">
            <h2 id="more" className="font-display text-3xl md:text-4xl">You might also love</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2 sm:gap-5 md:mt-8 lg:grid-cols-3 lg:gap-6">
              {others.map((o, i) => (
                <TourCard key={o.slug} t={o} i={i} />
              ))}
            </div>
          </div>
        </section>
      )}

      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-2 border-t border-felt/10 bg-[#0e1c16]/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur md:hidden">
        <a href="#plan" className="tv-btn tv-btn--felt tv-focus flex-1">
          See price and dates
        </a>
        <WhatsAppButton label="Chat" />
      </div>
    </main>
  );
}
