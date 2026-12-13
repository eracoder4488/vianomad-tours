import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { fromPrice, routeLine, seasonOf, type Tour } from "@/lib/tours";

/** Until the owner supplies real tours, every tour, price and date is an example. */
export function ExampleNotice() {
  return (
    <p role="note" className="bg-gold/95 px-4 py-1 text-center text-[0.65rem] font-semibold tracking-[0.12em] text-forest">
      PROTOTYPE · TOURS, PRICES AND DATES ARE EXAMPLES
    </p>
  );
}

/** WhatsApp number not supplied yet: the link is a visible placeholder, never a real chat. */
export const WHATSAPP_HREF = "#whatsapp-number-tbc";

export function WhatsAppButton({ label = "WhatsApp", className = "" }: { label?: string; className?: string }) {
  return (
    <a
      href={WHATSAPP_HREF}
      title="WhatsApp number to be supplied"
      className={`vn-focus inline-flex min-h-11 items-center gap-2 rounded-full bg-[#25D366] px-4 text-sm font-semibold text-[#0b3d1f] hover:brightness-110 ${className}`}
    >
      <svg aria-hidden viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
        <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2l-.5-.3z" />
      </svg>
      {label}
    </a>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 flex items-center justify-between border-b border-felt/10 bg-forest/92 px-5 backdrop-blur md:px-10">
      <BrandMark />
      <nav className="flex items-center gap-1 text-sm md:gap-3">
        <Link href="/tours" className="vn-focus vn-ghost inline-flex min-h-11 items-center px-2">
          Tours
        </Link>
        <WhatsAppButton label="Chat" className="max-md:hidden" />
      </nav>
    </header>
  );
}

export function TourCard({ t, compact = false }: { t: Tour; compact?: boolean }) {
  return (
    <Link href={`/tours/${t.slug}`} className="vn-focus group block overflow-hidden rounded-md border border-felt/10 bg-[#17291f] transition-colors hover:border-gold-light/50">
      <div className="relative aspect-[16/10] overflow-hidden">
        <img src={t.img} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.05]" />
        <div className="absolute left-3 top-3 flex gap-1.5">
          {t.types.map((x) => (
            <span key={x} className="rounded-sm bg-forest/80 px-2 py-0.5 text-[0.65rem] tracking-wider backdrop-blur">
              {x.toUpperCase()}
            </span>
          ))}
        </div>
      </div>
      <div className={compact ? "p-4" : "p-5"}>
        <p className="text-[0.72rem] tracking-wide text-felt/60">{routeLine(t)}</p>
        <h3 className="mt-1.5 font-display text-2xl leading-tight">{t.title}</h3>
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-felt/80">
          <span>{t.days} days</span>
          <span>{seasonOf(t)}</span>
          <span>{t.level}</span>
        </p>
        <div className="mt-4 flex items-end justify-between">
          <p>
            <span className="text-xs text-felt/60">from </span>
            <span className="font-display text-2xl">${fromPrice(t)}</span>
            <span className="ml-1 rounded-sm bg-gold/25 px-1 text-[0.6rem] text-gold-light">EXAMPLE</span>
          </p>
          <span className="text-sm text-felt/80 group-hover:text-gold-light">View →</span>
        </div>
      </div>
    </Link>
  );
}
