"use client";

import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { TourCard, WhatsAppButton } from "@/components/tours";
import { MONTHS, PHOTOS, TOURS, fromPrice, type Love } from "@/lib/tours";

type Len = "any" | "short" | "mid" | "long";
const LENS: { k: Len; label: string; ok: (d: number) => boolean }[] = [
  { k: "any", label: "Any length", ok: () => true },
  { k: "short", label: "Up to 5 days", ok: (d) => d <= 5 },
  { k: "mid", label: "6 to 8 days", ok: (d) => d >= 6 && d <= 8 },
  { k: "long", label: "9 days or more", ok: (d) => d >= 9 },
];
const LOVES: { k: Love; label: string; img: string; line: string }[] = [
  { k: "mountains", label: "Mountains", img: PHOTOS.kelsuu.src, line: "Lakes above 3,000 m" },
  { k: "nature", label: "Nature", img: PHOTOS.jailoo.src, line: "Summer pastures" },
  { k: "culture", label: "Culture", img: PHOTOS.tunduk.src, line: "Yurts, felt, the Silk Road" },
];
const BEST = [6, 7, 8, 9];

export function Finder({ initialLove }: { initialLove: Love | null }) {
  const [love, setLove] = useState<Love | null>(initialLove);
  const [month, setMonth] = useState<number | null>(null);
  const [len, setLen] = useState<Len>("any");
  const [style, setStyle] = useState<"any" | "Group" | "Private">("any");
  const [sort, setSort] = useState<"price" | "days">("price");

  const list = useMemo(
    () =>
      TOURS.filter(
        (t) =>
          (love === null || t.loves.includes(love)) &&
          (month === null || t.months.includes(month)) &&
          LENS.find((l) => l.k === len)!.ok(t.days) &&
          (style === "any" || t.types.includes(style)),
      ).sort((a, b) => (sort === "price" ? fromPrice(a) - fromPrice(b) : a.days - b.days)),
    [love, month, len, style, sort],
  );
  const reset = () => (setLove(null), setMonth(null), setLen("any"), setStyle("any"));

  return (
    <>
      {/* What do you love: three yurt-door arches */}
      <section aria-label="What do you love?" className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid grid-cols-3 gap-2.5 sm:gap-6">
          {LOVES.map((l) => {
            const on = love === l.k;
            return (
              <button
                key={l.k}
                type="button"
                aria-pressed={on}
                aria-label={`${l.label}: ${l.line}`}
                onClick={() => setLove(on ? null : l.k)}
                className="tv-focus group rounded-[22px] text-left"
              >
                <div className={`tv-frame aspect-[4/5] sm:aspect-[4/3] transition-[filter] duration-300 ${love && !on ? "grayscale-[60%] brightness-90" : ""}`}>
                  <img src={l.img} alt="" className="h-full w-full object-cover" />
                  {on && (
                    <span className="absolute left-2.5 top-2.5">
                      <span aria-hidden className="tv-patch">Chosen</span>
                    </span>
                  )}
                </div>
                <p className="mt-2 font-display text-[clamp(1.15rem,4.5vw,1.9rem)] leading-none sm:mt-3">{l.label}</p>
                <p className="mt-1 text-[0.8rem] text-felt/65 max-sm:hidden">{l.line}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* When, how long, how */}
      <section aria-label="Filters" className="mx-auto mt-6 max-w-6xl px-4 sm:px-6 md:mt-10">
        <div className="tv-panel p-4 sm:p-7">
          <h2 className="font-display text-[1.4rem] leading-tight sm:text-2xl">When would you like to go?</h2>
          <p className="mt-1 text-sm text-felt/65">Tinted months are the best time for mountains and pastures.</p>
          <div className="-mx-4 mt-3 flex snap-x scroll-px-4 gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:mt-4 sm:grid sm:grid-cols-12 sm:px-0">
            {MONTHS.map((m, i) => (
              <button
                key={m}
                type="button"
                aria-pressed={month === i + 1}
                data-best={BEST.includes(i + 1)}
                onClick={() => setMonth(month === i + 1 ? null : i + 1)}
                className="tv-month tv-focus shrink-0 snap-start"
              >
                {m}
              </button>
            ))}
          </div>
          <div className="mt-4 grid gap-4 sm:mt-6 sm:gap-6 md:grid-cols-2">
            <fieldset>
              <legend className="mb-2 text-sm font-semibold">How long?</legend>
              <div className="flex flex-wrap gap-2">
                {LENS.map((l) => (
                  <button key={l.k} type="button" aria-pressed={len === l.k} onClick={() => setLen(l.k)} className="tv-chip tv-focus">
                    {l.label}
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="mb-2 text-sm font-semibold">Who with?</legend>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ["any", "Either"],
                    ["Group", "Small group"],
                    ["Private", "Just us"],
                  ] as const
                ).map(([k, label]) => (
                  <button key={k} type="button" aria-pressed={style === k} onClick={() => setStyle(k)} className="tv-chip tv-focus">
                    {label}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
        </div>
      </section>

      {/* Results */}
      <section aria-label="Tours" className="mx-auto max-w-6xl px-4 pb-28 pt-8 sm:px-6 md:pb-24 md:pt-12">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3 md:mb-6">
          <p aria-live="polite" className="font-display text-3xl">
            {list.length === 0 ? "No tours match" : list.length === 1 ? "One journey" : `${list.length} journeys`}
          </p>
          <label className="flex items-center gap-2 text-sm text-felt/70">
            Sort by
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as "price" | "days")}
              className="tv-focus min-h-11 rounded-full border border-felt/25 bg-transparent px-3 text-felt"
            >
              <option value="price">Lowest price</option>
              <option value="days">Shortest first</option>
            </select>
          </label>
        </div>
        {list.length ? (
          <div className="grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 lg:gap-6">
            {list.map((t, i) => (
              <TourCard key={t.slug} t={t} i={i} />
            ))}
          </div>
        ) : (
          <div className="tv-panel tv-stitch mx-auto max-w-xl p-8 text-center sm:p-10">
            <p className="font-display text-3xl leading-tight">Nothing runs then, but we can plan it with you.</p>
            <p className="mt-3 text-felt/70">Private trips can start on any date in season. Tell us what you would love to see.</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <WhatsAppButton label="Ask on WhatsApp" />
              <button type="button" onClick={reset} className="tv-btn tv-btn--line tv-focus">
                Clear choices
              </button>
            </div>
          </div>
        )}
      </section>
    </>
  );
}

const isLove = (v: string | null): v is Love => v === "mountains" || v === "nature" || v === "culture";

/** Reads ?love= and restarts the finder whenever it changes (e.g. header link back to /tours). */
export function FinderFromUrl() {
  const v = useSearchParams().get("love");
  const love = isLove(v) ? v : null;
  return <Finder key={love ?? "all"} initialLove={love} />;
}
