/**
 * Centralised timing and camera tracks (docs/CINEMATIC_CAMERA.md,
 * docs/ANIMATION_SYSTEM.md). Values are design targets, not measurements.
 *
 * Camera units: `dolly` is the camera distance as a fraction of the "rest"
 * distance at which the photo plane exactly covers the viewport (plus
 * margin). 1 = rest, smaller = closer. `lift` / `pan` are offsets in plane
 * heights / widths. `clouds` is cloud-occlusion coverage 0..1.
 */
import { asset } from "./asset";

export const TIMING = {
  holdMs: 1300, // spec: 1.2–1.5 s
  holdCancelMs: 450,
  flightS: 4.2, // spec: 3–5 s
  cutAt: 0.5, // fraction of flight where the scene swaps behind clouds
  arrivalSettleS: 1.6,
  reducedMotionFadeMs: 350,
  posterFadeMs: 900,
  /** Extra time after flightS before a stalled flight is forced to arrival. */
  flightWatchdogMs: 4000,
  /** Chapter II: valley → mist (s), and mist dissolving after enough is cleared (s). */
  mistEnterS: 1.8,
  mistRevealS: 2.6,
} as const;

export interface RigPose {
  dolly: number;
  lift: number;
  pan: number;
  fovScale: number;
  clouds: number;
  /** 0 = mountain, 1 = valley (Chapter I), 2 = jailoo (Chapter II). Swaps only at full occlusion. */
  scene: number;
}

export const POSES = {
  ready: { dolly: 1, lift: 0, pan: 0, fovScale: 1, clouds: 0, scene: 0 },
  holdEnd: { dolly: 0.86, lift: 0.01, pan: 0, fovScale: 0.97, clouds: 0.18, scene: 0 },
  cutOut: { dolly: 0.52, lift: 0.05, pan: 0.015, fovScale: 0.9, clouds: 1, scene: 0 },
  cutIn: { dolly: 0.62, lift: 0.04, pan: -0.02, fovScale: 0.92, clouds: 1, scene: 1 },
  arrived: { dolly: 1, lift: 0, pan: 0, fovScale: 1, clouds: 0, scene: 1 },
  // Chapter II: the valley fills with mist, the jailoo waits behind it.
  mistOut: { dolly: 0.84, lift: 0.02, pan: 0, fovScale: 0.95, clouds: 1, scene: 1 },
  mistIn: { dolly: 0.9, lift: 0.01, pan: 0, fovScale: 0.97, clouds: 1, scene: 2 },
  pasture: { dolly: 1, lift: 0, pan: 0, fovScale: 1, clouds: 0, scene: 2 },
} satisfies Record<string, RigPose>;

/** Idle drift amplitudes (fractions of plane size); disabled for reduced motion. */
export const DRIFT = { pan: 0.006, lift: 0.004, periodS: 14 } as const;

/** Bounded look-around from drag (fraction of plane). Kept inside the cover margin. */
export const LOOK = { maxPan: 0.035, maxLift: 0.02, ease: 0.06 } as const;

/** Extra plane size beyond exact cover, so drift/look/dolly never expose an edge. */
export const COVER_MARGIN = 1.14;

/** Depth displacement as a fraction of plane height (clamped to limit stretching). */
export const DEPTH_SCALE = { desktop: 0.12, mobile: 0.1 } as const;

/**
 * The eagle guide (docs/EAGLE_ANIMATION.md). Distances in world units from
 * the camera; sizes as wingspan fractions of the visible frame at `distance`.
 * Model is UNLICENSED and local-only (gitignored); absence is handled.
 */
export const EAGLE = {
  url: asset("/media/eagle/eagle.glb"),
  distance: 6.5,
  recede: 9,
  orbitS: 26,
  skyY: 0.5,
  skyYPortrait: 0.27,
  /** Exit point after the cut (screen coords; |x| > 1 is off-frame). */
  exitX: 1.45,
  exitY: 0.5,
  spanOfHeight: 0.13,
  spanOfWidth: 0.2,
} as const;
