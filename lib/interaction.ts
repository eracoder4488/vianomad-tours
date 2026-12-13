/**
 * Chapter I interaction state machine (docs/INTERACTION_ENGINE.md).
 *
 * Pure and framework-free so it can be unit tested. The "fallback" state from
 * the spec is modelled as `renderer: "poster"` rather than a dead-end state:
 * the journey (ready → arrived, skip, replay) must stay usable without WebGL.
 * "tours" is a real route (/tours), not an in-page state.
 */

export type Phase = "loading" | "ready" | "holding" | "flying" | "arrived";
export type Renderer = "pending" | "webgl" | "poster";

export interface ChapterState {
  phase: Phase;
  renderer: Renderer;
  /** Why we are on the poster renderer, for reporting and the UI notice. */
  fallbackReason: null | "no-webgl" | "context-lost" | "asset-failed" | "reduced-motion";
  storyOpen: boolean;
}

export type ChapterEvent =
  | { type: "ASSET_READY" }
  | { type: "ASSET_FAILED" }
  | { type: "POSTER_MODE"; reason: NonNullable<ChapterState["fallbackReason"]> }
  | { type: "PRESS" }
  | { type: "RELEASE" } // released before the hold completed
  | { type: "CANCEL" } // pointercancel, visibility loss, blur
  | { type: "HOLD_COMPLETE" }
  | { type: "ACTIVATE" } // keyboard / double-tap / reduced-motion: no hold needed
  | { type: "FLIGHT_END" }
  | { type: "SKIP" }
  | { type: "REPLAY" }
  | { type: "CONTEXT_LOST" }
  | { type: "RETRY_WEBGL" }
  | { type: "OPEN_STORY" }
  | { type: "CLOSE_STORY" };

export const initialChapterState: ChapterState = {
  phase: "loading",
  renderer: "pending",
  fallbackReason: null,
  storyOpen: false,
};

const toPoster = (
  s: ChapterState,
  reason: NonNullable<ChapterState["fallbackReason"]>,
): ChapterState => ({
  ...s,
  renderer: "poster",
  fallbackReason: reason,
  // An interrupted hold or flight resolves to a stable, readable state.
  phase: s.phase === "flying" ? "arrived" : s.phase === "arrived" ? "arrived" : "ready",
});

export function chapterReducer(s: ChapterState, e: ChapterEvent): ChapterState {
  switch (e.type) {
    case "ASSET_READY":
      if (s.renderer === "poster") return s;
      return { ...s, renderer: "webgl", phase: s.phase === "loading" ? "ready" : s.phase };
    case "ASSET_FAILED":
      return toPoster(s, "asset-failed");
    case "POSTER_MODE":
      return toPoster(s, e.reason);
    case "CONTEXT_LOST":
      return s.renderer === "webgl" ? toPoster(s, "context-lost") : s;

    case "RETRY_WEBGL":
      // Only recoverable failures may retry; reduced motion is a user choice.
      return s.renderer === "poster" && s.fallbackReason !== "reduced-motion" && s.fallbackReason !== "no-webgl"
        ? { ...s, renderer: "pending", fallbackReason: null }
        : s;

    // Controls are live from first paint: interacting while WebGL is still
    // loading simply uses the poster path for that flight.
    case "PRESS":
      // Poster mode has no camera to advance; the hold ring still works and
      // completes into a crossfade, so the control is never dead.
      return (s.phase === "ready" || s.phase === "loading") && !s.storyOpen ? { ...s, phase: "holding" } : s;
    case "RELEASE":
    case "CANCEL":
      return s.phase === "holding" ? { ...s, phase: "ready" } : s;
    case "HOLD_COMPLETE":
      return s.phase === "holding" ? { ...s, phase: "flying" } : s;
    case "ACTIVATE":
      return s.phase === "ready" || s.phase === "loading" || s.phase === "holding" ? { ...s, phase: "flying" } : s;
    case "FLIGHT_END":
      return s.phase === "flying" ? { ...s, phase: "arrived" } : s;
    case "SKIP":
      return s.phase !== "arrived" ? { ...s, phase: "arrived" }
        : s;
    case "REPLAY":
      return s.phase === "arrived" ? { ...s, phase: "ready", storyOpen: false } : s;

    case "OPEN_STORY":
      return s.phase === "arrived" ? { ...s, storyOpen: true } : s;
    case "CLOSE_STORY":
      return { ...s, storyOpen: false };
  }
}
