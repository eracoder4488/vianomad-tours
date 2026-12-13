"use client";

import { useState } from "react";
import { pricePerPerson, type Tour } from "@/lib/tours";
import { WhatsAppButton } from "@/components/tours";

/** Group rate: 4-person standard price for the departure's season (Jul–Aug high, otherwise shoulder). */
const groupPrice = (t: Tour, start?: string) => {
  const m = start ? Number(start.slice(5, 7)) : 7;
  return pricePerPerson(t, m === 7 || m === 8 ? "high" : "shoulder", "standard", 4);
};

const fmt = (iso: string) => new Date(iso + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export function Calculator({ t }: { t: Tour }) {
  const [mode, setMode] = useState<"Group" | "Private">(t.types.includes("Group") ? "Group" : "Private");
  const [dep, setDep] = useState(0);
  const [season, setSeason] = useState<"high" | "shoulder">("high");
  const [people, setPeople] = useState(2);
  const [hotel, setHotel] = useState<"standard" | "comfort">("standard");

  const [asked, setAsked] = useState(false);
  const pp = pricePerPerson(t, season, hotel, people);
  const total = pp * people;

  return (
    <div id="plan" className="rounded-md border border-felt/15 bg-[#17291f] p-5 md:p-6">
      <p className="vn-eyebrow text-gold-light">Price & dates</p>

      {t.types.length > 1 && (
        <div className="mt-4 grid grid-cols-2 rounded-full border border-felt/20 p-1 text-sm">
          {t.types.map((m) => (
            <button key={m} type="button" onClick={() => setMode(m)} aria-pressed={mode === m} className={`vn-focus min-h-10 rounded-full ${mode === m ? "bg-felt text-forest" : "text-felt/80"}`}>
              {m === "Group" ? "Join a group" : "Private trip"}
            </button>
          ))}
        </div>
      )}

      {mode === "Group" && t.departures.length > 0 ? (
        <fieldset className="mt-5">
          <legend className="mb-2 text-sm text-felt/70">Group departures</legend>
          <ul className="space-y-2">
            {t.departures.map((d, i) => (
              <li key={d.start}>
                <label className={`flex min-h-12 cursor-pointer items-center justify-between rounded-sm border px-3 text-sm ${dep === i ? "border-gold-light bg-gold/10" : "border-felt/15"}`}>
                  <span className="flex items-center gap-3">
                    <input type="radio" name="dep" checked={dep === i} onChange={() => setDep(i)} className="accent-[var(--color-gold-light)]" />
                    {fmt(d.start)}
                  </span>
                  <span className={d.left <= 3 ? "text-gold-light" : "text-felt/60"}>{d.left <= 3 ? `Only ${d.left} places left` : `${d.left} places left`}</span>
                </label>
              </li>
            ))}
          </ul>
          <p className="mt-4 flex items-baseline justify-between border-t border-felt/10 pt-4">
            <span className="text-sm text-felt/70">Per person, shared room</span>
            <span className="font-display text-3xl">${groupPrice(t, t.departures[dep]?.start)}</span>
          </p>
        </fieldset>
      ) : (
        <div className="mt-5 space-y-4 text-sm">
          <label className="block">
            <span className="mb-1.5 block text-felt/70">When</span>
            <select value={season} onChange={(e) => setSeason(e.target.value as "high" | "shoulder")} className="vn-focus min-h-11 w-full rounded-sm border border-felt/25 bg-forest px-3">
              <option value="high">Jul–Aug · high season</option>
              <option value="shoulder">Jun / Sep · shoulder season</option>
            </select>
          </label>
          <div>
            <span className="mb-1.5 block text-felt/70">Travellers</span>
            <div className="flex items-center gap-3">
              <button type="button" onClick={() => setPeople(Math.max(1, people - 1))} className="vn-focus h-11 w-11 rounded-full border border-felt/30" aria-label="Fewer">−</button>
              <span className="w-8 text-center font-display text-2xl" aria-live="polite">{people}</span>
              <button type="button" onClick={() => setPeople(Math.min(12, people + 1))} className="vn-focus h-11 w-11 rounded-full border border-felt/30" aria-label="More">+</button>
              <span className="text-xs text-felt/55">bigger group = lower price each</span>
            </div>
          </div>
          <div>
            <span className="mb-1.5 block text-felt/70">Stay</span>
            <div className="grid grid-cols-2 gap-2">
              {(["standard", "comfort"] as const).map((h) => (
                <button key={h} type="button" onClick={() => setHotel(h)} aria-pressed={hotel === h} className={`vn-focus min-h-11 rounded-sm border ${hotel === h ? "border-gold-light bg-gold/10" : "border-felt/20"}`}>
                  {h === "standard" ? "Standard" : "Comfort"}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-end justify-between border-t border-felt/10 pt-4">
            <div>
              <p className="text-felt/70">Per person</p>
              <p className="text-xs text-felt/50">Total ${total.toLocaleString()} for {people}</p>
            </div>
            <p className="font-display text-4xl">${pp}</p>
          </div>
        </div>
      )}

      <p className="mt-2 text-right text-[0.65rem] tracking-wider text-gold-light">EXAMPLE PRICES</p>
      <div className="mt-4 grid gap-2">
        <button type="button" onClick={() => setAsked(true)} className="vn-focus vn-btn vn-btn--primary justify-center">
          Plan your journey
        </button>
        {asked && (
          <p role="status" className="text-sm text-gold-light">
            Enquiries are not open yet in this prototype. Nothing has been sent.
          </p>
        )}
        <WhatsAppButton label="Ask on WhatsApp" className="justify-center" />
      </div>
      <p className="mt-3 text-xs leading-relaxed text-felt/55">No payment here. A real person replies and confirms everything with you before anything is booked.</p>
    </div>
  );
}
