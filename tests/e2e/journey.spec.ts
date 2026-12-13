import { expect, test, type Page } from "@playwright/test";

const VIEWPORTS = [
  { name: "320x568", width: 320, height: 568 },
  { name: "390x844", width: 390, height: 844 },
  { name: "1440x900", width: 1440, height: 900 },
  { name: "844x390-landscape", width: 844, height: 390 },
];

const journey = (p: Page) => p.locator("#experience");

// Live Song-Kul weather is a third-party call: stub it so tests are deterministic and offline.
test.beforeEach(async ({ page }) => {
  await page.route("https://api.open-meteo.com/**", (r) =>
    r.fulfill({ json: { current: { time: "2026-12-13T14:05", temperature_2m: -9.4, is_day: 1 } } }),
  );
});

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  return errors;
}

/** Scroll into a chapter section (`screens` viewport heights past its start) and let the eased state follow. */
async function toChapter(page: Page, id: string, screens = 1) {
  await page.evaluate(
    ([i, s]) => {
      const el = document.getElementById(i as string)!;
      window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY + (s as number) * window.innerHeight);
    },
    [id, screens],
  );
  await page.waitForTimeout(1200);
}

for (const vp of VIEWPORTS) {
  test.describe(`journey ${vp.name}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    test("opens, scrolls through five chapters, no overflow or errors", async ({ page }, info) => {
      const errors = watchErrors(page);
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 1, name: "Beyond the known." })).toBeVisible();
      await expect(page.getByRole("link", { name: "Explore tours" }).first()).toBeVisible();
      await expect(page.getByRole("button", { name: "Plan your journey" })).toBeVisible();
      await expect(page.getByText(/TOURS, PRICES AND DATES ARE EXAMPLES/)).toBeVisible();
      await expect(page.getByText("Right now at Song-Kul · 14:05 · -9°C · daylight")).toBeVisible();
      await expect(journey(page)).not.toHaveAttribute("data-journey-gl", "pending");

      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, "horizontal overflow").toBeLessThanOrEqual(0);

      const stops: [string, RegExp][] = [
        ["mountains", /Above 3,000 metres/],
        ["nature", /Summer on the jailoo/],
        ["wonders", /The hidden lake/],
        ["culture", /A guest in the yurt/],
        ["invitation", /The sky is open/],
      ];
      for (const [id, title] of stops) {
        await toChapter(page, id, 1.2);
        await expect(journey(page)).toHaveAttribute("data-journey-chapter", id);
        await expect(page.getByRole("heading", { name: title })).toBeAttached();
        await page.screenshot({ path: `test-results/screens/journey-${info.project.name}-${vp.name}-${id}.png` });
      }
      await expect(page.getByText("Boarding pass")).toBeVisible();
      expect(errors).toEqual([]);
    });
  });
}

test.describe("journey on phones", () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true });

  test("header fits and no chapter content overlaps", async ({ page }) => {
    await page.goto("/");
    const header = await page.locator("#experience header").evaluate((h) => h.scrollWidth - h.clientWidth);
    expect(header, "header overflow").toBeLessThanOrEqual(0);
    // Every block in every chapter sits below the one before it.
    const overlaps = await page.evaluate(() => {
      const bad: string[] = [];
      document.querySelectorAll("[data-chapter]").forEach((sec) => {
        const kids = [...sec.children].filter((k) => (k as HTMLElement).offsetHeight > 0);
        for (let i = 1; i < kids.length; i++) {
          const a = kids[i - 1].getBoundingClientRect();
          const b = kids[i].getBoundingClientRect();
          if (b.top < a.bottom - 1) bad.push(`${sec.id}#${i}`);
        }
      });
      return bad;
    });
    expect(overlaps).toEqual([]);
  });

  test("chapter rail still reaches every chapter", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Chapter III: Hidden Wonders" }).click();
    await expect(journey(page)).toHaveAttribute("data-journey-chapter", "wonders", { timeout: 15_000 });
  });
});

test.describe("journey interactions", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("chapter rail jumps to a chapter", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Chapter IV: Culture" }).click();
    await expect(journey(page)).toHaveAttribute("data-journey-chapter", "culture", { timeout: 15_000 });
    await expect(page.getByRole("button", { name: "Chapter IV: Culture" })).toHaveAttribute("aria-current", "step");
  });

  test("tours-here sheet opens, lists tours for the chapter and closes with Escape", async ({ page }) => {
    await page.goto("/");
    await toChapter(page, "nature", 1);
    await page.getByRole("button", { name: /Tours here · Nature/ }).click();
    const sheet = page.getByRole("dialog", { name: "Tours · Nature" });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole("link", { name: /A nomad summer/ })).toBeVisible();
    await expect(page.getByRole("button", { name: "Close" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
  });

  test("tour card leads to a tour page with the example price calculator", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: /Lakes of the Tian Shan/ }).first().scrollIntoViewIfNeeded();
    await page.getByRole("link", { name: /Lakes of the Tian Shan/ }).first().click();
    await expect(page).toHaveURL(/\/tours\/high-lakes$/);
    await expect(page.getByRole("heading", { level: 1, name: "Lakes of the Tian Shan" })).toBeVisible();
    await expect(page.locator("#plan").getByText("example", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Private trip" }).click();
    const per = page.locator("#plan [data-price]");
    const two = await per.textContent();
    await page.getByRole("button", { name: "More travellers" }).click();
    await page.getByRole("button", { name: "More travellers" }).click();
    await expect(per).not.toHaveText(two ?? "");
    await page.getByRole("button", { name: "Plan your journey" }).click();
    await expect(page.getByRole("status")).toHaveText(/not open yet/);
  });

  test("tours finder filters and shows an empty state", async ({ page }) => {
    await page.goto("/tours?love=culture");
    await expect(page.getByRole("button", { name: /^Culture/ })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("link", { name: /A nomad summer/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Lakes of the Tian Shan/ })).toHaveCount(0);
    await page.getByRole("button", { name: "Jan", exact: true }).click();
    await expect(page.getByText("Nothing runs then, but we can plan it with you.")).toBeVisible();
    await page.getByRole("button", { name: "Clear choices" }).click();
    await expect(page.getByText("4 journeys")).toBeVisible();
  });

  test("without WebGL the chapters play as still photos", async ({ page }) => {
    await page.addInitScript(() => {
      const orig = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, id: string, ...a: unknown[]) {
        if (/webgl/.test(id)) return null;
        return (orig as (...x: unknown[]) => unknown).call(this, id, ...a);
      } as typeof orig;
    });
    await page.goto("/");
    await expect(journey(page)).toHaveAttribute("data-journey-gl", "off");
    await expect(page.locator('[data-still="0"]')).toHaveCSS("opacity", "1");
    await toChapter(page, "culture", 1);
    await expect(page.locator('[data-still="4"]')).toHaveCSS("opacity", "1", { timeout: 5_000 });
    await expect(page.locator('[data-still="0"]')).toHaveCSS("opacity", "0", { timeout: 5_000 });
  });

  test("without JavaScript the opening photo, title and credits show", async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "Beyond the known." })).toBeVisible();
    const img = page.locator('[data-still="0"]');
    await expect(img).toBeVisible();
    expect(await img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
    await expect(page.locator("#after").getByText(/Калачев Сергей/).first()).toBeAttached();
    await ctx.close();
  });

  test("the ending grows without covering the credits", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/");
    await page.getByRole("button", { name: /Culture/ }).last().scrollIntoViewIfNeeded();
    await page.getByRole("button", { name: /Culture/ }).last().click();
    const lastCard = page.locator("#plan a[href^='/tours/']").last();
    await expect(lastCard).toBeVisible();
    const cardBottom = await lastCard.evaluate((e) => e.getBoundingClientRect().bottom + window.scrollY);
    const afterTop = await page.locator("#after").evaluate((e) => e.getBoundingClientRect().top + window.scrollY);
    expect(cardBottom).toBeLessThanOrEqual(afterTop);
  });

  test("group price follows the departure season", async ({ page }) => {
    await page.goto("/tours/high-lakes");
    const price = page.locator("#plan [data-price]");
    const june = await price.textContent();
    await page.getByRole("radio").nth(1).check(); // July
    await expect(price).not.toHaveText(june ?? "");
  });

  test("reduced motion: camera stays still, no eagle, content still works", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.waitForTimeout(3000);
    expect(await page.evaluate(() => (window as unknown as { __vianomad?: { eagle?: string } }).__vianomad?.eagle)).toBeUndefined();
    await toChapter(page, "wonders", 1);
    await expect(journey(page)).toHaveAttribute("data-journey-chapter", "wonders");
    await expect(page.getByRole("heading", { name: "The hidden lake" })).toBeVisible();
  });

  test("sound is on by default and starts on the first tap, not before", async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __audio: number; AudioContext: typeof AudioContext };
      w.__audio = 0;
      const Orig = w.AudioContext;
      w.AudioContext = class extends Orig {
        constructor(...a: ConstructorParameters<typeof AudioContext>) {
          super(...a);
          w.__audio++;
        }
      };
    });
    await page.goto("/");
    const toggle = page.locator("[data-sound-toggle]");
    await expect(toggle).toHaveText("Tap for sound");
    await toChapter(page, "mountains", 2); // scrolling is not a gesture: still silent
    expect(await page.evaluate(() => (window as unknown as { __audio: number }).__audio)).toBe(0);
    await page.mouse.click(700, 300);
    await expect(toggle).toHaveText("Sound on");
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    expect(await page.evaluate(() => (window as unknown as { __audio: number }).__audio)).toBe(1);
  });

  test("turning sound off is remembered", async ({ page }) => {
    await page.goto("/");
    const toggle = page.locator("[data-sound-toggle]");
    await toggle.click();
    await expect(toggle).toHaveText("Sound on");
    await toggle.click();
    await expect(toggle).toHaveText("Sound off");
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await page.reload();
    await expect(toggle).toHaveText("Sound off");
    await page.mouse.click(700, 300);
    await page.waitForTimeout(500);
    await expect(toggle).toHaveText("Sound off");
  });

  test("photo credits are listed after the journey", async ({ page }) => {
    await page.goto("/");
    const credits = page.locator("#after");
    for (const who of ["Калачев Сергей", "Kondephy", "Thomas Depenbusch", "Ada Awa"]) {
      await expect(credits.getByText(new RegExp(who)).first()).toBeAttached();
    }
  });
});
