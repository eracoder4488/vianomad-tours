/**
 * Chapter registry and the Chapter II state machine (V0.5).
 *
 * Each chapter owns one gesture (principle from the primary reference):
 *   I  Awakening — hold to fly (lib/interaction.ts)
 *   II The Jailoo — drag to clear the mist (below)
 * Chapters III–V are not built; they are listed so navigation shows the
 * journey's length, and are disabled ("coming soon"). No invented titles.
 */

export type ChapterId = 1 | 2 | 3 | 4 | 5;

export interface ChapterInfo {
  id: ChapterId;
  numeral: string;
  /** Only built chapters have a title. */
  title: string | null;
  built: boolean;
}

export const CHAPTERS: ChapterInfo[] = [
  { id: 1, numeral: "I", title: "Awakening", built: true },
  { id: 2, numeral: "II", title: "The Jailoo", built: true },
  { id: 3, numeral: "III", title: null, built: false },
  { id: 4, numeral: "IV", title: null, built: false },
  { id: 5, numeral: "V", title: null, built: false },
];

/** Fraction of the mist that must be cleared by dragging before it dissolves on its own. */
export const MIST_CLEAR_THRESHOLD = 0.35;

export type MistPhase = "off" | "entering" | "misty" | "revealing" | "arrived";

export interface MistState {
  phase: MistPhase;
  /** 0..1, how much of the mist the visitor has cleared by hand. */
  cleared: number;
  storyOpen: boolean;
}

export type MistEvent =
  | { type: "ENTER" } // start the transition into Chapter II
  | { type: "ENTERED" } // mist fully covers the new scene
  | { type: "PROGRESS"; cleared: number }
  | { type: "CLEAR" } // keyboard / button / poster tap: clear without dragging
  | { type: "REVEALED" }
  | { type: "LEAVE" } // back to Chapter I
  | { type: "OPEN_STORY" }
  | { type: "CLOSE_STORY" };

export const initialMistState: MistState = { phase: "off", cleared: 0, storyOpen: false };

export function mistReducer(s: MistState, e: MistEvent): MistState {
  switch (e.type) {
    case "ENTER":
      return s.phase === "off" ? { phase: "entering", cleared: 0, storyOpen: false } : s;
    case "ENTERED":
      return s.phase === "entering" ? { ...s, phase: "misty" } : s;
    case "PROGRESS": {
      if (s.phase !== "misty") return s;
      const cleared = Math.max(s.cleared, Math.min(1, Math.max(0, e.cleared)));
      return cleared >= MIST_CLEAR_THRESHOLD ? { ...s, cleared, phase: "revealing" } : { ...s, cleared };
    }
    case "CLEAR":
      return s.phase === "misty" || s.phase === "entering" ? { ...s, phase: "revealing" } : s;
    case "REVEALED":
      return s.phase === "revealing" ? { ...s, phase: "arrived" } : s;
    case "LEAVE":
      return initialMistState;
    case "OPEN_STORY":
      return s.phase === "arrived" ? { ...s, storyOpen: true } : s;
    case "CLOSE_STORY":
      return { ...s, storyOpen: false };
  }
}
