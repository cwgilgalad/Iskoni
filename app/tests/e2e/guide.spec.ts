// A guide note on a reading: shown under its link in the chapter's Reading step, and in a box after its last verse on
// the reading screen when it is opened from the chapter. Chapter 3's file comes from tests/e2e/fixtures/course/.
import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

const FIXTURE = JSON.parse(readFileSync(new URL("./fixtures/course/03.json", import.meta.url), "utf8"));
const NOTE = FIXTURE.guide[0];
const TEXT = "Which two words call on the Father? Tap each word to see its grammar, then check your answer.";

/** Serves chapter 3's file, or the version of it given, in place of the site's. */
const serve03 = (page: Page, chapter: object = FIXTURE) =>
  page.route("**/content/course/03.json", (route) => route.fulfill({ json: chapter }));
const guideBox = (page: Page) => page.getByRole("group", { name: "Guide", exact: true });

test("the reading step links to the reading with its guide note", async ({ page }) => {
  await serve03(page);
  await page.goto("chapter/?n=3&s=reading");
  const link = page.getByRole("link", { name: "Matthew 6:9–10" });
  await expect(link).toHaveAttribute("href", /\/read\/\?c=MATT\.6&v=9&ms=zogr&ch=3$/);
  await expect(page.locator(".readings .guide-line")).toHaveText(`Guide: ${TEXT}`);
  await link.click();
  await expect(page).toHaveURL(/\/read\/\?c=MATT\.6&v=9&ms=zogr&ch=3$/);
  await expect(guideBox(page)).toBeVisible();
});

test("the guide note sits under its verses and reveals its answer", async ({ page }) => {
  await serve03(page);
  await page.goto("read/?c=MATT.6&v=9&ms=zogr&ch=3");
  const box = guideBox(page);
  await expect(box).toContainText(`Guide: ${TEXT}`);
  // after the row of its last verse, and before nothing else of the passage
  const rows = page.locator(".passage > *");
  const names = await rows.evaluateAll((els) => els.map((e) => (e.classList.contains("guide") ? "guide" : e.classList.contains("row") ? "row" : "other")));
  expect(names.filter((n) => n === "guide")).toHaveLength(1);
  const at = names.indexOf("guide");
  expect(at).toBeGreaterThan(0);
  await expect(rows.nth(at - 1)).toHaveClass(/row/);
  expect(names.slice(at + 1).filter((n) => n === "row").length).toBeGreaterThan(0); // the chapter goes on to verse 11
  await expect(rows.nth(at - 1)).toHaveAttribute("aria-label", "Matthew 6:10");
  // the answer is hidden until asked for, then lists the words in the chosen spelling, with why
  const show = box.getByRole("button", { name: "Show the answer" });
  await expect(show).toHaveAttribute("aria-expanded", "false");
  await expect(box.locator("ul.answers")).toBeHidden();
  await show.click();
  await expect(show).toHaveAttribute("aria-expanded", "true");
  await expect(box.locator('ul.answers [lang="cu"]')).toHaveText(["Отьче", "нашь"]);
  await expect(box).toContainText("Both are vocative: Отьче нашь");
  await show.click();
  await expect(box.locator("ul.answers")).toBeHidden();
  // its status, and the report
  await expect(box.locator(".status")).toContainText("Not yet checked by a specialist");
  await expect(box.getByRole("link", { name: "Report a mistake" })).toBeVisible();
  // a word's note still opens from the verses
  await page.locator('button.w[data-id="zogr:3523813"]').click();
  await expect(page.getByRole("dialog")).toBeVisible();
});

const FILE = "**/content/course/03.json";
const firstRow = (page: Page) => page.locator(".passage .row").first();

/** Lets what the page does after a file arrives run: its promises, then two frames and a timer. */
const settle = (page: Page) =>
  page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 50)))));

/**
 * Opens a page that fetches chapter 3's file, and returns once the file has been fetched (or, with `fails`, has
 * failed), the page shows `ready`, and the page has had time to act on the file. A check that something is absent
 * is only worth making after this: an absent box also reads as absent before the file arrives.
 */
async function visit(page: Page, url: string, ready: Locator, fails = false) {
  const fetched = fails ? page.waitForEvent("requestfailed", (r) => r.url().includes("/content/course/03.json")) : page.waitForResponse(FILE);
  await Promise.all([fetched, page.goto(url)]);
  await ready.waitFor();
  await settle(page);
}

test("the reading screen without ch, or in another manuscript, has no guide note", async ({ page }) => {
  await serve03(page);
  // without ch the chapter's file isn't fetched at all: nothing to wait for but the passage and a quiet moment
  let fetched = false;
  page.on("request", (r) => void (fetched ||= r.url().includes("/content/course/03.json")));
  await page.goto("read/?c=MATT.6&v=9&ms=zogr");
  await firstRow(page).waitFor();
  await settle(page);
  expect(fetched).toBe(false);
  await expect(guideBox(page)).toHaveCount(0);
  // another manuscript: the file is fetched, and the note, which is for Zographensis, isn't shown
  await visit(page, "read/?c=MATT.6&v=9&ms=marianus&ch=3", firstRow(page));
  await expect(guideBox(page)).toHaveCount(0);
  // the control: with ch and the manuscript the note is for, the same flow shows it
  await visit(page, "read/?c=MATT.6&v=9&ms=zogr&ch=3", firstRow(page));
  await expect(guideBox(page)).toHaveCount(1);
});

test("a chapter file that can't be loaded leaves the passage as it was", async ({ page }) => {
  await page.route(FILE, (route) => route.abort());
  await visit(page, "read/?c=MATT.6&v=9&ms=zogr&ch=3", firstRow(page), true);
  await expect(guideBox(page)).toHaveCount(0);
  await expect(page.getByRole("alert")).toHaveCount(0);
  // the control: once the file can be fetched, the same page shows the note
  await page.unroute(FILE);
  await serve03(page);
  await visit(page, "read/?c=MATT.6&v=9&ms=zogr&ch=3", firstRow(page));
  await expect(guideBox(page)).toHaveCount(1);
});

test("a draft guide note is hidden in the public build", async ({ page }) => {
  const { checked: _checked, ...rest } = NOTE;
  await serve03(page, { ...FIXTURE, guide: [{ ...rest, status: "draft" }] });
  await visit(page, "chapter/?n=3&s=reading", page.getByRole("button", { name: "Mark as read" }));
  await expect(page.getByRole("link", { name: "Matthew 6:9–10" })).toBeVisible();
  await expect(page.locator(".guide-line")).toHaveCount(0);
  await visit(page, "read/?c=MATT.6&v=9&ms=zogr&ch=3", firstRow(page));
  await expect(guideBox(page)).toHaveCount(0);
  await expect(page.getByText("Which two words call")).toHaveCount(0);
  // the control: the same note, checked, shows in both places
  await page.unroute(FILE);
  await serve03(page);
  await visit(page, "chapter/?n=3&s=reading", page.getByRole("button", { name: "Mark as read" }));
  await expect(page.locator(".guide-line")).toHaveCount(1);
  await visit(page, "read/?c=MATT.6&v=9&ms=zogr&ch=3", firstRow(page));
  await expect(guideBox(page)).toHaveCount(1);
});

test("the guide note passes axe at phone width", async ({ page }) => {
  // axe takes several seconds over a chapter's words, and Firefox and WebKit take longer
  test.setTimeout(60_000);
  await serve03(page);
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("read/?c=MATT.6&v=9&ms=zogr&ch=3");
  await guideBox(page).getByRole("button", { name: "Show the answer" }).click();
  await expect(guideBox(page).locator("ul.answers")).toBeVisible();
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`), scheme).toEqual([]);
  }
  // nothing runs off the screen at 320 pixels
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});
