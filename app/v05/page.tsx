import type { Metadata } from "next";
import Link from "next/link";
import { Experience } from "@/experience/Experience";
import { readFileSync } from "node:fs";
import path from "node:path";
import media from "@/lib/generated/media.json";
import type { MediaManifest } from "@/lib/media";
import { withBase } from "@/lib/asset";

/**
 * MEDIA_SET=<name> (build-time, local only) swaps in lib/generated/media.<name>.json,
 * produced by `pnpm assets:build --set <name>`. Used to preview user-supplied photos
 * that are not licensed for publication; the default set stays the licensed one.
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

export const metadata: Metadata = { title: "V0.5 chapters (previous prototype) — viaNomad.Tours", robots: { index: false, follow: false } };

export default function V05() {
  return (
    <main>
      <Experience media={m} />
      {/* Server-rendered context below the stage: readable without JS, WebGL or media. */}
      <section id="after" className="mx-auto max-w-3xl px-5 py-20 md:px-10 md:py-28">
        <p className="vn-eyebrow text-gold-light">Prototype V0.4 · Chapter I of V</p>
        <h2 className="mt-4 font-display text-4xl leading-tight md:text-5xl">An opening chapter, not yet the full journey.</h2>
        <p className="mt-6 max-w-prose leading-relaxed text-felt/85">
          Hold the button to follow the wind from the mountains into a valley. The two photographs are real places in Kyrgyzstan,
          credited below; the cut between them is artistic, not a continuous flight. Further chapters, tours and enquiries come later.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/tours" className="vn-focus vn-btn vn-btn--primary">Explore tours</Link>
          <a href="#experience" className="vn-focus vn-btn vn-btn--ghost">Back to the journey</a>
        </div>
        <h3 className="mt-16 vn-eyebrow text-felt/70">Photography</h3>
        <ul className="mt-4 space-y-3 text-sm leading-relaxed text-felt/80">
          {[m.scenes.mountain, m.scenes.valley].map((s) => (
            <li key={s.id}>
              <strong className="font-medium text-felt">{s.location}</strong> — {s.credit}{" "}
              {s.sourceUrl && (
                <a href={s.sourceUrl} className="vn-focus underline underline-offset-2" target="_blank" rel="noreferrer">source</a>
              )}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
