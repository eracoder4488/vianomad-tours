import { expect, test } from "@playwright/test";

test.describe("light journey (/light)", () => {
  test("photo hero, five chapters on paper, tours and plan", async ({ page }) => {
    const bad: string[] = [];
    page.on("pageerror", (e) => bad.push(e.message));
    page.on("response", (r) => r.status() >= 400 && bad.push(`${r.status()} ${r.url()}`));
    await page.goto("/light");
    await expect(page.getByRole("heading", { level: 1, name: "Beyond the known." })).toBeVisible();
    await expect(page.getByRole("link", { name: "Explore tours" }).first()).toHaveAttribute("href", "/tours");
    await expect(page.locator("[data-chapter]")).toHaveCount(5);
    for (const t of ["Above 3,000 metres", "Summer on the jailoo", "The hidden lake", "A guest in the yurt", "The sky is open"]) {
      await expect(page.getByRole("heading", { level: 2, name: t })).toBeAttached();
    }
    await page.getByRole("link", { name: "Plan your journey" }).click();
    await expect(page.locator("#plan")).toBeInViewport();
    await page.getByRole("button", { name: "Culture" }).click();
    await expect(page.locator("#invitation").getByRole("link", { name: /A nomad summer/ })).toBeVisible();
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await expect(page.locator("img").first()).toBeVisible();
    const broken = await page.evaluate(() => [...document.images].filter((i) => i.complete && i.loading !== "lazy" && i.naturalWidth === 0).map((i) => i.currentSrc));
    expect(broken).toEqual([]);
    expect(bad).toEqual([]);
  });

  test("fits a 320 px phone and the header turns to paper after the photo", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto("/light");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    const header = page.locator("header");
    await expect(header).not.toHaveClass(/bg-\[#ebe5d9\]/);
    await page.evaluate(() => scrollTo(0, innerHeight));
    await expect(header).toHaveClass(/bg-\[#ebe5d9\]/);
  });

  test("reduced motion: the hero photo stays still", async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: "reduce" });
    const page = await ctx.newPage();
    await page.goto("/light");
    const before = await page.locator("section[aria-label] img").evaluate((i) => getComputedStyle(i).transform);
    await page.evaluate(() => scrollTo(0, innerHeight * 0.4));
    await page.waitForTimeout(200);
    expect(await page.locator("section[aria-label] img").evaluate((i) => getComputedStyle(i).transform)).toBe(before);
    await ctx.close();
  });
});
