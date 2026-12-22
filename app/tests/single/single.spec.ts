// The copy that is one HTML file, against its real file (npm run single first): each test opens it by
// its file:// address with a query, as someone who downloaded it and double-clicked it would, and follows
// its links. It may ask for nothing but itself.
import { expect, test as base, type Page } from "@playwright/test";

// Greek is written with escapes, in NFC, as the data has it
const PATER_LEMMA = "πατήρ"; // πατήρ

/** Every page of every test must load without an error and without asking anything of the internet. */
const test = base.extend<{ problems: string[] }>({
  problems: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on("console", (m) => void (m.type() === "error" && problems.push(m.text())));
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

test("the home page opens with no query, and a chapter opens in the reader", async ({ page, baseURL }) => {
  await page.goto(baseURL!);
  await expect(page).toHaveTitle("Iskoni");
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("link", { name: "Read" })).toHaveAttribute("href", "?page=index");
  await expect(nav.getByRole("link", { name: "Search" })).toHaveAttribute("href", "?page=search");
  await expect(nav.getByRole("link", { name: "Settings" })).toHaveAttribute("href", "?page=settings");
  await expect(page.getByRole("link", { name: "Sources and licenses" })).toHaveAttribute("href", "?page=sources");
  await page.getByRole("button", { name: "Matthew" }).click();
  await page.getByRole("link", { name: "Matthew 6", exact: true }).click();
  await expect(page).toHaveURL(/\.html\?page=read&c=MATT\.6$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Matthew 6");
  await expect(words(page, "Matthew 6:9").nth(5)).toHaveText("Отьче");
  // the typefaces are in the file too
  const fonts = await page.evaluate(async () => {
    const old = await document.fonts.load('16px "Iskoni Old"', "Отьче");
    await document.fonts.ready;
    return { old: old.map((f) => f.status), failed: [...document.fonts].filter((f) => f.status === "error").map((f) => f.family) };
  });
  expect(fonts.old.length).toBeGreaterThan(0);
  expect(fonts).toEqual({ old: fonts.old.map(() => "loaded"), failed: [] });
});

test("a word's note and its dictionary page read their data from the file", async ({ page }) => {
  await page.goto("?page=read&c=MATT.6&v=9");
  await words(page, "Matthew 6:9").nth(5).click();
  const note = page.getByRole("dialog");
  // our checked meaning of отьць (chapter 2), from the meanings the file carries
  await expect(note.locator(".gloss")).toHaveText("father");
  const dict = note.locator(".dict a");
  await expect(dict).toHaveAttribute("href", "?page=word&l=L18ab257755");
  await dict.click();
  await expect(page).toHaveTitle("отьць · Iskoni");
  await expect(page.locator(".meaning")).toContainText(`Usually translates Greek ${PATER_LEMMA}: father, Father, ancestor`);
});

test("search finds a dictionary word and opens a verse", async ({ page }) => {
  await page.goto("?page=search");
  await box(page).fill("отче");
  await expect(page.getByRole("region", { name: "Dictionary words", exact: true }).getByRole("link").first()).toHaveAttribute("href", "?page=word&l=L18ab257755");
  await box(page).fill("Mt 6:9");
  await box(page).press("Enter");
  await expect(page).toHaveURL(/\.html\?page=read&c=MATT\.6&v=9$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Matthew 6");
});

test("a setting chosen on one page holds on the next, and nothing needs downloading", async ({ page }) => {
  await page.goto("?page=settings");
  await page.getByRole("radio", { name: "Dark" }).check();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("#offline")).toContainText("This copy of Iskoni is on your device, whole");
  await expect(page.locator("#offline").getByRole("button")).toHaveCount(0);
  await page.goto("?page=read&c=MATT.6");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("the one-file copy runs the course and keeps progress", async ({ page }) => {
  await page.goto("?page=course");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("The course");
  await expect(page.getByRole("link", { name: "Continue with chapter 1" })).toHaveAttribute("href", "?page=chapter&n=1");
  await page.goto("?page=chapter&n=1&s=words");
  await page.getByRole("button", { name: /^Add these \d+ words to my review$/ }).click();
  await expect(page.getByRole("status")).toHaveText(/^Added \d+ words to your review\.$/);
  await expect(page.locator(".steps li").nth(1)).toHaveClass(/done/);
  await page.goto("?page=review");
  await expect(page.getByText("20 cards today", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Start" }).click();
  await page.getByRole("button", { name: "Show answer" }).click();
  await page.getByRole("button", { name: /^Got it/ }).click();
  // the next card shows once the grade is saved
  await expect(page.getByRole("button", { name: "Show answer" })).toBeVisible();
  await page.reload();
  await expect(page.getByText("19 cards today", { exact: false })).toBeVisible();
  await page.goto("?page=chapter&n=1");
  await expect(page.locator(".steps li").nth(1)).toHaveClass(/done/);
  await page.goto("?page=index");
  await expect(page.locator(".course-line")).toHaveText("Continue with chapter 1 · 19 cards to review");
});

test("leaving a page that is still reading its files is no error", async ({ page }) => {
  // each page is left as soon as it opens, while it unpacks the parts of the file it needs
  for (const query of ["?page=chapter&n=1", "?page=review", "?page=read&c=MATT.6", "?page=index", "?page=search"]) {
    await page.goto(query, { waitUntil: "commit" });
    await expect(page.locator("astro-island").first()).toBeAttached();
  }
  await page.goto("?page=course");
  await expect(page.getByRole("link", { name: "Continue with chapter 1" })).toBeVisible();
});

test("a handout prints from the file", async ({ page }) => {
  await page.goto("?page=handout&c=MATT.6&from=9&to=13&parts=old,il,notes");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Matthew 6:9–13");
  await expect(page.locator(".handout .hv .vn")).toHaveText(["9", "10", "11", "12", "13"]);
});

test("the story of the language opens, its sections checked by a second AI", async ({ page }) => {
  await page.goto("?page=story");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("The story of the language");
  const sections = page.locator(".story section");
  await expect(sections.first()).toBeVisible();
  expect(await sections.count()).toBeGreaterThan(5);
  const notes = await sections.locator(".status").allTextContents();
  expect(notes).toHaveLength(await sections.count());
  for (const note of notes) expect(note).toContain("Not yet checked by a specialist");
});

test("every link of the sources page into the file is a query, and each file it shows is there", async ({ page, baseURL }) => {
  await page.goto("?page=sources");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sources and licenses");
  // the catalog's texts are listed by the island, with their license links
  await expect(page.locator(".texts li").first()).toBeVisible();
  const hrefs = await page.locator("main a[href]").evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).href));
  const own = hrefs.filter((href) => href.startsWith("file:"));
  expect(own.length).toBeGreaterThan(8);
  // every link that stays on this device points into this one file, by a query
  expect(own.filter((href) => !href.startsWith(`${baseURL!}?page=`) && !href.startsWith(`${baseURL!}#`))).toEqual([]);
  expect(hrefs.filter((href) => href.includes("downloads/"))).toEqual([]);
  await expect(page.getByText("The data downloads aren't part of this one-file copy.")).toBeVisible();

  const files = [...new Set(own.filter((href) => new URL(href).searchParams.get("page") === "file"))];
  expect(files.length).toBeGreaterThan(8);
  for (const href of files) {
    const path = new URL(href).searchParams.get("f")!;
    await page.goto(href);
    await expect(page.getByRole("heading", { level: 1 }), path).toHaveText(path);
    await expect(page.getByRole("link", { name: "Sources and licenses" })).toHaveAttribute("href", "?page=sources");
    expect((await page.locator("pre").textContent())!.trim().length, path).toBeGreaterThan(20);
  }
  // a file the copy lacks is said to be missing
  await page.goto("?page=file&f=data%2Fnone.txt");
  await expect(page.locator("pre")).toHaveText("This file isn't in this copy.");
});
