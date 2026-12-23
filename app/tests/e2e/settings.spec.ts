import { expect, test, type Page, type Request } from "@playwright/test";

/**
 * Watches the page's requests, and gives back a wait for the page to have had none out for half a
 * second. Leaving a page cancels the requests it still has out, and WebKit logs each fetch it
 * cancels as a script error ("Fetch API cannot load … due to access control checks"), which
 * Playwright reports as a page error: so a test that counts page errors lets each page finish first.
 */
function quietness(page: Page): () => Promise<void> {
  const out = new Set<Request>();
  let last = Date.now();
  const start = (r: Request) => {
    out.add(r);
    last = Date.now();
  };
  const end = (r: Request) => {
    out.delete(r);
    last = Date.now();
  };
  page.on("request", start);
  page.on("requestfinished", end);
  page.on("requestfailed", end);
  return () => expect.poll(() => out.size === 0 && Date.now() - last >= 500, { intervals: [100], timeout: 10_000 }).toBe(true);
}

/** The typeface the passage's first word is drawn in. */
const face = (page: Page) => page.locator(".passage button.w").first().evaluate((el) => getComputedStyle(el).fontFamily);

test("settings change the page at once and persist", async ({ page }) => {
  await page.goto("read/?c=LUKE.2"); // the last chapter, which changing the settings must keep
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Luke 2");
  expect(await face(page)).toMatch(/^"?Iskoni Old/);
  await page.goto("settings/");
  await expect(page).toHaveTitle("Settings · Iskoni");
  const html = page.locator("html");
  await expect(page.getByRole("radio", { name: "Same as this device" })).toBeChecked();
  await page.getByRole("radio", { name: "Dark" }).check();
  await expect(html).toHaveAttribute("data-theme", "dark");
  await page.getByRole("radio", { name: "Plain" }).check();
  await expect(html).toHaveAttribute("data-face", "plain");
  await page.getByRole("radio", { name: "Extra large" }).check();
  await expect(html).toHaveAttribute("data-size", "xl");
  await page.reload();
  for (const name of ["Dark", "Plain", "Extra large"]) await expect(page.getByRole("radio", { name })).toBeChecked();
  await page.goto("./");
  await expect(html).toHaveAttribute("data-theme", "dark");
  await expect(html).toHaveAttribute("data-face", "plain");
  await expect(html).toHaveAttribute("data-size", "xl");
  await expect(page.getByRole("link", { name: "Continue reading: Luke 2" })).toBeVisible();
  // the passage takes the plain typeface
  await page.goto("read/?c=MATT.6");
  await expect(page.locator(".passage button.w").first()).toBeVisible();
  expect(await face(page)).toMatch(/^"?Iskoni Plain/);
});

test("the switches start as the settings say, and the reading screen changes them", async ({ page }) => {
  await page.goto("settings/");
  await page.getByRole("radio", { name: "Manuscript" }).check();
  await page.getByRole("checkbox", { name: "Today's text" }).check();
  await page.goto("read/?c=MATT.6");
  await expect(page.getByRole("button", { name: "Manuscript" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Today's text" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Interlinear" })).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "Interlinear" }).click();
  await page.goto("settings/");
  await expect(page.getByRole("checkbox", { name: "Interlinear" })).toBeChecked();
  await expect(page.getByRole("radio", { name: "Manuscript" })).toBeChecked();
});

test("English chooses the translation", async ({ page }) => {
  await page.goto("settings/");
  await expect(page.getByRole("radio", { name: "Traditional" })).toBeChecked();
  await page.getByRole("radio", { name: "Modern" }).check();
  await page.goto("read/?c=MATT.6&v=9");
  const verse = page.getByRole("group", { name: "Matthew 6:9", exact: true });
  await verse.getByRole("button", { name: "Show translation" }).click();
  await expect(verse).toContainText("Our Father in heaven, may your name be kept holy.");
});

test("the review settings are kept", async ({ page }) => {
  await page.goto("settings/");
  const tapped = page.getByRole("checkbox", { name: "Add words I tap to my review" });
  const perDay = page.getByRole("combobox", { name: "New cards a day" });
  await expect(tapped).toBeChecked();
  await expect(perDay).toHaveValue("20");
  await tapped.uncheck();
  await perDay.selectOption("30");
  await page.reload();
  await expect(tapped).not.toBeChecked();
  await expect(perDay).toHaveValue("30");
});

test("settings changed before the page is ready are kept", async ({ page }) => {
  // hold the island's code back, so the form is changed before the island runs
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/_astro/Settings.*.js", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("settings/", { waitUntil: "domcontentloaded" });
  const tapped = page.getByRole("checkbox", { name: "Add words I tap to my review" });
  const dark = page.getByRole("radio", { name: "Dark" });
  const perDay = page.getByRole("combobox", { name: "New cards a day" });
  // DOM-level clicks, not uncheck/check: those wait for animation frames, and WebKit paints none while the island's code is held
  await tapped.dispatchEvent("click");
  await dark.dispatchEvent("click");
  await perDay.selectOption("30"); // waits only for visible and enabled
  await expect(tapped).not.toBeChecked();
  await expect(dark).toBeChecked();
  await expect(perDay).toHaveValue("30");
  release();
  // the theme attribute shows the island ran and saved
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(tapped).not.toBeChecked();
  await expect(dark).toBeChecked();
  await expect(perDay).toHaveValue("30");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(tapped).not.toBeChecked();
  await expect(dark).toBeChecked();
  await expect(perDay).toHaveValue("30");
});

test("a choice made on the reading screen isn't undone by Back to the settings page", async ({ page }) => {
  // an engine may bring the page back from its own back-forward cache, where the island doesn't run again
  await page.addInitScript(() => {
    addEventListener("pageshow", (e) => {
      if (e.persisted) (window as unknown as { restoredFromCache?: boolean }).restoredFromCache = true;
    });
  });
  await page.goto("settings/");
  await page.getByRole("radio", { name: "Manuscript" }).check();
  await page.goto("read/?c=MATT.6");
  const reading = page.getByRole("button", { name: "Reading spelling" });
  await reading.click();
  await expect(reading).toHaveAttribute("aria-pressed", "true");
  await page.goBack();
  const island = page.locator('astro-island[component-url*="Settings"]');
  await expect(island).toBeAttached();
  test.skip(await page.evaluate(() => "restoredFromCache" in window), "the page came back from the back-forward cache");
  // the island has run once its element has lost the mark the server gave it
  await expect(island).not.toHaveAttribute("ssr", /.*/);
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("iskoni.settings") ?? "{}").spelling);
  await expect(page.getByRole("radio", { name: "Reading spelling" })).toBeChecked();
  expect(await saved()).toBe("reading");
  await page.reload();
  await expect(island).not.toHaveAttribute("ssr", /.*/);
  await expect(page.getByRole("radio", { name: "Reading spelling" })).toBeChecked();
  expect(await saved()).toBe("reading");
});

test.describe("at 320 pixels wide", () => {
  test.use({ viewport: { width: 320, height: 640 } });
  test("the settings page fits", async ({ page }) => {
    await page.goto("settings/");
    await expect(page.getByRole("radio", { name: "Dark" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });
});

test("where the browser refuses storage, every page still works and a choice lasts for the visit", async ({ page }) => {
  // Blocking all cookies for a site makes reading localStorage throw, in Chrome and Firefox alike
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      get() {
        throw new DOMException("Access is denied for this document.", "SecurityError");
      },
    });
  });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const quiet = quietness(page);
  await page.goto("./");
  await expect(page.getByRole("button", { name: "Matthew" })).toBeVisible();
  await quiet();
  await page.goto("read/?c=MATT.6&v=9");
  await expect(page.getByRole("group", { name: "Matthew 6:9", exact: true }).locator("button.w").nth(5)).toHaveText("Отьче");
  const today = page.getByRole("button", { name: "Today's text" });
  await today.click();
  await expect(today).toHaveAttribute("aria-pressed", "true");
  await quiet();
  await page.goto("word/?l=L18ab257755");
  await expect(page.locator(".freq")).toHaveText("336 times · the 41st most common word");
  await quiet();
  await page.goto("handout/?c=MATT.6&from=9&to=13&parts=old,today,il,tr,notes");
  await expect(page.locator(".wordlist")).toBeVisible();
  await quiet();
  await page.goto("settings/");
  await page.getByRole("radio", { name: "Dark" }).check();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  // a page come back to keeps the choice too: the browser says "visibilitychange" when its tab shows again
  await page.evaluate(() => void document.dispatchEvent(new Event("visibilitychange")));
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("radio", { name: "Dark" })).toBeChecked();
  expect(errors).toEqual([]);
});

test("where the device is full, the choices made on a page last until it closes", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
    };
  });
  await page.goto("read/?c=MATT.6&v=9");
  const today = page.getByRole("button", { name: "Today's text" });
  const interlinear = page.getByRole("button", { name: "Interlinear" });
  await today.click();
  await expect(today).toHaveAttribute("aria-pressed", "true");
  await interlinear.click();
  await expect(interlinear).toHaveAttribute("aria-pressed", "true");
  await expect(today).toHaveAttribute("aria-pressed", "true");
  await page.evaluate(() => void document.dispatchEvent(new Event("visibilitychange")));
  await expect(interlinear).toHaveAttribute("aria-pressed", "true");
  await expect(today).toHaveAttribute("aria-pressed", "true");
});
