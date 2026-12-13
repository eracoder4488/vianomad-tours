import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { fromPrice, seasonOf, type Tour } from "@/lib/tours";

/** Until the owner supplies real tours, every tour, price and date is an example. */
export function ExampleNotice() {
  return (
    <p role="note" className="bg-gold/95 px-4 pb-1 pt-[max(0.25rem,env(safe-area-inset-top))] text-center text-[0.65rem] font-semibold tracking-[0.12em] text-forest">
      <span className="max-sm:hidden">PROTOTYPE · </span>TOURS, PRICES AND DATES ARE EXAMPLES
    </p>
  );
}

/** WhatsApp number not supplied yet: the link is a visible placeholder, never a real chat. */
export const WHATSAPP_HREF = "#whatsapp-number-tbc";

/** `compact`: icon only on narrow phones (label kept for screen readers). */
export function WhatsAppButton({ label = "WhatsApp", className = "", compact = false }: { label?: string; className?: string; compact?: boolean }) {
  return (
    <a
      href={WHATSAPP_HREF}
      title="WhatsApp number to be supplied"
      className={`vn-focus inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full bg-[#25D366] ${compact ? "px-3 sm:px-4" : "px-4"} text-sm font-semibold text-[#0b3d1f] hover:brightness-110 ${className}`}
    >
      <svg aria-hidden viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
        <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2l-.5-.3z" />
      </svg>
      <span className={compact ? "max-sm:sr-only" : ""}>{label}</span>
    </a>
  );
}

export function SiteHeader() {
  return (
    <>
      <ExampleNotice />
      <header className="sticky top-0 z-40 border-b border-felt/10 bg-[#0e1c16]/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
          <span>
            <BrandMark />
          </span>
          <nav aria-label="Main" className="flex items-center gap-1 text-sm sm:gap-3">
            <Link href="/tours" className="tv-focus inline-flex min-h-11 items-center rounded-full px-2 hover:underline">
              Tours
            </Link>
            <Link href="/" className="tv-focus inline-flex min-h-11 items-center rounded-full px-2 hover:underline">
              Journey
            </Link>
            <WhatsAppButton label="Chat" compact />
          </nav>
        </div>
      </header>
    </>
  );
}

/** Unique stops in order, keeping a final return to the start. */
export const stops = (t: Tour) => t.route.filter((s, i, a) => a.findIndex((x) => x.place === s.place) === i || i === a.length - 1);

/** The stitched route: knots on a gold thread, start and end named. */
export function Thread({ t }: { t: Tour }) {
  const s = stops(t);
  return (
    <div aria-label={`Route: ${s.map((x) => x.place).join(", ")}`}>
      <div className="flex items-center gap-0" aria-hidden>
        {s.map((x, i) => (
          <span key={i} className="flex flex-1 items-center last:flex-none">
            <span className={`tv-knot ${i === 0 || i === s.length - 1 ? "tv-knot--on" : ""}`} />
            {i < s.length - 1 && <span className="tv-thread flex-1" />}
          </span>
        ))}
      </div>
      <p className="mt-2 text-[0.8rem] leading-snug text-felt/70">{s.map((x) => x.place).filter((p, i, a) => a.indexOf(p) === i).join(", ")}</p>
    </div>
  );
}

export function ExampleTag() {
  return <span className="tv-patch tv-patch--felt !px-2 !py-0.5 !text-[0.65rem] !font-medium">example</span>;
}


export function TourCard({ t, i = 0 }: { t: Tour; i?: number; compact?: boolean }) {
  return (
    <Link
      href={`/tours/${t.slug}`}
      className="tv-card tv-panel tv-focus tv-rise group block p-2 transition-colors hover:border-gold-light/40"
      style={{ animationDelay: `${i * 70}ms` }}
    >
      <div className="tv-frame aspect-[4/3] lg:aspect-[5/4]">
        <img src={t.img} alt="" loading="lazy" className="h-full w-full object-cover" />
        <div className="absolute inset-x-0 bottom-0 flex flex-wrap gap-1.5 p-3.5">
          <span className="tv-patch">{t.days} days</span>
          {t.types.map((x) => (
            <span key={x} className="tv-patch tv-patch--dark">
              {x === "Group" ? "Small group" : "Private"}
            </span>
          ))}
        </div>
      </div>
      <div className="px-3 pb-3 pt-4">
        <h3 className="font-display text-[1.6rem] leading-[1.05] tracking-tight group-hover:underline group-hover:decoration-gold-light group-hover:decoration-1 group-hover:underline-offset-4">
          {t.title}
        </h3>
        <div className="mt-3">
          <Thread t={t} />
        </div>
        <dl className="mt-3 grid grid-cols-3 gap-2 text-[0.8rem]">
          <div>
            <dt className="text-felt/55">Season</dt>
            <dd className="font-medium">{seasonOf(t)}</dd>
          </div>
          <div>
            <dt className="text-felt/55">Pace</dt>
            <dd className="font-medium">{t.level}</dd>
          </div>
          <div>
            <dt className="text-felt/55">Highest</dt>
            <dd className="font-medium">{t.maxAltitude.toLocaleString("en-US")} m</dd>
          </div>
        </dl>
        <p className="mt-3 flex items-baseline gap-2 border-t border-dashed border-gold-light/25 pt-3">
          <span className="text-sm text-felt/60">from</span>
          <span className="font-display text-3xl leading-none">${fromPrice(t).toLocaleString("en-US")}</span>
          <span className="text-sm text-felt/60">per person</span>
          <span className="ml-auto">
            <ExampleTag />
          </span>
        </p>
      </div>
    </Link>
  );
}
