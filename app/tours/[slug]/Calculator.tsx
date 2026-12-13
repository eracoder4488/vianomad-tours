"use client";

import { useState } from "react";
import { ExampleTag, WhatsAppButton } from "@/components/tours";
import { pricePerPerson, type Tour } from "@/lib/tours";

const fmt = (iso: string) => new Date(iso + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "long" });
const seasonOfDate = (iso: string) => (["07", "08"].includes(iso.slice(5, 7)) ? "high" : "shoulder");

export function Calculator({ t }: { t: Tour }) {
  const canGroup = t.types.includes("Group") && t.departures.length > 0;
  const [mode, setMode] = useState<"Group" | "Private">(canGroup ? "Group" : "Private");
  const [dep, setDep] = useState(0);
  const [season, setSeason] = useState<"high" | "shoulder">("high");
  const [people, setPeople] = useState(2);
  const [stay, setStay] = useState<"standard" | "comfort">("standard");
  const [asked, setAsked] = useState(false);

  const d = t.departures[dep];
  const pp = mode === "Group" && d ? pricePerPerson(t, seasonOfDate(d.start), "standard", 4) : pricePerPerson(t, season, stay, people);

  return (
    <div id="plan" className="tv-panel tv-stitch scroll-mt-24 p-5 sm:p-7">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-[1.75rem] leading-none">Price and dates</h2>
        <ExampleTag />
      </div>

      {canGroup && t.types.includes("Private") && (
        <div role="group" aria-label="How to travel" className="mt-5 grid grid-cols-2 gap-1 rounded-full bg-felt/[0.08] p-1 text-sm">
          {(["Group", "Private"] as const).map((m) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={`tv-focus min-h-10 rounded-full transition-colors ${mode === m ? "bg-felt text-forest" : ""}`}>
              {m === "Group" ? "Join a small group" : "Private trip"}
            </button>
          ))}
        </div>
      )}

      {mode === "Group" && canGroup ? (
        <fieldset className="mt-5">
          <legend className="mb-2 text-sm font-semibold">Choose a departure</legend>
          <ul className="space-y-2">
            {t.departures.map((x, i) => (
              <li key={x.start}>
                <label className={`flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-2xl border px-4 text-sm transition-colors ${dep === i ? "border-felt bg-felt/[0.05]" : "border-felt/15"}`}>
                  <span className="flex items-center gap-3">
                    <input type="radio" name="dep" checked={dep === i} onChange={() => setDep(i)} className="accent-[#d9b27c]" />
                    <span className="font-medium">{fmt(x.start)}</span>
                  </span>
                  {x.left <= 3 ? <span className="tv-patch !py-0.5 !text-[0.7rem]">{x.left} places left</span> : <span className="text-felt/60">{x.left} places left</span>}
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      ) : (
        <div className="mt-5 space-y-5 text-sm">
          <fieldset>
            <legend className="mb-2 font-semibold">When</legend>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ["high", "July or August"],
                  ["shoulder", "June or September"],
                ] as const
              ).map(([k, label]) => (
                <button key={k} type="button" aria-pressed={season === k} onClick={() => setSeason(k)} className="tv-chip tv-focus !rounded-2xl !px-3">
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
          <div>
            <p className="mb-2 font-semibold" id="tv-people">Travellers</p>
            <div className="flex items-center gap-3" aria-labelledby="tv-people">
              <button type="button" onClick={() => setPeople(Math.max(1, people - 1))} className="tv-focus grid h-11 w-11 place-items-center rounded-full border border-felt/30 text-lg" aria-label="Fewer travellers">
                −
              </button>
              <span className="w-8 text-center font-display text-3xl" aria-live="polite">
                {people}
              </span>
              <button type="button" onClick={() => setPeople(Math.min(12, people + 1))} className="tv-focus grid h-11 w-11 place-items-center rounded-full border border-felt/30 text-lg" aria-label="More travellers">
                +
              </button>
              <span className="text-xs text-felt/60">More travellers, lower price each</span>
            </div>
          </div>
          <fieldset>
            <legend className="mb-2 font-semibold">Where you sleep</legend>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ["standard", "Guesthouses"],
                  ["comfort", "Best available"],
                ] as const
              ).map(([k, label]) => (
                <button key={k} type="button" aria-pressed={stay === k} onClick={() => setStay(k)} className="tv-chip tv-focus !rounded-2xl !px-3">
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
        </div>
      )}

      <div className="mt-6 flex items-end justify-between border-t border-dashed border-gold-light/60 pt-5">
        <div className="text-sm text-felt/65">
          <p>per person</p>
          {mode === "Private" && <p className="text-xs">${(pp * people).toLocaleString("en-US")} for {people}</p>}
        </div>
        <p data-price className="font-display text-5xl leading-none">${pp.toLocaleString("en-US")}</p>
      </div>

      <div className="mt-6 grid gap-2">
        <button type="button" onClick={() => setAsked(true)} className="tv-btn tv-btn--felt tv-focus">
          Plan your journey
        </button>
        <WhatsAppButton label="Ask on WhatsApp" className="justify-center" />
        {asked && (
          <p role="status" className="text-center text-sm text-gold-light">
            Enquiries are not open yet in this prototype. Nothing has been sent.
          </p>
        )}
      </div>
      <p className="mt-4 text-center text-xs leading-relaxed text-felt/60">No payment here. A real person replies and confirms everything with you first.</p>
    </div>
  );
}
