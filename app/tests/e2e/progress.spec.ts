// Saving progress to a file and loading it in another browser, and the review's reminder to do so, against the built
// site with the real data (npm run data first).
import { readFileSync } from "node:fs";
import { expect, test, type Browser, type Page, type TestInfo } from "@playwright/test";
import { cards, putCards } from "./idb";

const read = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const COURSE = read("../../public/data/treebank/course.json");
const FATHER = "w:L18ab257755"; // отьць
const DAY = 86_400_000;

const panel = (page: Page) => page.getByRole("region", { name: "Your progress" });
const said = (page: Page) => panel(page).getByRole("status");
const wordsStep = (page: Page) => page.locator(".steps li").nth(1);

/** A browser of its own, like this test's (a desktop or a phone), with nothing saved in it. */
function freshBrowser(browser: Browser, info: TestInfo) {
  const { baseURL, serviceWorkers, viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = info.project.use;
  return browser.newContext({ baseURL, serviceWorkers, viewport, userAgent, deviceScaleFactor, isMobile, hasTouch });
}

/** Chooses a file with "Load progress from a file". */
async function load(page: Page, file: string | { name: string; mimeType: string; buffer: Buffer }) {
  const choosing = page.waitForEvent("filechooser");
  await panel(page).getByRole("button", { name: "Load progress from a file" }).click();
  await (await choosing).setFiles(file);
}

/** Adds chapter 1's new words to the review, which marks its New words step done. */
async function chapterOneWords(page: Page) {
  await page.goto("chapter/?n=1&s=words");
  await page.getByRole("button", { name: /^Add these \d+ words to my review$/ }).click();
  await expect(wordsStep(page)).toHaveClass(/done/);
}

/** Answers the review's only card "Got it". */
async function reviewOne(page: Page) {
  await page.getByRole("button", { name: "Start" }).click();
  await page.getByRole("button", { name: "Show answer" }).click();
  await page.getByRole("button", { name: /^Got it/ }).click();
}

test("progress saved to a file comes back in a fresh browser", async ({ page, browser }, info) => {
  // a word tapped and graded
  await page.goto("read/?c=MATT.6&v=9");
  const otche = page.getByRole("group", { name: "Matthew 6:9", exact: true }).locator("button.w").nth(5);
  await expect(otche).toHaveText("Отьче");
  await otche.click();
  await expect.poll(async () => Object.keys(await cards(page))).toContain(FATHER);
  await page.goto("review/");
  await page.getByRole("button", { name: "Start" }).click();
  await page.getByRole("button", { name: "Show answer" }).click();
  await page.getByRole("button", { name: /^Got it/ }).click();
  await page.getByRole("button", { name: "Stop for now" }).click();
  await expect(page.getByText("Stopped. Every answer so far is saved.")).toBeVisible();
  // chapter 1's words, and a setting
  await chapterOneWords(page);
  await page.goto("settings/");
  await page.getByRole("radio", { name: "Large", exact: true }).check();
  const saved = await cards(page);
  const n = Object.keys(saved).length;
  expect(n).toBe(COURSE.chapters["1"].length + 1);
  await page.goto("review/");
  const today = await page.locator(".review .count").innerText();

  await page.goto("settings/");
  const downloading = page.waitForEvent("download");
  await panel(page).getByRole("button", { name: "Save my progress to a file" }).click();
  const download = await downloading;
  const name = download.suggestedFilename();
  expect(name).toMatch(/^iskoni-progress-\d{4}-\d{2}-\d{2}\.json$/);
  await expect(said(page)).toHaveText(`Saved as ${name}.`);
  const file = info.outputPath(name);
  await download.saveAs(file);
  expect(JSON.parse(readFileSync(file, "utf8"))).toMatchObject({ format: "iskoni-progress", schema: 1, settings: { size: "l" } });

  const context = await freshBrowser(browser, info);
  try {
    const other = await context.newPage();
    await other.goto("settings/");
    await expect(other.locator("html")).toHaveAttribute("data-size", "m");
    await load(other, file);
    await expect(said(other)).toHaveText(`Loaded ${n} cards and 1 chapter.`);
    // the file's settings are applied
    await expect(other.locator("html")).toHaveAttribute("data-size", "l");
    await expect(other.getByRole("radio", { name: "Large", exact: true })).toBeChecked();
    expect(await cards(other)).toEqual(saved);
    await other.goto("review/");
    await expect(other.locator(".review .count")).toHaveText(today);
    await other.goto("chapter/?n=1");
    await expect(wordsStep(other)).toHaveClass(/done/);
  } finally {
    await context.close();
  }
});

test("a file that isn't Iskoni's progress is refused with a plain message", async ({ page }) => {
  await chapterOneWords(page);
  const before = await cards(page);
  await page.goto("settings/");
  await expect(panel(page)).toContainText("Your progress is kept in this browser, on this device.");
  await expect(panel(page)).toContainText(
    "On an iPhone, Safari can clear a site's data after about a week without a visit. Adding Iskoni to your Home Screen keeps it, and saving to a file keeps a copy.",
  );
  const notOurs = { format: "anki", settings: { v: 1, size: "xl" }, cards: [] };
  await load(page, { name: "notes.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(notOurs)) });
  await expect(said(page)).toHaveText("This file isn't an Iskoni progress file. Nothing was changed.");
  await expect(page.locator("html")).toHaveAttribute("data-size", "m");
  const newer = { format: "iskoni-progress", schema: 2, settings: { v: 1, size: "xl" }, cards: [] };
  await load(page, { name: "iskoni-progress-2031-01-01.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(newer)) });
  await expect(said(page)).toHaveText("This file was made by a newer Iskoni. Reload Iskoni to get the newest version, then load the file again.");
  await expect(page.locator("html")).toHaveAttribute("data-size", "m");
  expect(await cards(page)).toEqual(before);
  await page.goto("chapter/?n=1");
  await expect(wordsStep(page)).toHaveClass(/done/);
});

test("after a review, a learner with 20 cards who hasn't saved them to a file is reminded, once", async ({ page }) => {
  await page.goto("review/");
  await expect(page.getByText("Nothing to review today.")).toBeVisible();
  const now = Date.now();
  const lemmas: string[] = COURSE.chapters["1"].slice(0, 20).map((w: { l: string }) => w.l);
  const reviewed = (l: string, due: number) => ({
    id: `w:${l}`, kind: "w", lemma: l, from: "words", chapter: 1, added: now - 9 * DAY, first: now - 9 * DAY, due,
    stability: 5, difficulty: 5, elapsed_days: 4, scheduled_days: 5, learning_steps: 0, reps: 2, lapses: 0, state: 2, last_review: now - 6 * DAY,
  });
  expect(await putCards(page, lemmas.map((l, i) => reviewed(l, i === 0 ? now - DAY : now + 5 * DAY)))).toBe(true);
  await page.reload();
  await reviewOne(page);
  await expect(page.getByText("Done for today.")).toBeVisible();
  const reminder = page.locator(".review p").filter({ hasText: "Your progress lives only in this browser." });
  await expect(reminder).toHaveText("Your progress lives only in this browser. Save it to a file now and then, in Settings.");
  await expect(reminder.getByRole("link", { name: "Settings" })).toHaveAttribute("href", /\/settings\/#your-progress$/);

  // the next review ends without it
  expect(await putCards(page, [reviewed(lemmas[1]!, now - DAY)])).toBe(true);
  await page.reload();
  await reviewOne(page);
  await expect(page.getByText("Done for today.")).toBeVisible();
  await expect(reminder).toHaveCount(0);
});
