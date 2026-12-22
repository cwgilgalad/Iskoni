// Offline reading and installing, against the built site with the real data. Playwright takes a
// service worker offline only in Chromium, so the tests that go offline run there alone; the other
// engines run the rest. Every other spec blocks the service worker: the app works without it.
import { expect, test, type Page } from "@playwright/test";

const row = (page: Page, name: string) => page.getByRole("group", { name, exact: true });
const words = (page: Page, name: string) => row(page, name).locator("button.w");
const offlinePanel = (page: Page) => page.getByRole("region", { name: "Read offline" });

const CHAPTER_OFFLINE =
  "This chapter isn't saved for offline reading yet. Connect to the internet to open it, or download the Gospels or the Psalter for offline reading.";

/** Waits until the service worker has installed and looks after the page. */
async function controlled(page: Page) {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
}

/** Whether each of the site's files is kept on the device. */
const kept = (page: Page, urls: string[]) =>
  page.evaluate(async (all) => (await Promise.all(all.map((u) => caches.match(u)))).every((r) => r !== undefined), urls);

test.describe("with the service worker", () => {
  test.use({ serviceWorkers: "allow" });
  test.skip(({ browserName }) => browserName !== "chromium", "Playwright takes service workers offline only in Chromium");

  test("a chapter opened once reloads offline", async ({ page, context, baseURL }) => {
    await page.goto("read/?c=MATT.6");
    await expect(words(page, "Matthew 6:9").nth(5)).toHaveText("Отьче");
    await controlled(page);
    // the files of this first visit are kept once the service worker looks after the page
    const files = ["treebank/old/MATT/6.json", "ponomar/elis/MATT/6.json", "public/text/MATT/6.json"];
    await expect.poll(() => kept(page, files.map((f) => new URL(`data/${f}`, baseURL).href))).toBe(true);
    await context.setOffline(true);
    await page.reload();
    await expect(words(page, "Matthew 6:9").nth(5)).toHaveText("Отьче");
    await page.getByRole("button", { name: "Today's text" }).click();
    await expect(row(page, "Matthew 6:9").locator(".today")).toBeVisible();
    // a note works offline too: the dictionary comes with the app
    await words(page, "Matthew 6:9").nth(5).click();
    await expect(page.getByRole("dialog")).toContainText("отьць");
    await expect(page.getByRole("alert")).toHaveCount(0);
  });

  test("the course, a chapter's words and the review work offline after a visit", async ({ page, context }) => {
    await page.goto("course/");
    await expect(page.getByRole("link", { name: "Continue with chapter 1" })).toBeVisible();
    await controlled(page);
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole("link", { name: "Continue with chapter 1" })).toBeVisible();
    await page.goto("chapter/?n=1&s=words");
    await page.getByRole("button", { name: /^Add these \d+ words to my review$/ }).click();
    await expect(page.locator(".steps li").nth(1)).toHaveClass(/done/);
    await page.goto("review/");
    await expect(page.getByText("20 cards today", { exact: false })).toBeVisible();
    await page.getByRole("button", { name: "Start" }).click();
    // a card whose line was never saved shows its word alone
    await expect(page.locator(".rcard .hw [lang=cu]")).toBeVisible();
    await page.getByRole("button", { name: "Show answer" }).click();
    await expect(page.locator(".rcard .meaning")).not.toBeEmpty();
    await page.getByRole("button", { name: /^Got it/ }).click();
    await expect(page.locator(".rcard .ask")).toBeVisible();
    await expect(page.getByRole("alert")).toHaveCount(0);
  });

  test("offline, a content file the service worker doesn't keep answers 404, which reads as being written", async ({ page, context }) => {
    // Every content file is kept when the service worker installs, so one it doesn't keep is a chapter not yet written:
    // with no network it answers 404, which the app reads as "being written" (course.spec.ts), and not a failure, which
    // would read as "isn't saved on this device". Every chapter of Stage 1 is written, so a file no chapter has stands for one.
    await page.goto("chapter/?n=1&s=lesson");
    await controlled(page);
    await context.setOffline(true);
    const status = (path: string) =>
      page.evaluate(async (p) => {
        const scope = (await navigator.serviceWorker.ready).scope;
        try {
          return (await fetch(new URL(p, scope))).status;
        } catch {
          return "failed";
        }
      }, path);
    expect(await status("content/course/99.json")).toBe(404);
    // the control: a written chapter's file is kept, and opens offline
    expect(await status("content/course/01.json")).toBe(200);
  });

  test("a downloaded Psalter opens offline", async ({ page, context }) => {
    await page.goto("settings/");
    await controlled(page);
    const panel = offlinePanel(page);
    await expect(panel.getByRole("listitem").filter({ hasText: "The Psalter" })).toContainText(/\d+(\.\d)? MB/);
    await panel.getByRole("button", { name: "Download the Psalter" }).click();
    await expect(panel.getByRole("status")).toHaveText("The Psalter is saved for offline reading.", { timeout: 60_000 });
    // the panel remembers it
    await page.reload();
    const psalter = offlinePanel(page).getByRole("listitem").filter({ hasText: "The Psalter" });
    await expect(psalter).toContainText("Saved for offline reading");
    await expect(psalter.getByRole("button")).toHaveCount(0);
    await context.setOffline(true);
    await page.goto("read/?c=PS.50");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Psalm 50 (51)");
    await expect(page.locator(".row")).toHaveCount(20);
    await page.goto("read/?c=PS.150");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Psalm 150");
    await expect(page.locator(".row button.w").first()).toBeVisible();
    await expect(page.getByRole("alert")).toHaveCount(0);
  });

  test("an unsaved chapter offline shows the message, not a blank page", async ({ page, context }) => {
    await page.goto("read/?c=MATT.6");
    await controlled(page);
    await context.setOffline(true);
    await page.goto("read/?c=JOHN.3");
    const alert = page.getByRole("alert");
    await expect(alert).toContainText(CHAPTER_OFFLINE);
    await expect(alert.getByRole("button", { name: "Try again" })).toBeVisible();
    // back online, Try again opens it
    await context.setOffline(false);
    await alert.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("John 3");
    await expect(page.locator(".row button.w").first()).toBeVisible();
    await expect(page.getByRole("alert")).toHaveCount(0);
  });

  test("an unsaved word page or search offline says what to download", async ({ page, context }) => {
    await page.goto("");
    await controlled(page);
    await context.setOffline(true);
    await page.goto("word/?l=L18ab257755");
    await expect(page.getByRole("alert")).toContainText(
      "This word's page isn't saved for offline reading yet. Connect to the internet to open it, or download the dictionary and search for offline reading.",
    );
    await page.goto("search/?q=%D0%BE%D1%82%D1%87%D0%B5");
    await expect(page.getByRole("alert")).toContainText(
      "Search needs a file that isn't saved for offline use. Connect to the internet and try again, or download the dictionary and search for offline reading.",
    );
  });
});

test("a download that fails says how many files, and Try again finishes it", async ({ page }) => {
  // it saves the Psalter's files twice over, which takes a slow computer more than the usual 30 seconds
  test.setTimeout(180_000);
  // no service worker here: the panel keeps the files itself, so a page route sees every request
  let fail = true;
  await page.route("**/data/public/text/PS/11*.json", (route) => (fail ? route.abort() : route.continue()));
  await page.goto("settings/");
  const panel = offlinePanel(page);
  await panel.getByRole("button", { name: "Download the Psalter" }).click();
  // Psalms 11 and 110 to 119; the panel says so once it has tried every file of the Psalter
  await expect(panel.getByRole("alert")).toContainText("11 files couldn't be saved.", { timeout: 60_000 });
  fail = false;
  await panel.getByRole("button", { name: "Try again" }).click();
  await expect(panel.getByRole("status")).toHaveText("The Psalter is saved for offline reading.", { timeout: 60_000 });
  await expect(panel.getByRole("alert")).toHaveCount(0);
});

test("the manifest and its icons are there", async ({ page, request, browserName }) => {
  await page.goto("");
  const manifestUrl = new URL((await page.locator('link[rel="manifest"]').getAttribute("href"))!, page.url()).href;
  const manifest = await (await request.get(manifestUrl)).json();
  expect(manifest).toMatchObject({
    name: "Iskoni",
    short_name: "Iskoni",
    display: "standalone",
    start_url: "./",
    scope: "./",
    background_color: "#fbfaf7",
    theme_color: "#a33a2a",
  });
  expect(manifest.icons).toHaveLength(4);
  expect(manifest.icons.filter((i: { purpose?: string }) => i.purpose === "maskable")).toHaveLength(1);
  for (const icon of manifest.icons as { src: string; sizes: string; type: string }[]) {
    const response = await request.get(new URL(icon.src, manifestUrl).href);
    expect(response.status(), icon.src).toBe(200);
    expect(icon.type).toBe("image/png");
    // a PNG as big as the manifest says: its width and height are at bytes 16 and 20
    const png = await response.body();
    expect(png.subarray(1, 4).toString("latin1"), icon.src).toBe("PNG");
    expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, icon.src).toBe(icon.sizes);
  }
  // iPhones take their icon from the page
  const apple = new URL((await page.locator('link[rel="apple-touch-icon"]').getAttribute("href"))!, page.url()).href;
  expect((await request.get(apple)).status()).toBe(200);
  if (browserName === "chromium") {
    // and Chrome finds nothing missing for installing it
    const cdp = await page.context().newCDPSession(page);
    const { installabilityErrors } = await cdp.send("Page.getInstallabilityErrors");
    expect(installabilityErrors).toEqual([]);
  }
});
