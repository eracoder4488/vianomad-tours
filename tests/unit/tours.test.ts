import { describe, expect, it } from "vitest";
import { PHOTOS, TOURS, fromPrice, pricePerPerson, routeLine, toursFor } from "@/lib/tours";

describe("tours", () => {
  it("every tour uses a credited, located photo", () => {
    const srcs = new Set(Object.values(PHOTOS).map((p) => p.src));
    for (const t of TOURS) {
      expect(srcs.has(t.img), t.slug).toBe(true);
      for (const s of t.route) expect(srcs.has(s.img), `${t.slug}/${s.place}`).toBe(true);
    }
    for (const p of Object.values(PHOTOS)) {
      expect(p.credit).toMatch(/CC|CC0/);
      expect(p.source).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    }
  });

  it("day plans match tour length", () => {
    for (const t of TOURS) expect(t.dayPlan).toHaveLength(t.days);
  });

  it("price per person falls with group size and caps at 6", () => {
    const t = TOURS[0];
    expect(pricePerPerson(t, "high", "standard", 1)).toBeGreaterThan(pricePerPerson(t, "high", "standard", 4));
    expect(pricePerPerson(t, "high", "standard", 12)).toBe(pricePerPerson(t, "high", "standard", 6));
    expect(pricePerPerson(t, "high", "standard", 0)).toBe(pricePerPerson(t, "high", "standard", 1));
    expect(pricePerPerson(t, "shoulder", "standard", 2)).toBeLessThan(pricePerPerson(t, "high", "standard", 2));
    expect(pricePerPerson(t, "high", "comfort", 2)).toBeGreaterThan(pricePerPerson(t, "high", "standard", 2));
  });

  it("from-price is the lowest price", () => {
    for (const t of TOURS) {
      const all = [...t.prices.high.standard, ...t.prices.shoulder.standard];
      expect(fromPrice(t)).toBe(Math.min(...all));
    }
  });

  it("route line drops repeated places but keeps the return", () => {
    expect(routeLine(TOURS[0])).toBe("Bishkek → Kel-Suu → Tash Rabat → Song-Kul → Bishkek");
  });

  it("each chapter theme has tours", () => {
    for (const l of ["mountains", "nature", "culture"] as const) expect(toursFor(l).length).toBeGreaterThan(0);
  });
});
