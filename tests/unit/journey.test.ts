import { describe, expect, it } from "vitest";
import { CHAPTERS, KEYS, TOTAL_SCREENS, chapterAt, progress, sampleJourney, sampleJourneyReduced } from "@/lib/journey";

describe("journey timeline", () => {
  it("keys are ordered and end at the last screen", () => {
    for (let i = 1; i < KEYS.length; i++) expect(KEYS[i].at).toBeGreaterThan(KEYS[i - 1].at);
    expect(KEYS.at(-1)!.at).toBe(TOTAL_SCREENS);
  });

  it("every scene change happens at full cover (clouds or dusk)", () => {
    for (let i = 1; i < KEYS.length; i++) {
      const [a, b] = [KEYS[i - 1], KEYS[i]];
      if (a.scene === b.scene) continue;
      expect(b.at - a.at).toBeLessThan(0.001);
      expect(Math.max(a.clouds, a.dark), `cut at ${a.at}`).toBe(1);
      expect(Math.max(b.clouds, b.dark), `cut at ${b.at}`).toBe(1);
    }
  });

  it("visits each scene in chapter order", () => {
    const seen = [...new Set(KEYS.map((k) => k.scene))];
    expect(seen).toEqual([0, 2, 3, 4, 5]);
  });

  it("samples are clamped and continuous", () => {
    expect(sampleJourney(-5).dolly).toBe(1);
    expect(sampleJourney(Number.NaN).scene).toBe(0);
    expect(sampleJourney(999).scene).toBe(5);
    let prev = sampleJourney(0);
    for (let y = 0.01; y < TOTAL_SCREENS; y += 0.01) {
      const k = sampleJourney(y);
      if (k.scene === prev.scene) expect(Math.abs(k.dolly - prev.dolly)).toBeLessThan(0.05);
      prev = k;
    }
  });

  it("reduced motion keeps the camera still and fades at each cut", () => {
    for (let y = 0; y < TOTAL_SCREENS; y += 0.1) {
      const k = sampleJourneyReduced(y);
      expect(k.dolly).toBe(1);
      expect(k.clouds).toBe(0);
      expect(k.scene).toBe(sampleJourney(y).scene);
    }
    expect(sampleJourneyReduced(3.3).dark).toBeCloseTo(1, 2);
    expect(sampleJourneyReduced(1).dark).toBe(0);
  });

  it("chapters switch half a screen early", () => {
    expect(chapterAt(0)).toBe(0);
    expect(chapterAt(3.49)).toBe(0);
    expect(chapterAt(3.5)).toBe(1);
    expect(chapterAt(TOTAL_SCREENS)).toBe(CHAPTERS.length - 1);
  });

  it("progress clamps to 0..1", () => {
    expect(progress(0, 1, 2)).toBe(0);
    expect(progress(1.5, 1, 2)).toBe(0.5);
    expect(progress(3, 1, 2)).toBe(1);
  });
});
