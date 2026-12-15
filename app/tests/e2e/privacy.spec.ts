// Privacy: "The app makes no requests to anyone else at run time, and has no analytics and no
// cookies." A visit to every screen, with the service worker at work, asks the site itself alone.
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const row = (page: Page, name: string) => page.getByRole("group", { name, exact: true });

test.use({ serviceWorkers: "allow" });

test("the app makes no requests to anyone else", async ({ page, context, baseURL }) => {
  const site = new URL(baseURL!).origin;
  const seen: string[] = [];
  context.on("request", (request) => void seen.push(request.url()));
  const elsewhere = () => seen.filter((url) => /^https?:/.test(url) && new URL(url).origin !== site);

  // home, a book's chapters, and a search from the home page
  await page.goto("");
  await page.getByRole("button", { name: /^Gospel of Matthew|^Matthew/ }).click();
  await page.getByRole("searchbox", { name: "Search for a word or a verse" }).fill("отче");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.getByRole("region", { name: "Dictionary words", exact: true }).getByRole("listitem").first()).toBeVisible();

  // the reader with every switch, a note with More open, and a note on today's word
  await page.goto("read/?c=MATT.6&v=9");
  const otche = row(page, "Matthew 6:9").locator("button.w").nth(5);
  await expect(otche).toHaveText("Отьче");
  await page.getByRole("button", { name: "Manuscript" }).click();
  await page.getByRole("button", { name: "Today's text" }).click();
  await page.getByRole("button", { name: "Interlinear" }).click();
  await otche.click();
  await page.getByRole("dialog").getByRole("button", { name: "More" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
  await row(page, "Matthew 6:9").locator(".today button.w").first().click();
  await expect(page.getByRole("dialog")).toBeVisible();

  // a dictionary page with its occurrences opened, a handout, settings and sources
  await page.goto("word/?l=L18ab257755");
  await page.locator("details.occ summary").first().click();
  await expect(page.locator("details.occ[open] li").first()).toBeVisible();
  await page.goto("handout/?c=MATT.6&from=9&to=13&parts=old,today,il,tr,notes");
  await expect(page.locator(".wordlist tbody tr").first()).toBeVisible();
  await page.goto("settings/");
  await page.getByRole("radio", { name: "Dark" }).check();
  await expect(page.getByRole("button", { name: "Download the Psalter" })).toBeVisible();
  await page.goto("sources/");
  await expect(page.getByRole("heading", { name: "Codex Marianus", exact: true })).toBeVisible();

  expect(seen.length).toBeGreaterThan(20);
  expect(elsewhere()).toEqual([]);
  expect(await context.cookies()).toEqual([]);
  expect(await page.evaluate(() => document.cookie)).toBe("");
});

test.describe("in the course", () => {
  // Playwright can't serve a test's file to a page a service worker looks after, and chapter 3's file comes from
  // tests/e2e/fixtures/course/ (the course's own are written in Plan 4); the service worker's own requests are the
  // test above's
  test.use({ serviceWorkers: "block" });

  test("an exercise and a review make no requests to anyone else", async ({ page, context, baseURL }) => {
    const site = new URL(baseURL!).origin;
    const seen: string[] = [];
    context.on("request", (request) => void seen.push(request.url()));
    const chapter = JSON.parse(readFileSync(new URL("./fixtures/course/03.json", import.meta.url), "utf8"));
    await page.route("**/content/course/03.json", (route) => route.fulfill({ json: chapter }));

    // the course, an exercise answered, a chapter's words, and a review
    await page.goto("course/");
    await expect(page.getByRole("link", { name: "Continue with chapter 1" })).toBeVisible();
    await page.goto("chapter/?n=3&s=exercises");
    await page.locator(".exercise .opt").first().click();
    await expect(page.locator(".exercise .fb")).not.toBeEmpty();
    await page.goto("chapter/?n=1&s=words");
    await page.getByRole("button", { name: /^Add these \d+ words to my review$/ }).click();
    await expect(page.locator(".steps li").nth(1)).toHaveClass(/done/);
    await page.goto("review/");
    await page.getByRole("button", { name: "Start" }).click();
    await page.getByRole("button", { name: "Show answer" }).click();
    await page.getByRole("button", { name: /^Got it/ }).click();
    await expect(page.locator(".rcard .ask")).toBeVisible();

    expect(seen.length).toBeGreaterThan(10);
    expect(seen.filter((url) => /^https?:/.test(url) && new URL(url).origin !== site)).toEqual([]);
    expect(await context.cookies()).toEqual([]);
    expect(await page.evaluate(() => document.cookie)).toBe("");
  });
});
