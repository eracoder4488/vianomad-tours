import { describe, expect, it } from "vitest";
import { CHAPTERS, MIST_CLEAR_THRESHOLD, initialMistState, mistReducer, type MistEvent, type MistState } from "@/lib/chapters";

const run = (events: MistEvent[], from: MistState = initialMistState) => events.reduce(mistReducer, from);

describe("chapter registry", () => {
  it("lists five chapters; only I and II are built and titled", () => {
    expect(CHAPTERS.map((c) => c.numeral)).toEqual(["I", "II", "III", "IV", "V"]);
    expect(CHAPTERS.filter((c) => c.built).map((c) => c.id)).toEqual([1, 2]);
    expect(CHAPTERS.filter((c) => !c.built).every((c) => c.title === null)).toBe(true);
  });
});

describe("Chapter II mist state machine", () => {
  it("enters, then waits for the mist to cover the scene", () => {
    expect(run([{ type: "ENTER" }]).phase).toBe("entering");
    expect(run([{ type: "ENTER" }, { type: "ENTERED" }]).phase).toBe("misty");
  });

  it("ignores progress until misty, and progress never goes backwards", () => {
    expect(run([{ type: "ENTER" }, { type: "PROGRESS", cleared: 0.3 }]).cleared).toBe(0);
    const s = run([{ type: "ENTER" }, { type: "ENTERED" }, { type: "PROGRESS", cleared: 0.2 }, { type: "PROGRESS", cleared: 0.1 }]);
    expect(s.cleared).toBe(0.2);
    expect(s.phase).toBe("misty");
  });

  it("reveals once enough mist is cleared by hand", () => {
    const s = run([{ type: "ENTER" }, { type: "ENTERED" }, { type: "PROGRESS", cleared: MIST_CLEAR_THRESHOLD }]);
    expect(s.phase).toBe("revealing");
    expect(mistReducer(s, { type: "REVEALED" }).phase).toBe("arrived");
  });

  it("CLEAR works without dragging (keyboard, poster route), even mid-transition", () => {
    expect(run([{ type: "ENTER" }, { type: "ENTERED" }, { type: "CLEAR" }]).phase).toBe("revealing");
    expect(run([{ type: "ENTER" }, { type: "CLEAR" }]).phase).toBe("revealing");
    expect(run([{ type: "CLEAR" }]).phase).toBe("off");
  });

  it("story opens only on arrival; LEAVE resets everything", () => {
    const arrived = run([{ type: "ENTER" }, { type: "CLEAR" }, { type: "REVEALED" }]);
    expect(mistReducer(run([{ type: "ENTER" }]), { type: "OPEN_STORY" }).storyOpen).toBe(false);
    const open = mistReducer(arrived, { type: "OPEN_STORY" });
    expect(open.storyOpen).toBe(true);
    expect(mistReducer(open, { type: "LEAVE" })).toEqual(initialMistState);
  });

  it("ENTER is ignored once already in Chapter II", () => {
    const misty = run([{ type: "ENTER" }, { type: "ENTERED" }, { type: "PROGRESS", cleared: 0.2 }]);
    expect(mistReducer(misty, { type: "ENTER" })).toBe(misty);
  });
});
