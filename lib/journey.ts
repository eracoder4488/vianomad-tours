/**
 * Scroll journey timeline (approved mockup 2026-12-13). Positions are in
 * "screens": 1 = one viewport height of scroll. The render loop samples the
 * timeline every frame and writes the result into the Director's pose.
 *
 * Scenes: 0 Kel-Suu opening · 2 jailoo · 3 Kel-Suu arch · 4 yurt · 5 tunduk.
 * A scene only changes between twin keys at the same position, and every
 * twin sits at full cover (clouds = 1 or dark = 1), so a cut is never seen.
 */
import type { Love } from "./tours";

export interface JourneyKey {
  at: number;
  scene: number;
  dolly: number;
  lift: number;
  fov: number;
  clouds: number;
  /** Dusk overlay 0..1. */
  dark: number;
  /** Night-sky overlay 0..1. */
  night: number;
}

const K = (at: number, scene: number, dolly: number, clouds = 0, dark = 0, night = 0, lift = 0, fov = 1): JourneyKey => ({
  at,
  scene,
  dolly,
  clouds,
  dark,
  night,
  lift,
  fov,
});

/** Twin keys are this close; the gap is never visible. */
const CUT = 0.0001;

export interface JourneyChapter {
  id: string;
  n: string;
  name: string;
  at: number;
  /** Timeline position where the chapter's content ends and its transition begins. */
  restEnd: number;
  love: Love | null;
}

export const CHAPTERS: JourneyChapter[] = [
  { id: "mountains", n: "I", name: "Mountains", at: 0, restEnd: 2.6, love: "mountains" },
  { id: "nature", n: "II", name: "Nature", at: 4, restEnd: 6.6, love: "nature" },
  { id: "wonders", n: "III", name: "Hidden Wonders", at: 8, restEnd: 10.6, love: "mountains" },
  { id: "culture", n: "IV", name: "Culture", at: 12, restEnd: 14.6, love: "culture" },
  { id: "invitation", n: "V", name: "Invitation", at: 16.4, restEnd: 20.5, love: null },
];

export const TOTAL_SCREENS = 20.5;

export const KEYS: JourneyKey[] = [
  // I Mountains: slow drift, then dive into the clouds after the eagle.
  K(0, 0, 1),
  K(2.6, 0, 0.92),
  K(3.3, 0, 0.52, 1, 0, 0, 0.05, 0.9),
  K(3.3 + CUT, 2, 0.62, 1, 0, 0, 0.04, 0.92),
  K(4, 2, 1),
  // II Nature: mist rolls in; the hidden lake waits behind it.
  K(6.6, 2, 0.97),
  K(7.3, 2, 0.86, 1, 0, 0, 0.02, 0.95),
  K(7.3 + CUT, 3, 0.9, 1, 0, 0, 0.01, 0.97),
  K(8, 3, 1),
  // III Hidden Wonders: dusk falls; we step into a yurt.
  K(10.6, 3, 0.98),
  K(11.3, 3, 0.55, 0, 1),
  K(11.3 + CUT, 4, 0.7, 0, 1),
  K(12, 4, 1),
  // IV Culture: look up through the tunduk into the night.
  K(14.6, 4, 0.97),
  K(15, 4, 0.8, 0, 1),
  K(15 + CUT, 5, 1, 0, 1),
  K(15.3, 5, 0.95),
  K(16.2, 5, 0.32, 0, 0, 1),
  K(TOTAL_SCREENS, 5, 0.32, 0, 0, 1),
];

const smoothstep = (t: number) => t * t * (3 - 2 * t);

/** Pose at scroll position `y` (screens). Clamped to the timeline. */
export function sampleJourney(y: number, keys: JourneyKey[] = KEYS): JourneyKey {
  if (!(y > keys[0].at)) return { ...keys[0], at: Math.max(0, y || 0) };
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (y < b.at) {
      const t = smoothstep((y - a.at) / (b.at - a.at));
      const L = (x: number, z: number) => x + (z - x) * t;
      return {
        at: y,
        scene: a.scene,
        dolly: L(a.dolly, b.dolly),
        lift: L(a.lift, b.lift),
        fov: L(a.fov, b.fov),
        clouds: L(a.clouds, b.clouds),
        dark: L(a.dark, b.dark),
        night: L(a.night, b.night),
      };
    }
  }
  return { ...keys[keys.length - 1], at: y };
}

/**
 * Reduced motion: no camera travel, clouds or zoom. Scenes still change at the
 * same points, through the dusk overlay only (a plain crossfade to dark and back).
 */
export function sampleJourneyReduced(y: number): JourneyKey {
  const k = sampleJourney(y);
  const cuts = KEYS.filter((x, i) => i > 0 && KEYS[i - 1].scene !== x.scene).map((x) => x.at);
  const fade = Math.max(0, ...cuts.map((c) => 1 - Math.abs(y - c) / 0.35));
  return { ...k, dolly: 1, lift: 0, fov: 1, clouds: 0, dark: Math.min(1, fade), night: k.night };
}

/** Index of the chapter the reader is in (switches half a screen early). */
export function chapterAt(y: number) {
  let c = 0;
  CHAPTERS.forEach((ch, i) => {
    if (y >= ch.at - 0.5) c = i;
  });
  return c;
}

/** 0..1 progress of `y` through [a, b]. */
export const progress = (y: number, a: number, b: number) => Math.max(0, Math.min(1, (y - a) / (b - a)));

/**
 * Scroll ↔ timeline mapping. Chapter content flows normally (so it never
 * overlaps on any screen), and the page measures where each chapter starts and
 * where its content ends. Anchors are [scrollY px, timeline] pairs, ascending;
 * between anchors the mapping is linear, so each transition plays over its own
 * spacer whatever the content height is.
 */
export type Anchor = [px: number, t: number];

export function scrollToTimeline(px: number, anchors: Anchor[]): number {
  if (!anchors.length) return 0;
  if (px <= anchors[0][0]) return anchors[0][1];
  for (let i = 1; i < anchors.length; i++) {
    const [p1, t1] = anchors[i];
    if (px <= p1) {
      const [p0, t0] = anchors[i - 1];
      return p1 === p0 ? t1 : t0 + ((px - p0) / (p1 - p0)) * (t1 - t0);
    }
  }
  return anchors[anchors.length - 1][1];
}

export function timelineToScroll(t: number, anchors: Anchor[]): number {
  if (!anchors.length) return 0;
  if (t <= anchors[0][1]) return anchors[0][0];
  for (let i = 1; i < anchors.length; i++) {
    const [p1, t1] = anchors[i];
    if (t <= t1) {
      const [p0, t0] = anchors[i - 1];
      return t1 === t0 ? p1 : p0 + ((t - t0) / (t1 - t0)) * (p1 - p0);
    }
  }
  return anchors[anchors.length - 1][0];
}

/** Transition spacer after each chapter's content, in screens (same pace as the timeline). */
export const transitionScreens = (i: number) => (i < CHAPTERS.length - 1 ? CHAPTERS[i + 1].at - CHAPTERS[i].restEnd : 0);
