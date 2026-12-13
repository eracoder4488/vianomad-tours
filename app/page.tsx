import Link from "next/link";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Journey, type JourneyMedia } from "@/experience/journey/Journey";
import media from "@/lib/generated/media.json";
import journey from "@/lib/generated/media.journey.json";
import type { MediaManifest, SceneMedia } from "@/lib/media";
import { PHOTOS } from "@/lib/tours";
import { withBase } from "@/lib/asset";

/**
 * MEDIA_SET=<name> (build-time, local only) swaps in lib/generated/media.<name>.json,
 * produced by `pnpm assets:build --set <name>`. The default set is the licensed one.
 */
function loadMedia(): MediaManifest {
  const set = process.env.MEDIA_SET;
  if (set && /^[a-z0-9-]+$/.test(set)) {
    const file = path.join(process.cwd(), "lib", "generated", `media.${set}.json`);
    return JSON.parse(readFileSync(file, "utf8")) as MediaManifest;
  }
  return media as unknown as MediaManifest;
}

const m = withBase(loadMedia());
const j = withBase(journey.scenes) as unknown as JourneyMedia & Record<string, SceneMedia>;

export default function Home() {
  const stage: SceneMedia[] = [m.scenes.mountain, m.scenes.jailoo, j["kelsuu-arch"], j.yurt, j.tunduk].filter(Boolean) as SceneMedia[];
  const key = (u: string) => decodeURIComponent(u).replaceAll(" ", "_");
  const seen = new Set(stage.map((s) => key(s.sourceUrl)));
  const cards = Object.values(PHOTOS).filter((p) => !seen.has(key(p.source)) && (seen.add(key(p.source)), true));
  return (
    <main className="bg-[#0e1c16]">
      <Journey media={m} journey={j} />
      {/* Server-rendered context after the journey: readable without JS, WebGL or media. */}
      <section id="after" className="relative z-20 mx-auto max-w-3xl px-5 py-20 md:px-10 md:py-28">
        <p className="vn-eyebrow text-gold-light">Prototype · five chapters</p>
        <h2 className="mt-4 font-display text-4xl leading-tight md:text-5xl">Every photograph is a real place in Kyrgyzstan.</h2>
        <p className="mt-6 max-w-prose leading-relaxed text-felt/85">
          The transitions between chapters — the clouds, the mist, the dusk and the night sky — are artistic, not a continuous
          flight. Tours, prices and dates shown here are examples until real itineraries are published; nothing can be booked
          or sent from this prototype.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/tours" className="vn-focus vn-btn vn-btn--primary">Explore tours</Link>
          <a href="#experience" className="vn-focus vn-btn vn-btn--ghost">Back to the journey</a>
        </div>
        <h3 className="mt-16 vn-eyebrow text-felt/70">Photography</h3>
        <ul className="mt-4 space-y-3 text-sm leading-relaxed text-felt/80">
          {stage.map((s) => (
            <li key={s.id}>
              <strong className="font-medium text-felt">{s.location}</strong> — {s.credit}{" "}
              {s.sourceUrl && (
                <a href={s.sourceUrl} className="vn-focus underline underline-offset-2" target="_blank" rel="noreferrer">source</a>
              )}
            </li>
          ))}
          {cards.map((p) => (
            <li key={p.src}>
              <strong className="font-medium text-felt">{p.place}</strong> — {p.credit}{" "}
              <a href={p.source} className="vn-focus underline underline-offset-2" target="_blank" rel="noreferrer">source</a>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-xs text-felt/60">Depth for the 3D effect is estimated by a model (Depth Anything V2 Small), not measured. Music and sound are synthesized in your browser as placeholders; no recorded or licensed music is used yet.</p>
      </section>
    </main>
  );
}
