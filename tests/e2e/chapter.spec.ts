import { expect, test, type Page } from "@playwright/test";

const VIEWPORTS = [
  { name: "320x568", width: 320, height: 568 },
  { name: "390x844", width: 390, height: 844 },
  { name: "768x1024", width: 768, height: 1024 },
  { name: "1440x900", width: 1440, height: 900 },
  { name: "844x390-landscape", width: 844, height: 390 },
];

const stage = (p: Page) => p.locator("#experience");
const hold = (p: Page) => p.getByRole("button", { name: /Begin flight/ });
const phase = (p: Page) => stage(p).getAttribute("data-phase");

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  return errors;
}

async function settle(page: Page, opts: { enter?: boolean } = { enter: true }) {
  // Wait until the renderer is decided (WebGL ready or poster fallback).
  await expect(stage(page)).not.toHaveAttribute("data-renderer", "pending", { timeout: 30_000 });
  if (opts.enter) await passGate(page);
}

const gate = (p: Page) => p.getByRole("region", { name: "Welcome" });

/** Pass the entry gate silently (sound is covered by its own test). */
async function passGate(page: Page) {
  const silent = page.getByRole("button", { name: "Enter without sound" });
  if (await gate(page).isVisible()) {
    await silent.click({ timeout: 15_000 });
    await expect(gate(page)).toBeHidden();
  }
}

for (const vp of VIEWPORTS) {
  test.describe(`viewport ${vp.name}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    test("first paint, layout and full journey", async ({ page }, info) => {
      const errors = watchErrors(page);
      await page.goto("/");
      await expect(gate(page)).toBeVisible();
      await expect(page.getByRole("link", { name: /tours/i }).first()).toBeVisible(); // header reachable above the gate
      await settle(page, { enter: false });
      await page.screenshot({ path: `test-results/screens/${vp.name}-0-gate.png` });
      await passGate(page);
      await expect(page.getByRole("heading", { level: 1, name: "Beyond the known." })).toBeVisible();
      await expect(page.locator("picture img").first()).toBeVisible();
      await expect(page.getByRole("link", { name: /tours/i }).first()).toBeVisible();

      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, "horizontal overflow").toBeLessThanOrEqual(0);

      await settle(page);
      const shot = (n: string) => page.screenshot({ path: `test-results/screens/${info.project.name}-${vp.name}-${n}.png` });
      await page.waitForTimeout(800);
      await shot("1-ready");

      // Hold: press, partial progress, screenshot, release early → cancel.
      const box = (await hold(page).boundingBox())!;
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      // Early release cancels (released well before the 1.3 s hold completes).
      await page.mouse.down();
      await expect(stage(page)).toHaveAttribute("data-phase", "holding");
      await page.waitForTimeout(250);
      await page.mouse.up();
      await expect(stage(page)).toHaveAttribute("data-phase", "ready");
      expect(await page.evaluate(() => (window as unknown as { __vianomad: { state: { phase: string } } }).__vianomad.state.phase)).toBe("ready");
      await page.waitForTimeout(700); // let the camera glide back

      // Full hold → flight → arrival (screenshot taken mid-hold; it may finish the hold).
      await page.mouse.down();
      await expect(stage(page)).toHaveAttribute("data-phase", "holding");
      await page.waitForTimeout(550);
      await shot("2-holding");
      await expect(stage(page)).toHaveAttribute("data-phase", "flying", { timeout: 5_000 });
      await page.mouse.up();
      await page.waitForTimeout(1800);
      await shot("3-flight");
      await expect(stage(page)).toHaveAttribute("data-phase", "arrived", { timeout: 10_000 });
      await page.waitForTimeout(1200);
      await shot("4-arrival");
      await expect(page.getByRole("heading", { level: 2 }).first()).toBeVisible();

      // Story panel opens, Escape closes and returns focus.
      await page.getByRole("button", { name: "Story & credits" }).click();
      await expect(page.locator("#vn-story")).toBeVisible();
      await shot("5-story");
      await page.keyboard.press("Escape");
      await expect(page.locator("#vn-story")).toBeHidden();
      await expect(page.getByRole("button", { name: "Story & credits" })).toBeFocused();

      // Replay returns to the opening.
      await page.getByRole("button", { name: "Replay" }).click();
      await expect(stage(page)).toHaveAttribute("data-phase", "ready");
      expect(errors, "uncaught errors").toEqual([]);
    });
  });
}

test.describe("controls", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("keyboard activation without holding", async ({ page }) => {
    await page.goto("/");
    await settle(page);
    await hold(page).focus();
    await page.keyboard.press("Enter");
    await expect(stage(page)).toHaveAttribute("data-phase", /flying|arrived/);
    await expect(stage(page)).toHaveAttribute("data-phase", "arrived", { timeout: 10_000 });
  });

  test("eagle guide loads after first paint and never blocks the journey", async ({ page }) => {
    await page.goto("/");
    await settle(page);
    test.skip((await stage(page).getAttribute("data-renderer")) !== "webgl", "eagle is WebGL-only");
    // The model is local-only (gitignored, UNLICENSED); a clone without it must still work.
    const status = await page
      .waitForFunction(() => {
        const s = (window as unknown as { __vianomad?: { eagle?: string } }).__vianomad?.eagle;
        return s === "loaded" || s === "failed" ? s : false;
      }, null, { timeout: 30_000 })
      .then((h) => h.jsonValue());
    expect(["loaded", "failed"]).toContain(status);
    await hold(page).focus();
    await page.keyboard.press("Enter");
    await expect(stage(page)).toHaveAttribute("data-phase", "arrived", { timeout: 10_000 });
  });

  test("missing eagle model is harmless", async ({ page }) => {
    await page.route("**/media/eagle/**", (r) => r.abort());
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/");
    await settle(page);
    await hold(page).focus();
    await page.keyboard.press("Enter");
    await expect(stage(page)).toHaveAttribute("data-phase", "arrived", { timeout: 10_000 });
    expect(errors).toEqual([]);
  });

  test("skip during flight and from the opening", async ({ page }) => {
    await page.goto("/");
    await settle(page);
    await hold(page).focus();
    await page.keyboard.press("Enter");
    await page.getByRole("button", { name: "Skip" }).click();
    await expect(stage(page)).toHaveAttribute("data-phase", "arrived");
    await page.getByRole("button", { name: "Replay" }).click();
    await page.getByRole("button", { name: "Skip" }).click();
    await expect(stage(page)).toHaveAttribute("data-phase", "arrived");
  });

  test("tours exit works", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: /Explore tours/ }).first().click();
    await expect(page).toHaveURL(/\/tours$/);
    await expect(page.getByRole("heading", { level: 1, name: "Explore tours" })).toBeVisible();
    await expect(page.getByText(/placeholder for the tour catalogue/)).toBeVisible();
  });

  test("audio starts only after a gesture", async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __audioCtx: number; AudioContext: typeof AudioContext };
      w.__audioCtx = 0;
      const Orig = w.AudioContext;
      w.AudioContext = class extends Orig {
        constructor(...a: ConstructorParameters<typeof AudioContext>) {
          super(...a);
          w.__audioCtx++;
        }
      } as typeof AudioContext;
    });
    await page.goto("/");
    await settle(page);
    await hold(page).focus();
    await page.keyboard.press("Enter");
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => (window as unknown as { __audioCtx: number }).__audioCtx)).toBe(0);
    const sound = page.getByRole("button", { name: /Sound/ });
    await sound.click();
    await expect(sound).toHaveAttribute("aria-pressed", /true|false/);
    expect(await page.evaluate(() => (window as unknown as { __audioCtx: number }).__audioCtx)).toBe(1);
  });

  test("entry gate: Enter key on the page does not fly; entering with sound starts audio; reload skips the gate", async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __audioCtx: number };
      w.__audioCtx = 0;
      const Orig = window.AudioContext;
      window.AudioContext = class extends Orig {
        constructor(...a: ConstructorParameters<typeof AudioContext>) {
          super(...a);
          w.__audioCtx++;
        }
      } as typeof AudioContext;
    });
    await page.goto("/");
    await settle(page, { enter: false });
    await expect(gate(page)).toBeVisible();
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.keyboard.press("Enter");
    await page.waitForTimeout(400);
    await expect(stage(page)).not.toHaveAttribute("data-phase", /flying|arrived/);
    expect(await page.evaluate(() => (window as unknown as { __audioCtx: number }).__audioCtx)).toBe(0);

    await page.getByRole("button", { name: "Enter", exact: true }).click();
    await expect(gate(page)).toBeHidden();
    await expect(page.getByRole("button", { name: /Sound/ })).toHaveAttribute("aria-pressed", /true|false/);
    expect(await page.evaluate(() => (window as unknown as { __audioCtx: number }).__audioCtx)).toBe(1);
    await expect(hold(page)).toBeVisible();

    await page.reload();
    await expect(stage(page)).toBeVisible();
    await expect(gate(page)).toBeHidden();
    await expect(hold(page)).toBeVisible();
  });

  test("without JavaScript the gate is hidden and the photo and copy show", async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto("/");
    await expect(gate(page)).toBeHidden();
    await expect(page.getByRole("heading", { level: 1, name: "Beyond the known." })).toBeVisible();
    await expect(page.locator("picture img").first()).toBeVisible();
    await ctx.close();
  });

  test("resize mid-flight still resolves", async ({ page }) => {
    await page.goto("/");
    await settle(page);
    await hold(page).focus();
    await page.keyboard.press("Enter");
    await page.waitForTimeout(700);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(700);
    await page.setViewportSize({ width: 1024, height: 768 });
    await expect(stage(page)).toHaveAttribute("data-phase", "arrived", { timeout: 10_000 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

test.describe("fallbacks", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("reduced motion uses the static route", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(stage(page)).toHaveAttribute("data-renderer", "poster");
    await expect(stage(page)).toHaveAttribute("data-fallback", "reduced-motion");
    await expect(page.locator("canvas")).toHaveCount(0);
    await passGate(page);
    await hold(page).focus();
    await page.keyboard.press("Enter");
    await expect(stage(page)).toHaveAttribute("data-phase", "arrived", { timeout: 3_000 });
    await page.screenshot({ path: `test-results/screens/${test.info().project.name}-reduced-motion-arrival.png` });
  });

  test("no WebGL keeps the journey usable", async ({ page }) => {
    const errors = watchErrors(page);
    await page.addInitScript(() => {
      const orig = HTMLCanvasElement.prototype.getContext;
      // @ts-expect-error test override
      HTMLCanvasElement.prototype.getContext = function (type: string, ...rest: unknown[]) {
        if (/webgl/.test(type)) return null;
        return (orig as (...a: unknown[]) => unknown).call(this, type, ...rest);
      };
    });
    await page.goto("/");
    await expect(stage(page)).toHaveAttribute("data-fallback", "no-webgl");
    await passGate(page);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await hold(page).focus();
    await page.keyboard.press("Enter");
    await expect(stage(page)).toHaveAttribute("data-phase", "arrived", { timeout: 8_000 });
    expect(errors).toEqual([]);
  });

  test("failed scene textures fall back with retry", async ({ page }) => {
    await page.route(/-tex-\d+\.webp$/, (r) => r.abort());
    await page.goto("/");
    await expect(stage(page)).toHaveAttribute("data-fallback", "asset-failed", { timeout: 30_000 });
    await expect(page.getByRole("button", { name: "Retry" })).toBeVisible();
    await passGate(page);
    await page.getByRole("button", { name: "Skip" }).click();
    await expect(stage(page)).toHaveAttribute("data-phase", "arrived");
  });
});

test.describe("chapter II — the jailoo", () => {
  const mist = (p: Page) => stage(p);

  async function toChapter2(page: Page) {
    await page.goto("/");
    await settle(page);
    await page.getByRole("button", { name: "Skip" }).click();
    await page.getByRole("button", { name: /Continue to Chapter II/ }).click();
    await expect(mist(page)).toHaveAttribute("data-chapter", "2");
  }

  for (const vp of [
    { name: "desktop", width: 1440, height: 900 },
    { name: "phone", width: 390, height: 844 },
  ]) {
    test(`${vp.name}: drag clears the mist, arrival, back to chapter I`, async ({ page }) => {
      test.setTimeout(90_000);
      const errors = watchErrors(page);
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await toChapter2(page);
      const renderer = await stage(page).getAttribute("data-renderer");
      await expect(mist(page)).toHaveAttribute("data-mist", "misty", { timeout: 20_000 });
      if (renderer === "webgl") {
        const W = vp.width, H = vp.height;
        await page.mouse.move(W * 0.12, H * 0.2);
        await page.mouse.down();
        for (let row = 0; row < 6 && (await mist(page).getAttribute("data-mist")) === "misty"; row++) {
          const y = H * (0.18 + row * 0.13);
          for (let i = 0; i <= 12; i++) await page.mouse.move(W * (row % 2 ? 0.88 - 0.064 * i : 0.12 + 0.064 * i), y, { steps: 2 });
        }
        await page.mouse.up();
      } else {
        await page.getByRole("button", { name: "Clear the mist" }).click();
      }
      await expect(mist(page)).toHaveAttribute("data-mist", "arrived", { timeout: 20_000 });
      await expect(page.getByRole("heading", { level: 2, name: /Song-Kul/ })).toBeVisible();
      await page.screenshot({ path: `test-results/screens/${vp.name}-ch2-arrival.png` });
      await page.getByRole("button", { name: "Chapter I" }).click();
      await expect(mist(page)).toHaveAttribute("data-chapter", "1");
      await expect(stage(page)).toHaveAttribute("data-phase", "ready");
      expect(errors).toEqual([]);
    });
  }

  test("keyboard: Clear the mist button reveals without dragging", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await toChapter2(page);
    const btn = page.getByRole("button", { name: "Clear the mist" });
    await btn.focus();
    await page.keyboard.press("Enter");
    await expect(mist(page)).toHaveAttribute("data-mist", "arrived", { timeout: 20_000 });
  });

  test("chapter menu: II reachable, III–V disabled, Escape closes", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await settle(page);
    const trigger = page.getByRole("button", { name: /Chapters: chapter 1 of 5/ });
    await trigger.click();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByRole("button", { name: /Coming soon/ })).toHaveCount(3);
    for (const b of await page.getByRole("button", { name: /Coming soon/ }).all()) await expect(b).toBeDisabled();
    await page.keyboard.press("Escape");
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await trigger.click();
    await page.getByRole("button", { name: /The Jailoo/ }).click();
    await expect(mist(page)).toHaveAttribute("data-chapter", "2");
    await expect(page.getByRole("button", { name: /Chapters: chapter 2 of 5/ })).toBeVisible();
  });

  test("reduced motion: chapter II resolves without animation", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await passGate(page);
    await page.getByRole("button", { name: "Skip" }).click();
    await page.getByRole("button", { name: /Continue to Chapter II/ }).click();
    await expect(mist(page)).toHaveAttribute("data-mist", "arrived", { timeout: 5_000 });
  });
});
