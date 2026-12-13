import { describe, expect, it } from "vitest";
import { chapterReducer as r, initialChapterState as init, type ChapterEvent, type ChapterState } from "@/lib/interaction";

const run = (events: ChapterEvent[], s: ChapterState = init) => events.reduce(r, s);
const ready = run([{ type: "ASSET_READY" }]);

describe("chapter state machine", () => {
  it("loads into ready on the WebGL renderer", () => {
    expect(ready).toMatchObject({ phase: "ready", renderer: "webgl" });
  });

  it("hold → complete → fly → arrive", () => {
    const s = run([{ type: "PRESS" }, { type: "HOLD_COMPLETE" }, { type: "FLIGHT_END" }], ready);
    expect(s.phase).toBe("arrived");
  });

  it("early release and pointercancel return to ready", () => {
    expect(run([{ type: "PRESS" }, { type: "RELEASE" }], ready).phase).toBe("ready");
    expect(run([{ type: "PRESS" }, { type: "CANCEL" }], ready).phase).toBe("ready");
  });

  it("controls work before WebGL is ready", () => {
    const s = run([{ type: "PRESS" }, { type: "ASSET_READY" }]);
    expect(s).toMatchObject({ phase: "holding", renderer: "webgl" });
    expect(run([{ type: "ACTIVATE" }]).phase).toBe("flying");
  });

  it("keyboard activation needs no hold", () => {
    expect(run([{ type: "ACTIVATE" }], ready).phase).toBe("flying");
  });

  it("ignores hold completion that arrives after cancel", () => {
    expect(run([{ type: "PRESS" }, { type: "CANCEL" }, { type: "HOLD_COMPLETE" }], ready).phase).toBe("ready");
  });

  it("skip works from loading, ready, holding and flying", () => {
    expect(run([{ type: "SKIP" }], ready).phase).toBe("arrived");
    expect(run([{ type: "PRESS" }, { type: "SKIP" }], ready).phase).toBe("arrived");
    expect(run([{ type: "ACTIVATE" }, { type: "SKIP" }], ready).phase).toBe("arrived");
    expect(run([{ type: "SKIP" }]).phase).toBe("arrived");
  });

  it("replay returns to ready and closes the story", () => {
    const s = run([{ type: "SKIP" }, { type: "OPEN_STORY" }, { type: "REPLAY" }], ready);
    expect(s).toMatchObject({ phase: "ready", storyOpen: false });
  });

  it("story only opens on arrival", () => {
    expect(run([{ type: "OPEN_STORY" }], ready).storyOpen).toBe(false);
    expect(run([{ type: "SKIP" }, { type: "OPEN_STORY" }], ready).storyOpen).toBe(true);
  });

  it("context loss mid-flight resolves to arrival on the poster renderer", () => {
    const s = run([{ type: "ACTIVATE" }, { type: "CONTEXT_LOST" }], ready);
    expect(s).toMatchObject({ phase: "arrived", renderer: "poster", fallbackReason: "context-lost" });
  });

  it("asset failure during loading still yields a usable ready state", () => {
    const s = run([{ type: "ASSET_FAILED" }]);
    expect(s).toMatchObject({ phase: "ready", renderer: "poster", fallbackReason: "asset-failed" });
    expect(run([{ type: "ACTIVATE" }, { type: "FLIGHT_END" }], s).phase).toBe("arrived");
  });

  it("a late ASSET_READY does not override poster mode", () => {
    const s = run([{ type: "POSTER_MODE", reason: "reduced-motion" }, { type: "ASSET_READY" }]);
    expect(s.renderer).toBe("poster");
  });

  it("retry after context loss returns to pending; reduced motion cannot be retried away", () => {
    const lost = run([{ type: "CONTEXT_LOST" }], ready);
    expect(r(lost, { type: "RETRY_WEBGL" })).toMatchObject({ renderer: "pending", fallbackReason: null, phase: "ready" });
    const rm = run([{ type: "POSTER_MODE", reason: "reduced-motion" }, { type: "RETRY_WEBGL" }]);
    expect(rm.renderer).toBe("poster");
  });
});
