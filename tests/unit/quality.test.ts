import { describe, expect, it } from "vitest";
import { QualityController, initialQuality } from "@/lib/quality";

const feed = (q: QualityController, ms: number, seconds: number) => {
  const changes: number[] = [];
  for (let t = 0; t < seconds * 1000; t += ms) {
    const c = q.sample(ms);
    if (c !== null) changes.push(c);
  }
  return changes;
};

describe("adaptive quality", () => {
  it("starts conservatively on small screens", () => {
    expect(initialQuality({ devicePixelRatio: 3, shortSide: 390 }).startDpr).toBe(1.25);
    expect(initialQuality({ devicePixelRatio: 1, shortSide: 390 }).startDpr).toBe(1);
    expect(initialQuality({ devicePixelRatio: 2, shortSide: 390, saveData: true }).startDpr).toBe(1);
  });

  it("drops DPR after sustained slow frames, not a single spike", () => {
    const q = new QualityController(initialQuality({ devicePixelRatio: 2, shortSide: 900 }));
    expect(q.sample(200)).toBeNull();
    expect(feed(q, 33, 1.1)).toEqual([]);
    expect(feed(q, 33, 1.1)).toEqual([1.25]);
  });

  it("raises DPR only after a longer fast run and respects the cap", () => {
    const q = new QualityController(initialQuality({ devicePixelRatio: 2, shortSide: 900 }));
    expect(feed(q, 8, 3.2)).toEqual([]);
    expect(feed(q, 8, 1.2)).toEqual([1.75]);
    feed(q, 8, 20);
    expect(q.dpr).toBe(2);
  });

  it("ignores tab-switch gaps", () => {
    const q = new QualityController(initialQuality({ devicePixelRatio: 2, shortSide: 900 }));
    expect(q.sample(5000)).toBeNull();
    expect(q.history).toEqual([]);
  });
});
