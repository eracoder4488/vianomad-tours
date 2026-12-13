"use client";

/* Light journey ("/light"): the journey on paper — no full-screen photos, no WebGL.
   Photos sit in stitched frames; one gold route thread runs down the page and
   each chapter is a knot on it. Content is the same as the live journey. */

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { BrandMark } from "@/components/BrandMark";
import { ExampleNotice, WhatsAppButton, stops } from "@/components/tours";
import { asset } from "@/lib/asset";
import { PHOTOS, fromPrice, seasonOf, toursFor, type Love, type Tour } from "@/lib/tours";

type Photo = { base: string; alt: string; place: string; credit: string };
const P: Record<string, Photo> = {
  kelsuu: { base: asset("/media/mountain"), alt: "Turquoise alpine lake between sheer grey cliffs, snow on the peaks behind.", place: "Kel-Suu lake, Naryn Region · 3,514 m", credit: "Калачев Сергей · CC BY 3.0" },
  valley: { base: asset("/media/valley"), alt: "A mountain river runs over boulders through a green valley lined with spruce, under low cloud.", place: "Altyn Arashan, near Karakol", credit: "Aidar Em · CC BY-SA 4.0" },
  jailoo: { base: asset("/media/jailoo"), alt: "White yurts and grazing horses on a green summer pasture below a rounded mountain.", place: "Yurt camp near Song-Kul", credit: "Kondephy · CC BY-SA 4.0" },
  arch: { base: asset("/media/journey/kelsuu-arch"), alt: "A rock arch above the turquoise water of Kel-Suu lake between grey cliffs.", place: "Kel-Suu lake, Naryn Region", credit: "Калачев Сергей · CC BY 3.0" },
  yurt: { base: asset("/media/journey/yurt"), alt: "Inside a yurt: wooden lattice walls, a stove and kettle, the open door showing the pasture.", place: "Inside a yurt at Song-Köl", credit: "Thomas Depenbusch · CC BY 2.0" },
  tunduk: { base: asset("/media/journey/tunduk"), alt: "A red wooden tunduk, the crown of a yurt, with radiating roof poles.", place: "Tunduk, Issyk-Kul Region", credit: "Ada Awa · CC BY-SA 2.0" },
};

function Frame({ p, className = "", priority = false, wide = false }: { p: Photo; className?: string; priority?: boolean; wide?: boolean }) {
  return (
    <figure className={className}>
      <div className={`lj-frame ${wide ? "aspect-[4/5] md:aspect-[16/9]" : "aspect-[4/5] lg:aspect-[4/3]"}`}>
        <picture>
          <source media="(min-width: 768px)" srcSet={`${p.base}/landscape-1280.webp 1280w, ${p.base}/landscape-1920.webp 1920w`} sizes="(min-width: 1024px) 60vw, 100vw" />
          <img src={`${p.base}/portrait-720.webp`} srcSet={`${p.base}/portrait-720.webp 720w, ${p.base}/portrait-1080.webp 1080w`} sizes="100vw" alt={p.alt} loading={priority ? "eager" : "lazy"} />
        </picture>
      </div>
      <figcaption className="mt-2.5 flex flex-wrap justify-between gap-x-4 gap-y-0.5 px-1 text-[0.8rem]">
        <span>{p.place}</span>
        <span className="text-[#162820]/55">{p.credit}</span>
      </figcaption>
    </figure>
  );
}

function useSeen(ratio = 0.35): [RefObject<HTMLDivElement | null>, boolean] {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { threshold: ratio });
    io.observe(el);
    return () => io.disconnect();
  }, [ratio]);
  return [ref, seen];
}

function useReveal(on: boolean, ms = 1200) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!on) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return setV(1);
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      setV(1 - (1 - k) ** 3);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [on, ms]);
  return v;
}

/* ---------- field notes, on paper ---------- */

function Note({ label, children, noteRef }: { label: string; children: ReactNode; noteRef?: RefObject<HTMLDivElement | null> }) {
  return (
    <div ref={noteRef} className="lj-panel lj-stitch p-5 md:p-6">
      <p className="text-[0.8rem] font-semibold text-[#9a7442]">{label}</p>
      {children}
    </div>
  );
}

function Altitude() {
  const [ref, seen] = useSeen();
  const p = useReveal(seen, 1400);
  return (
    <Note label="Field note · altitude" noteRef={ref}>
      <div className="mt-3 space-y-3">
        {[
          { m: 3514, name: "Kel-Suu lake" },
          { m: 3016, name: "Song-Kul lake" },
        ].map((x) => (
          <div key={x.m}>
            <p className="flex items-baseline justify-between text-sm">
              <span>{x.name}</span>
              <span className="font-display text-2xl">{x.m.toLocaleString("en-US")} m</span>
            </p>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-[#162820]/8">
              <div className="h-full rounded-full bg-[#b58b56]" style={{ width: `${(x.m / 4000) * 100 * p}%` }} />
            </div>
          </div>
        ))}
      </div>
      <p className="mt-4 border-t border-dashed border-[#162820]/15 pt-3 text-[0.95rem] leading-relaxed">Above 3,000 m altitude sickness is a risk — go slowly, travel with a guide. A few border areas need a permit; we help you arrange it.</p>
      <a className="mt-1 inline-block text-xs text-[#162820]/55 underline" href="https://www.gov.uk/foreign-travel-advice/kyrgyzstan/health" target="_blank" rel="noreferrer">Source: UK FCDO ↗</a>
    </Note>
  );
}

function Seasons() {
  const [ref, seen] = useSeen();
  const p = useReveal(seen, 1400);
  const M = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
  const lit = Math.round(p * 12);
  return (
    <Note label="Field note · when to go" noteRef={ref}>
      <div className="mt-3 grid grid-cols-12 gap-1" aria-hidden>
        {M.map((m, i) => {
          const best = i >= 5 && i <= 8;
          const ski = i === 11 || i <= 2;
          return (
            <div key={i} className="text-center">
              <div className={`h-10 rounded-md transition-colors duration-300 ${i >= lit ? "bg-[#162820]/6" : best ? "bg-[#b58b56]" : ski ? "bg-[#6c929d]/70" : "bg-[#162820]/12"}`} />
              <span className="mt-1 block text-[0.7rem] text-[#162820]/60">{m}</span>
            </div>
          );
        })}
      </div>
      <ul className="mt-4 space-y-2 text-[0.95rem] leading-relaxed">
        <li><span className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-[#b58b56]" />June–September: mountains and high pastures.</li>
        <li><span className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-[#162820]/25" />Song-Kul (3,016 m) is free of ice from late May.</li>
        <li><span className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-[#6c929d]/70" />December–March: skiing at Karakol.</li>
      </ul>
      <p className="mt-2 text-xs text-[#162820]/55">Sources: Wikivoyage, Wikipedia “Son-Kul”, visitkarakol.com</p>
    </Note>
  );
}

function Lake() {
  const [ref, seen] = useSeen();
  const p = useReveal(seen);
  return (
    <Note label="Field note · Kel-Suu" noteRef={ref}>
      <div className="mt-3 grid grid-cols-2 gap-4">
        <p className="font-display text-[clamp(2.25rem,9vw,3rem)] leading-none">
          {Math.round(3514 * p).toLocaleString("en-US")}
          <span className="ml-1 text-lg text-[#162820]/60">m</span>
          <span className="mt-1 block font-sans text-sm text-[#162820]/70">altitude</span>
        </p>
        <p className="font-display text-[clamp(2.25rem,9vw,3rem)] leading-none">
          {(5 * p).toFixed(0)}
          <span className="ml-1 text-lg text-[#162820]/60">km</span>
          <span className="mt-1 block font-sans text-sm text-[#162820]/70">long</span>
        </p>
      </div>
      <p className="mt-4 text-[0.95rem] leading-relaxed">Its outflow starts underground, below the lake.</p>
      <p className="mt-3 border-t border-dashed border-[#162820]/15 pt-3 text-[0.95rem]">Near the border — a permit is needed. We arrange it with you; apply well ahead.</p>
      <p className="mt-1 text-xs text-[#162820]/55">Source: Wikipedia “Köl-Suu”</p>
    </Note>
  );
}

function Etiquette() {
  return (
    <Note label="Field note · before you arrive">
      <p className="mt-3 font-display text-[clamp(2.25rem,10vw,3rem)] leading-none">Кош келиңиз</p>
      <p className="mt-1 text-[#162820]/70">“Welcome” in Kyrgyz <span className="text-xs text-[#9a7442]">(spelling to confirm)</span></p>
      <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-dashed border-[#162820]/15 pt-3 text-[0.95rem]">
        <div><dt className="text-xs text-[#162820]/55">Languages</dt><dd>Kyrgyz and Russian</dd></div>
        <div><dt className="text-xs text-[#162820]/55">Money</dt><dd>Som (KGS), cash for villages</dd></div>
        <div><dt className="text-xs text-[#162820]/55">Cards</dt><dd>Work in cities</dd></div>
        <div><dt className="text-xs text-[#162820]/55">Time</dt><dd>UTC+6</dd></div>
      </dl>
      <p className="mt-3 text-xs text-[#162820]/55">Sources: UK FCDO, Wikipedia</p>
    </Note>
  );
}

/* ---------- tours, on paper ---------- */

function Card({ t }: { t: Tour }) {
  const s = stops(t);
  return (
    <Link href={`/tours/${t.slug}`} className="lj-card lj-panel lj-focus group block p-2">
      <div className="lj-frame aspect-[4/3]">
        <img src={t.img} alt="" loading="lazy" />
        <div className="absolute inset-x-0 bottom-0 flex flex-wrap gap-1.5 p-3.5">
          <span className="lj-patch">{t.days} days</span>
          {t.types.map((x) => (
            <span key={x} className="lj-patch lj-patch--paper">{x === "Group" ? "Small group" : "Private"}</span>
          ))}
        </div>
      </div>
      <div className="px-3 pb-3 pt-3.5">
        <h3 className="font-display text-[1.5rem] leading-[1.05] group-hover:underline group-hover:decoration-[#b58b56] group-hover:underline-offset-4">{t.title}</h3>
        <div className="mt-3 flex items-center" aria-hidden>
          {s.map((x, i) => (
            <span key={i} className="flex flex-1 items-center last:flex-none">
              <span className={`lj-knot ${i === 0 || i === s.length - 1 ? "lj-knot--on" : ""}`} />
              {i < s.length - 1 && <span className="lj-thread flex-1" />}
            </span>
          ))}
        </div>
        <p className="mt-2 text-[0.8rem] text-[#162820]/65">{s.map((x) => x.place).filter((p, i, a) => a.indexOf(p) === i).join(", ")}</p>
        <p className="mt-2 text-[0.8rem] text-[#162820]/65">{seasonOf(t)} · {t.level} pace · up to {t.maxAltitude.toLocaleString("en-US")} m</p>
        <p className="mt-3 flex items-baseline gap-1.5 whitespace-nowrap border-t border-dashed border-[#b58b56]/40 pt-3">
          <span className="text-[0.8rem] text-[#162820]/60">from</span>
          <span className="font-display text-[1.6rem] leading-none">${fromPrice(t).toLocaleString("en-US")}</span>
          <span className="text-[0.8rem] text-[#162820]/60">per person</span>
          <span className="lj-patch lj-patch--paper ml-auto !px-2 !py-0.5 !text-[0.65rem] !font-medium">example</span>
        </p>
      </div>
    </Link>
  );
}

function Tours({ love, label }: { love: Love; label: string }) {
  return (
    <div className="mt-8 md:mt-12">
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="font-display text-[1.75rem] leading-tight md:text-3xl">{label}</h3>
        <Link href={`/tours?love=${love}`} className="lj-focus shrink-0 text-sm underline decoration-[#b58b56] underline-offset-4">All tours</Link>
      </div>
      <div className="-mr-5 mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 pr-5 [scrollbar-width:none] md:mr-0 md:grid md:grid-cols-3 md:gap-5 md:overflow-visible md:pr-0">
        {toursFor(love).map((t) => (
          <div key={t.slug} className="w-[80%] max-w-80 shrink-0 snap-start md:w-auto md:max-w-none">
            <Card t={t} />
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- chapters ---------- */

function Chapter({ id, n, name, title, lead, photo, note, flip, children }: { id: string; n: string; name: string; title: string; lead: string; photo: Photo; note: ReactNode; flip?: boolean; children?: ReactNode }) {
  return (
    <section id={id} data-chapter className="relative scroll-mt-20 pb-14 pt-10 md:pb-24 md:pt-16">
      {/* knot on the route thread */}
      <span className="absolute -left-[1.6rem] top-[3.05rem] md:-left-[3.35rem] md:top-[4.55rem]" aria-hidden>
        <span className="lj-knot lj-knot--on block !h-3 !w-3" />
      </span>
      <p className="text-sm font-semibold text-[#9a7442]">
        {n} · {name}
      </p>
      <div className={`mt-3 grid gap-6 lg:grid-cols-12 lg:gap-10 ${flip ? "lg:[&>*:first-child]:order-2" : ""}`}>
        <div className="lg:col-span-7">
          <div className="lg:sticky lg:top-24">
            <Frame p={photo} />
          </div>
        </div>
        <div className="lg:col-span-5 lg:pt-2">
          <h2 className="font-display text-[clamp(2.4rem,8vw,4.25rem)] leading-[0.98] tracking-tight">{title}</h2>
          <p className="mt-3 max-w-md text-[1.0625rem] leading-relaxed text-[#162820]/80">{lead}</p>
          {note && <div className="mt-6 md:mt-8">{note}</div>}
        </div>
      </div>
      {children}
    </section>
  );
}

function Choose() {
  const [love, setLove] = useState<Love | null>(null);
  const picks: { k: Love; label: string; img: string }[] = [
    { k: "mountains", label: "Mountains", img: PHOTOS.kelsuu.src },
    { k: "nature", label: "Nature", img: PHOTOS.jailoo.src },
    { k: "culture", label: "Culture", img: PHOTOS.tunduk.src },
  ];
  return (
    <div className="mt-12 md:mt-16">
      <h2 className="font-display text-[clamp(2.25rem,7vw,3.75rem)] leading-none">Where would you go?</h2>
      <div className="mt-5 grid max-w-2xl grid-cols-3 gap-3">
        {picks.map((p) => (
          <button key={p.k} type="button" onClick={() => setLove(love === p.k ? null : p.k)} aria-pressed={love === p.k} className="lj-pick lj-focus rounded-2xl text-left">
            <div className="lj-frame aspect-[3/4]">
              <img src={p.img} alt="" loading="lazy" />
            </div>
            <p className="mt-2 px-1 font-display text-xl">{p.label}</p>
          </button>
        ))}
      </div>
      {love && (
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {toursFor(love).map((t) => <Card key={t.slug} t={t} />)}
        </div>
      )}
    </div>
  );
}

function Pass() {
  return (
    <div id="plan" className="scroll-mt-20 overflow-hidden rounded-[18px] bg-[#162820] text-[#ebe5d9] shadow-[0_30px_60px_-30px_rgb(22_40_32/.6)]">
      <div className="lj-stitch">
        <div className="flex items-center justify-between px-6 pb-2 pt-5">
          <span className="text-sm font-semibold text-[#d9b27c]">Boarding pass</span>
          <span className="text-xs text-[#ebe5d9]/70">viaNomad.Tours</span>
        </div>
        <div className="grid gap-4 px-6 py-4 md:grid-cols-[1fr_auto_1fr] md:items-center">
          <div>
            <p className="text-xs text-[#ebe5d9]/60">From</p>
            <p className="font-display text-[1.75rem] leading-tight md:text-3xl">Istanbul · Dubai · Almaty</p>
          </div>
          <p className="text-2xl text-[#d9b27c]" aria-hidden>✈</p>
          <div className="md:text-right">
            <p className="text-xs text-[#ebe5d9]/60">To</p>
            <p className="font-display text-[1.75rem] leading-tight md:text-3xl">Bishkek · Manas</p>
          </div>
        </div>
        <dl className="grid grid-cols-2 border-t border-dashed border-[#ebe5d9]/20 md:grid-cols-4">
          {[
            ["Visa", "Free · 30 days*"],
            ["Best time", "Jun – Sep"],
            ["Time zone", "UTC+6"],
            ["Currency", "Som (KGS)"],
          ].map(([k, v]) => (
            <div key={k} className="px-6 py-3.5">
              <dt className="text-xs text-[#ebe5d9]/60">{k}</dt>
              <dd className="font-display text-xl">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-wrap items-center gap-3 border-t border-dashed border-[#ebe5d9]/20 px-6 pb-6 pt-5">
          <Link href="/tours" className="lj-focus lj-btn bg-[#ebe5d9] text-[#162820] hover:bg-white">Explore tours</Link>
          <WhatsAppButton label="Ask on WhatsApp" />
          <p className="w-full text-xs text-[#ebe5d9]/60">* UK, US and many other nationalities: 30 days in any 60 (rules from 31 Dec 2025). Check your country. Source: UK FCDO.</p>
        </div>
      </div>
    </div>
  );
}


/* ---------- hero: the one full-screen photo ---------- */

/** 0 → 1 as the hero scrolls away (stays 1 with reduced motion off-screen logic). */
function useHeroProgress(ref: RefObject<HTMLElement | null>) {
  const [p, setP] = useState(0);
  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const on = () => {
      const el = ref.current;
      if (!el || reduce) return;
      const travel = el.offsetHeight - innerHeight;
      setP(Math.max(0, Math.min(1, -el.getBoundingClientRect().top / Math.max(1, travel))));
    };
    on();
    addEventListener("scroll", on, { passive: true });
    addEventListener("resize", on);
    return () => {
      removeEventListener("scroll", on);
      removeEventListener("resize", on);
    };
  }, [ref]);
  return p;
}

function Hero() {
  const ref = useRef<HTMLElement>(null);
  const p = useHeroProgress(ref);
  const e = 1 - (1 - p) ** 2; // ease out
  const pad = `${e * 4}%`; // the photo draws in from the screen edges
  return (
    <section ref={ref} className="relative h-[150svh] motion-reduce:h-[100svh]" aria-label="Beyond the known.">
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <div
          className="absolute overflow-hidden bg-[#162820]"
          style={{ top: `calc(${e} * 4.5rem)`, bottom: `calc(${e} * 1.5rem)`, left: pad, right: pad, borderRadius: `${e * 16}px` }}
        >
          <picture>
            <source media="(min-width: 768px)" srcSet={`${asset("/media/mountain/landscape-1920.webp")} 1920w, ${asset("/media/mountain/landscape-2560.webp")} 2560w`} sizes="100vw" />
            <img
              src={asset("/media/mountain/portrait-1080.webp")}
              alt={P.kelsuu.alt}
              className="h-full w-full object-cover"
              style={{ transform: `scale(${1.08 - e * 0.08})` }}
            />
          </picture>
          <div className="absolute inset-0 bg-[linear-gradient(to_top,rgb(14_28_22/.78),rgb(14_28_22/.15)_55%,rgb(14_28_22/.35))]" style={{ opacity: 1 - e * 0.8 }} />
          {/* stitched edge appears as the photo becomes a frame */}
          <div className="pointer-events-none absolute inset-[7px] rounded-[10px] border-[1.25px] border-dashed border-[#f3efe6]/80" style={{ opacity: e }} />
        </div>
        <div
          className="absolute inset-x-0 bottom-0 mx-auto max-w-6xl px-5 pb-[max(2.5rem,calc(env(safe-area-inset-bottom)+2rem))] text-[#ebe5d9] sm:px-6 md:pb-16"
          style={{ opacity: 1 - Math.min(1, p * 1.6), transform: `translateY(${-p * 40}px)` }}
        >
          <p className="text-sm font-semibold text-[#d9b27c]">Kyrgyzstan</p>
          <h1 className="mt-2 font-display text-[clamp(3.25rem,13vw,8rem)] leading-[0.9] tracking-tight [text-shadow:0_2px_30px_rgb(0_0_0/.35)]">Beyond the known.</h1>
          <p className="mt-4 max-w-md text-[1.0625rem] leading-relaxed text-[#ebe5d9]/90">Five chapters: high valleys, summer pastures, a hidden lake, the yurt and the night sky.</p>
          <div className="mt-6 flex flex-wrap gap-2.5">
            <Link href="/tours" className="lj-focus lj-btn bg-[#ebe5d9] text-[#162820] hover:bg-white">Explore tours</Link>
            <a href="#plan" className="lj-focus lj-btn border border-[#ebe5d9]/50 hover:border-[#ebe5d9]">Plan your journey</a>
          </div>
        </div>
        <p className="absolute bottom-3 right-5 text-[0.7rem] text-[#ebe5d9]/70 sm:right-6" style={{ opacity: 1 - e * 2 }}>
          {P.kelsuu.place} · {P.kelsuu.credit}
        </p>
        <p className="absolute inset-x-0 bottom-1 px-[5%] text-right text-[0.7rem] text-[#162820]/60" style={{ opacity: Math.max(0, e * 2 - 1) }} aria-hidden>
          {P.kelsuu.place} · {P.kelsuu.credit}
        </p>
      </div>
    </section>
  );
}

/** Light text over the photo; turns to paper once the hero has gone. */
function Header() {
  const [paper, setPaper] = useState(false);
  useEffect(() => {
    const on = () => setPaper(scrollY > innerHeight * 0.35);
    on();
    addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, []);
  return (
    <div className="fixed inset-x-0 top-0 z-30">
      <ExampleNotice />
      <header
        className={`transition-colors duration-300 ${paper ? "border-b border-[#162820]/10 bg-[#ebe5d9]/92 text-[#162820] backdrop-blur [&_.text-felt]:text-[#162820]" : "text-[#ebe5d9]"}`}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-1.5 sm:px-6">
          <BrandMark href="/light" />
          <nav className="flex items-center gap-1 text-sm">
            <Link href="/tours" className="lj-focus inline-flex min-h-11 items-center rounded-full px-2 hover:underline">Tours</Link>
            <WhatsAppButton label="Chat" compact />
          </nav>
        </div>
      </header>
    </div>
  );
}

/* ---------- page ---------- */

export function Light() {
  const routeRef = useRef<HTMLDivElement>(null);
  const [fill, setFill] = useState(0);
  useEffect(() => {
    const on = () => {
      const el = routeRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      setFill(Math.max(0, Math.min(1, (innerHeight * 0.55 - r.top) / r.height)));
    };
    on();
    addEventListener("scroll", on, { passive: true });
    addEventListener("resize", on);
    return () => {
      removeEventListener("scroll", on);
      removeEventListener("resize", on);
    };
  }, []);

  return (
    <main className="lj min-h-screen">
      <Header />
      <Hero />

      {/* The route: one stitched thread, a knot per chapter */}
      <div ref={routeRef} className="relative mx-auto max-w-6xl pl-12 pr-5 sm:pr-6 md:pl-24">
        <div className="lj-thread-v absolute bottom-0 left-[1.4rem] top-0 opacity-35 md:left-[2.65rem]" aria-hidden />
        <div className="lj-thread-v absolute left-[1.4rem] top-0 md:left-[2.65rem]" style={{ height: `${fill * 100}%` }} aria-hidden />

        <Chapter id="mountains" n="I" name="Mountains" title="Above 3,000 metres" lead="Glacial rivers, spruce valleys and lakes high in the Tian Shan, where the road climbs into the clouds." photo={P.valley} note={<Altitude />}>
          <Tours love="mountains" label="Journeys to the mountains" />
        </Chapter>
        <Chapter id="nature" n="II" name="Nature" title="Summer on the jailoo" lead="Each summer, herders move up to the high pastures with their yurts and horses." photo={P.jailoo} note={<Seasons />} flip>
          <Tours love="nature" label="Journeys to the pastures" />
        </Chapter>
        <Chapter id="wonders" n="III" name="Hidden Wonders" title="The hidden lake" lead="Kel-Suu, Naryn Region. Its outflow starts underground, below the lake." photo={P.arch} note={<Lake />}>
          <Tours love="mountains" label="Journeys to Kel-Suu" />
        </Chapter>
        <Chapter id="culture" n="IV" name="Culture" title="A guest in the yurt" lead="On the summer jailoo, sharing kumis is an essential part of Kyrgyz hospitality." photo={P.yurt} note={<Etiquette />} flip>
          <Tours love="culture" label="Journeys into nomad culture" />
        </Chapter>
        <Chapter id="invitation" n="V" name="Invitation" title="The sky is open" lead="Lie back in the yurt and look up through the tunduk. Then come and see it yourself." photo={P.tunduk} note={null}>
          <div className="mt-8 md:mt-12">
            <Pass />
          </div>
          <Choose />
        </Chapter>
      </div>

      <footer className="border-t border-dashed border-[#162820]/20">
        <div className="mx-auto max-w-6xl px-5 py-10 text-sm text-[#162820]/70 sm:px-6">
          <p className="font-display text-2xl text-[#162820]">viaNomad.Tours</p>
          <p className="mt-2 max-w-xl">Photos via Wikimedia Commons: Калачев Сергей (CC BY 3.0), Aidar Em (CC BY-SA 4.0), Kondephy (CC BY-SA 4.0), Thomas Depenbusch (CC BY 2.0), Ada Awa (CC BY-SA 2.0) and the tour photographers listed on each tour.</p>
          <p className="mt-2">Prototype: tours, prices and dates are examples. <Link href="/" className="lj-focus underline decoration-[#b58b56] underline-offset-4">See the photo journey</Link></p>
        </div>
      </footer>
    </main>
  );
}
