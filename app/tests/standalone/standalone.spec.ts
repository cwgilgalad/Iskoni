// The copy that opens from its folder, against its real files (npm run standalone first): each test
// opens pages by file:// addresses, as someone who unzipped the release and opened index.html would.
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test as base, type Page } from "@playwright/test";

// Greek is written with escapes, in NFC, as the data has it
const PATER_LEMMA = "πατήρ"; // πατήρ

// Firefox logs a font whose loading a test cuts short by leaving the page (NS_BINDING_ABORTED, 0x804b0002).
// A font that is missing from the folder has another status, and still counts.
const CUT_SHORT = /downloadable font: download failed .* status=2152398850 /;

/** Every page of every test must load without an error and without asking anything of the internet. */
const test = base.extend<{ problems: string[] }>({
  problems: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on("console", (m) => void (m.type() === "error" && !CUT_SHORT.test(m.text()) && problems.push(m.text())));
      page.on("pageerror", (e) => void problems.push(e.message));
      page.on("request", (r) => void (r.url().startsWith("file:") || problems.push(`asked for ${r.url()}`)));
      await use(problems);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

const words = (page: Page, name: string) => page.getByRole("group", { name, exact: true }).locator("button.w");
const box = (page: Page) => page.getByRole("searchbox", { name: "Search for a word or a verse" });

test("the home page opens from its file, and a chapter opens in the reader", async ({ page }) => {
  await page.goto("index.html");
  await expect(page).toHaveTitle("Iskoni");
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("link", { name: "Read" })).toHaveAttribute("href", "index.html");
  await expect(nav.getByRole("link", { name: "Search" })).toHaveAttribute("href", "search.html");
  await expect(nav.getByRole("link", { name: "Settings" })).toHaveAttribute("href", "settings.html");
  await expect(page.getByRole("link", { name: "Sources and licenses" })).toHaveAttribute("href", "sources.html");
  await page.getByRole("button", { name: "Matthew" }).click();
  await page.getByRole("link", { name: "Matthew 6", exact: true }).click();
  await expect(page).toHaveURL(/\/read\.html\?c=MATT\.6$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Matthew 6");
  await expect(words(page, "Matthew 6:9").nth(5)).toHaveText("Отьче");
  // the typefaces load from the folder too (a browser may refuse a font beside a page it opened as a file)
  const fonts = await page.evaluate(async () => {
    const old = await document.fonts.load('16px "Iskoni Old"', "Отьче");
    await document.fonts.ready;
    return { old: old.map((f) => f.status), failed: [...document.fonts].filter((f) => f.status === "error").map((f) => f.family) };
  });
  expect(fonts.old.length).toBeGreaterThan(0);
  expect(fonts).toEqual({ old: fonts.old.map(() => "loaded"), failed: [] });
});

test("a word's note and its dictionary page read their data from the folder", async ({ page }) => {
  await page.goto("read.html?c=MATT.6&v=9");
  await words(page, "Matthew 6:9").nth(5).click();
  const note = page.getByRole("dialog");
  // our checked meaning of отьць (chapter 2), from the folder's content/meanings.json
  await expect(note.locator(".gloss")).toHaveText("father");
  const dict = note.locator(".dict a");
  await expect(dict).toHaveAttribute("href", /^word\.html\?l=L18ab257755$/);
  await dict.click();
  await expect(page).toHaveTitle("отьць · Iskoni");
  await expect(page.locator(".meaning")).toContainText(`Usually translates Greek ${PATER_LEMMA}: father, Father, ancestor`);
});

test("search finds a dictionary word and opens a verse", async ({ page }) => {
  await page.goto("search.html");
  await box(page).fill("отче");
  await expect(page.getByRole("region", { name: "Dictionary words", exact: true }).getByRole("link").first()).toHaveAttribute("href", /^word\.html\?l=L18ab257755$/);
  await box(page).fill("Mt 6:9");
  await box(page).press("Enter");
  await expect(page).toHaveURL(/\/read\.html\?c=MATT\.6&v=9$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Matthew 6");
});

test("a setting chosen on one page holds on the next, and nothing needs downloading", async ({ page }) => {
  await page.goto("settings.html");
  await page.getByRole("radio", { name: "Dark" }).check();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("#offline")).toContainText("This copy of Iskoni is on your device, whole");
  await expect(page.locator("#offline").getByRole("button")).toHaveCount(0);
  await page.goto("read.html?c=MATT.6");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("the copy from its folder runs the course and keeps progress", async ({ page }) => {
  await page.goto("course.html");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("The course");
  await expect(page.getByRole("link", { name: "Continue with chapter 1" })).toHaveAttribute("href", "chapter.html?n=1");
  await page.goto("chapter.html?n=1&s=words");
  await page.getByRole("button", { name: /^Add these \d+ words to my review$/ }).click();
  await expect(page.getByRole("status")).toHaveText(/^Added \d+ words to your review\.$/);
  await expect(page.locator(".steps li").nth(1)).toHaveClass(/done/);
  await page.goto("review.html");
  await expect(page.getByText("20 cards today", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Start" }).click();
  await page.getByRole("button", { name: "Show answer" }).click();
  await page.getByRole("button", { name: /^Got it/ }).click();
  // the next card shows once the grade is saved
  await expect(page.getByRole("button", { name: "Show answer" })).toBeVisible();
  await page.reload();
  await expect(page.getByText("19 cards today", { exact: false })).toBeVisible();
  await page.goto("chapter.html?n=1");
  await expect(page.locator(".steps li").nth(1)).toHaveClass(/done/);
  await page.goto("index.html");
  await expect(page.locator(".course-line")).toHaveText("Continue with chapter 1 · 19 cards to review");
});

test("a handout prints from the folder", async ({ page }) => {
  await page.goto("handout.html?c=MATT.6&from=9&to=13&parts=old,il,notes");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Matthew 6:9–13");
  await expect(page.locator(".handout .hv .vn")).toHaveText(["9", "10", "11", "12", "13"]);
});

test("every link of the sources page to a file of the copy finds it in the folder", async ({ page }) => {
  await page.goto("sources.html");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sources and licenses");
  const hrefs = await page.locator("main a[href]").evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).href));
  const own = hrefs.filter((href) => href.startsWith("file:"));
  expect(own.length).toBeGreaterThan(8);
  expect(own.filter((href) => !existsSync(fileURLToPath(href.split(/[?#]/)[0])))).toEqual([]);
});
