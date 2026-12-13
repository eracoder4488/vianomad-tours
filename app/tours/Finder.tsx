"use client";

import { useMemo, useState } from "react";
import { MONTHS, TOURS, fromPrice, type Love } from "@/lib/tours";
import { TourCard, WhatsAppButton } from "@/components/tours";

type Len = "any" | "short" | "mid" | "long";
const LENS: { k: Len; label: string; ok: (d: number) => boolean }[] = [
  { k: "any", label: "Any length", ok: () => true },
  { k: "short", label: "3–5 days", ok: (d) => d <= 5 },
  { k: "mid", label: "6–8 days", ok: (d) => d >= 6 && d <= 8 },
  { k: "long", label: "9+ days", ok: (d) => d >= 9 },
];

function Chip(p: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={p.on}
      onClick={p.onClick}
      className={`vn-focus min-h-11 shrink-0 rounded-full border px-4 text-sm transition-colors ${p.on ? "border-felt bg-felt text-forest" : "border-felt/30 text-felt/85 hover:border-felt/70"}`}
    >
      {p.children}
    </button>
  );
}

export function Finder({ initialLove }: { initialLove: Love | null }) {
  const [month, setMonth] = useState<number | null>(null);
  const [len, setLen] = useState<Len>("any");
  const [love, setLove] = useState<Love | null>(initialLove);
  const [type, setType] = useState<"any" | "Group" | "Private">("any");
  const [sort, setSort] = useState<"price" | "days">("price");

  const list = useMemo(() => {
    const ok = TOURS.filter(
      (t) =>
        (month === null || t.months.includes(month)) &&
        LENS.find((l) => l.k === len)!.ok(t.days) &&
        (love === null || t.loves.includes(love)) &&
        (type === "any" || t.types.includes(type)),
    );
    return ok.sort((a, b) => (sort === "price" ? fromPrice(a) - fromPrice(b) : a.days - b.days));
  }, [month, len, love, type, sort]);

  return (
    <>
      {/* Finder: three questions */}
      <section className="border-b border-felt/10 bg-[#13241c]">
        <div className="mx-auto max-w-6xl space-y-5 px-5 py-8 md:px-10">
          <div>
            <p className="vn-eyebrow mb-2 text-gold-light">1 · When?</p>
            <div className="-mx-5 flex gap-2 overflow-x-auto px-5 md:mx-0 md:flex-wrap md:px-0">
              <Chip on={month === null} onClick={() => setMonth(null)}>Any month</Chip>
              {MONTHS.map((m, i) => (
                <Chip key={m} on={month === i + 1} onClick={() => setMonth(i + 1)}>{m}</Chip>
              ))}
            </div>
          </div>
          <div className="grid gap-5 md:grid-cols-3">
            <div>
              <p className="vn-eyebrow mb-2 text-gold-light">2 · How long?</p>
              <div className="flex flex-wrap gap-2">
                {LENS.map((l) => (
                  <Chip key={l.k} on={len === l.k} onClick={() => setLen(l.k)}>{l.label}</Chip>
                ))}
              </div>
            </div>
            <div>
              <p className="vn-eyebrow mb-2 text-gold-light">3 · What do you love?</p>
              <div className="flex flex-wrap gap-2">
                <Chip on={love === null} onClick={() => setLove(null)}>All</Chip>
                {(["mountains", "nature", "culture"] as Love[]).map((l) => (
                  <Chip key={l} on={love === l} onClick={() => setLove(l)}>{l[0].toUpperCase() + l.slice(1)}</Chip>
                ))}
              </div>
            </div>
            <div>
              <p className="vn-eyebrow mb-2 text-felt/60">Travel style</p>
              <div className="flex flex-wrap gap-2">
                {(["any", "Group", "Private"] as const).map((t) => (
                  <Chip key={t} on={type === t} onClick={() => setType(t)}>{t === "any" ? "Group or private" : t}</Chip>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Results */}
      <section className="mx-auto max-w-6xl px-5 py-10 md:px-10">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-felt/70" aria-live="polite">
            <span className="font-display text-2xl text-felt">{list.length}</span> {list.length === 1 ? "tour" : "tours"} match
          </p>
          <label className="flex items-center gap-2 text-sm text-felt/70">
            Sort
            <select value={sort} onChange={(e) => setSort(e.target.value as "price" | "days")} className="vn-focus min-h-10 rounded-sm border border-felt/25 bg-forest px-2 text-felt">
              <option value="price">Lowest price</option>
              <option value="days">Shortest</option>
            </select>
          </label>
        </div>
        {list.length ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((t) => (
              <TourCard key={t.slug} t={t} />
            ))}
          </div>
        ) : (
          <div className="rounded-md border border-felt/15 p-8 text-center">
            <p className="font-display text-2xl">No tour fits exactly — we can make one.</p>
            <p className="mt-2 text-felt/70">Private journeys run on any date in season.</p>
            <div className="mt-5 flex justify-center gap-3">
              <WhatsAppButton label="Ask on WhatsApp" />
            </div>
          </div>
        )}
      </section>
    </>
  );
}
