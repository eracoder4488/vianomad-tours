"use client";

/**
 * Field notes, titles and tour rows that scroll over the journey stage.
 * Facts are sourced in docs/PRACTICAL_RESEARCH.md and docs/STORYTELLING_RESEARCH.md;
 * every card names its source. Tours and prices are EXAMPLES (lib/tours.ts).
 */
import Link from "next/link";
import { useEffect, useRef, useState, type RefObject } from "react";
import { TourCard, WhatsAppButton } from "@/components/tours";
import { PHOTOS, toursFor, type Love } from "@/lib/tours";

/* ---------------- building blocks ---------------- */
export function Title({ k, t, l }: { k: string; t: string; l: string }) {
  return (
    <div className="pt-[16svh] md:pt-[30svh]">
      <p className="vn-eyebrow text-gold-light drop-shadow">{k}</p>
      <h2 className="mt-3 font-display text-[clamp(2.75rem,9vw,5.5rem)] leading-[0.98] [text-shadow:0_2px_30px_rgba(0,0,0,.55)]">{t}</h2>
      <p className="mt-4 max-w-md rounded-sm bg-[#0e1c16]/55 p-3 text-[1.0625rem] leading-relaxed backdrop-blur-sm">{l}</p>
    </div>
  );
}

function Card({ children, label, cardRef }: { children: React.ReactNode; label: string; cardRef?: RefObject<HTMLDivElement | null> }) {
  return (
    <div ref={cardRef} className="mt-[9svh] rounded-lg border border-felt/15 bg-[#0e1c16]/88 p-5 shadow-2xl backdrop-blur md:mt-[20svh] md:p-7">
      <p className="vn-eyebrow text-gold-light">{label}</p>
      {children}
    </div>
  );
}

export function AltitudeGauge() {
  const [ref, seen] = useSeen();
  const p = useReveal(seen, 1400);
  const marks = [
    { m: 3514, name: "Kel-Suu lake" },
    { m: 3016, name: "Song-Kul lake" },
  ];
  const H = 220;
  const toY = (m: number) => H - (m / 4000) * H;
  return (
    <Card cardRef={ref} label="Field note · altitude">
      <div className="mt-4 flex gap-6">
        <svg width="64" height={H + 10} viewBox={`0 -5 64 ${H + 10}`} aria-hidden>
          <rect x="26" y="0" width="12" height={H} rx="6" fill="rgba(235,229,217,.12)" />
          <rect x="26" y={H - H * p * (3514 / 4000)} width="12" height={H * p * (3514 / 4000)} rx="6" fill="url(#g)" />
          <defs>
            <linearGradient id="g" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#f4f1ea" />
              <stop offset="1" stopColor="#d9b27c" />
            </linearGradient>
          </defs>
          {[0, 1000, 2000, 3000, 4000].map((m) => (
            <g key={m}>
              <line x1="18" x2="24" y1={toY(m)} y2={toY(m)} stroke="rgba(235,229,217,.5)" />
              <text x="0" y={toY(m) + 3} fontSize="8" fill="rgba(235,229,217,.6)">{m / 1000}k</text>
            </g>
          ))}
          <line x1="20" x2="44" y1={toY(3000)} y2={toY(3000)} stroke="#d9b27c" strokeDasharray="3 3" />
        </svg>
        <div className="flex-1">
          {marks.map((x) => (
            <p key={x.m} className="mb-3">
              <span className="font-display text-4xl leading-none">{x.m.toLocaleString("en-US")}</span>
              <span className="ml-1 text-felt/70">m</span>
              <span className="block text-sm text-felt/75">{x.name}</span>
            </p>
          ))}
          <p className="mt-4 border-t border-felt/10 pt-3 text-[0.95rem] leading-relaxed">Above 3,000 m altitude sickness is a risk — go slowly, travel with a guide. A few border areas need a permit; we help you arrange it.</p>
          <a className="mt-2 inline-block text-xs text-felt/55 underline" href="https://www.gov.uk/foreign-travel-advice/kyrgyzstan/health" target="_blank" rel="noreferrer">Source: UK FCDO ↗</a>
        </div>
      </div>
    </Card>
  );
}

export function SeasonRing() {
  const [ref, seen] = useSeen();
  const p = useReveal(seen, 1600);
  const M = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
  const best = [5, 6, 7, 8];
  const ski = [11, 0, 1, 2];
  const R = 80;
  const seg = (i: number) => {
    const a0 = ((i / 12) * 360 - 90 + 1.5) * (Math.PI / 180);
    const a1 = (((i + 1) / 12) * 360 - 90 - 1.5) * (Math.PI / 180);
    const p0 = [100 + R * Math.cos(a0), 100 + R * Math.sin(a0)];
    const p1 = [100 + R * Math.cos(a1), 100 + R * Math.sin(a1)];
    return `M${p0[0]} ${p0[1]} A${R} ${R} 0 0 1 ${p1[0]} ${p1[1]}`;
  };
  const lit = Math.round(p * 12);
  return (
    <Card cardRef={ref} label="Field note · when to go">
      <div className="mt-4 flex flex-col items-center gap-6 sm:flex-row">
        <svg width="200" height="200" viewBox="0 0 200 200" aria-hidden className="shrink-0">
          {M.map((m, i) => (
            <g key={i}>
              <path d={seg(i)} fill="none" strokeWidth="16" strokeLinecap="butt" stroke={i >= lit ? "rgba(235,229,217,.1)" : best.includes(i) ? "#d9b27c" : ski.includes(i) ? "#a9c4cc" : "rgba(235,229,217,.25)"} style={{ transition: "stroke 300ms" }} />
              <text x={100 + 58 * Math.cos(((i + 0.5) / 12) * 2 * Math.PI - Math.PI / 2)} y={104 + 58 * Math.sin(((i + 0.5) / 12) * 2 * Math.PI - Math.PI / 2)} textAnchor="middle" fontSize="10" fill="rgba(235,229,217,.75)">{m}</text>
            </g>
          ))}
          <text x="100" y="96" textAnchor="middle" fontSize="13" fill="#d9b27c" fontFamily="var(--font-eb-garamond)">Jun–Sep</text>
          <text x="100" y="114" textAnchor="middle" fontSize="9" fill="rgba(235,229,217,.7)">best for pastures</text>
        </svg>
        <ul className="space-y-3 text-[0.95rem] leading-relaxed">
          <li><span className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-gold-light" />June–September: mountains and high pastures.</li>
          <li><span className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-felt/50" />Song-Kul (3,016 m) is free of ice from late May.</li>
          <li><span className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-[#a9c4cc]" />December–March: skiing at Karakol.</li>
          <li className="text-xs text-felt/55">Sources: Wikivoyage, Wikipedia “Son-Kul”, visitkarakol.com</li>
        </ul>
      </div>
    </Card>
  );
}

/** Once `trigger` is true, runs 0 → 1 over `ms` (instantly with reduced motion). Never shows a half value at rest. */
function useReveal(trigger: boolean, ms = 1200) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!trigger) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setV(1);
    let raf = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const x = Math.min(1, (t - t0) / ms);
      setV(1 - (1 - x) ** 3);
      if (x < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [trigger, ms]);
  return v;
}

/** True once the element has been at least `ratio` visible. */
function useSeen(ratio = 0.35): [RefObject<HTMLDivElement | null>, boolean] {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    const io = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && setSeen(true), { threshold: ratio });
    io.observe(el);
    return () => io.disconnect();
  }, [ratio, seen]);
  return [ref, seen];
}

export function LakeFacts() {
  const [ref, seen] = useSeen();
  const p = useReveal(seen);
  const facts = [
    { v: Math.round(3514 * p).toLocaleString("en-US"), u: "m", l: "altitude" },
    { v: (5 * p).toFixed(0), u: "km", l: "long" },
    { v: "↓", u: "", l: "its outflow starts underground, below the lake" },
  ];
  return (
    <Card cardRef={ref} label="Field note · Kel-Suu">
      <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
        {facts.map((f, i) => (
          <div key={f.l} className={i === 2 ? "max-sm:col-span-2" : ""}>
            <p className="font-display text-[clamp(2rem,10vw,3rem)] leading-none">
              {f.v}
              <span className="ml-1 text-lg text-felt/70">{f.u}</span>
            </p>
            <p className="mt-2 text-sm text-felt/75">{f.l}</p>
          </div>
        ))}
      </div>
      <p className="mt-5 border-t border-felt/10 pt-3 text-[0.95rem]">Near the border — a permit is needed. We arrange it with you; apply well ahead.</p>
      <p className="mt-1 text-xs text-felt/55">Source: Wikipedia “Köl-Suu”. Photo: Калачев Сергей · CC BY 3.0</p>
    </Card>
  );
}

export function Etiquette() {
  return (
    <Card label="Field note · before you arrive">
      <p className="mt-4 font-display text-[clamp(2.25rem,11vw,3rem)] leading-none">Кош келиңиз</p>
      <p className="mt-1 text-felt/75">“Welcome” in Kyrgyz <span className="text-xs text-gold-light">(spelling to confirm)</span></p>
      <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-felt/10 pt-4 text-[0.95rem]">
        <div><dt className="text-xs text-felt/55">Languages</dt><dd>Kyrgyz and Russian</dd></div>
        <div><dt className="text-xs text-felt/55">Money</dt><dd>Som (KGS) — cash for villages</dd></div>
        <div><dt className="text-xs text-felt/55">Cards</dt><dd>Work in cities</dd></div>
        <div><dt className="text-xs text-felt/55">Time</dt><dd>UTC+6</dd></div>
      </dl>
      <p className="mt-3 text-xs text-felt/55">Sources: UK FCDO, Wikipedia. Photo: Thomas Depenbusch · CC BY 2.0 · inside a yurt at Song-Köl</p>
    </Card>
  );
}

export function BoardingPass() {
  return (
    <div className="mt-[9svh] overflow-hidden rounded-xl bg-felt text-forest shadow-2xl md:mt-[18svh]">
      <div className="flex items-center justify-between bg-forest px-6 py-3 text-felt">
        <span className="vn-eyebrow text-gold-light">Boarding pass</span>
        <span className="text-xs">viaNomad.Tours</span>
      </div>
      <div className="grid gap-6 p-6 md:grid-cols-[1fr_auto_1fr] md:items-center">
        <div>
          <p className="text-xs uppercase tracking-widest text-forest/60">From</p>
          <p className="font-display text-3xl leading-tight">Istanbul · Dubai · Almaty</p>
        </div>
        <p className="text-center text-2xl" aria-hidden>✈</p>
        <div className="md:text-right">
          <p className="text-xs uppercase tracking-widest text-forest/60">To</p>
          <p className="font-display text-3xl leading-tight">Bishkek · Manas</p>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-px border-t border-dashed border-forest/30 bg-forest/10 md:grid-cols-4">
        {[
          ["Visa", "Free · 30 days*"],
          ["Best time", "Jun – Sep"],
          ["Time zone", "UTC+6"],
          ["Currency", "Som (KGS)"],
        ].map(([k, v]) => (
          <div key={k} className="bg-felt px-6 py-4">
            <dt className="text-xs uppercase tracking-widest text-forest/60">{k}</dt>
            <dd className="font-display text-xl">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap items-center gap-3 border-t border-dashed border-forest/30 px-6 py-5">
        <Link href="/tours" className="vn-focus inline-flex min-h-11 items-center rounded-full bg-forest px-5 text-sm font-semibold text-felt">Explore tours</Link>
        <WhatsAppButton label="Ask on WhatsApp" />
        <p className="w-full text-xs text-forest/60">* UK, US and many other nationalities: 30 days in any 60 (rules from 31 Dec 2025). Check your country. Source: UK FCDO.</p>
      </div>
    </div>
  );
}

export function ToursRow({ love, label }: { love: Love; label: string }) {
  const tours = toursFor(love);
  return (
    <div className="mt-[10svh] md:mt-[22svh] md:max-w-none">
      <div className="flex items-end justify-between">
        <h3 className="font-display text-3xl [text-shadow:0_2px_20px_rgba(0,0,0,.6)]">{label}</h3>
      </div>
      <div className="-mx-5 mt-4 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none] md:mx-0 md:w-[min(64rem,85vw)] md:scroll-px-0 md:px-0">
        {tours.map((t) => (
          <div key={t.slug} className="w-[78%] max-w-80 shrink-0 snap-start md:w-80">
            <TourCard t={t} compact />
          </div>
        ))}
      </div>
    </div>
  );
}

export function Choose() {
  const [love, setLove] = useState<Love | null>(null);
  const picks: { k: Love; label: string; img: string }[] = [
    { k: "mountains", label: "Mountains", img: PHOTOS.kelsuu.src },
    { k: "nature", label: "Nature", img: PHOTOS.jailoo.src },
    { k: "culture", label: "Culture", img: PHOTOS.tunduk.src },
  ];
  return (
    <div className="pt-[8svh] text-center md:pt-[12svh]">
      <h2 className="font-display text-[clamp(2.5rem,8vw,4.5rem)] leading-[1]">Where would you go?</h2>
      <div className="mx-auto mt-8 grid max-w-xl grid-cols-3 gap-3">
        {picks.map((p) => (
          <button key={p.k} type="button" onClick={() => setLove(p.k)} aria-pressed={love === p.k} className={`vn-focus relative aspect-[3/4] overflow-hidden rounded-md border-2 ${love === p.k ? "border-gold-light" : "border-transparent"}`}>
            <img src={p.img} alt="" loading="lazy" className="h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 to-transparent" />
            <p className="absolute inset-x-0 bottom-3 font-display text-xl md:text-2xl">{p.label}</p>
          </button>
        ))}
      </div>
      {love && (
        <div className="mt-8 grid gap-4 text-left md:grid-cols-3">
          {toursFor(love).map((t) => <TourCard key={t.slug} t={t} compact />)}
        </div>
      )}
    </div>
  );
}
