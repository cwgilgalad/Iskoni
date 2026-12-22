// The ways on: from each finished step of a chapter to the next, from a reading back to its chapter, from a finished
// review to the course, and the menu's mark on the page you are on. Chapter 3's file comes from tests/e2e/fixtures/course/.
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const FIXTURE = JSON.parse(readFileSync(new URL("./fixtures/course/03.json", import.meta.url), "utf8"));
const serve03 = (page: Page) => page.route("**/content/course/03.json", (route) => route.fulfill({ json: FIXTURE }));
const step = (page: Page) => page.locator("section.step");
const menu = (page: Page) => page.getByRole("navigation", { name: "Main" });

test("each finished step leads on to the next, and the keyboard goes with it", async ({ page }) => {
  await serve03(page);
  await page.goto("chapter/?n=3&s=lesson");
  const done = page.getByRole("button", { name: "Done", exact: true });
  await expect(done).toBeVisible();
  await expect(step(page).getByRole("link", { name: /^Go on to/ })).toHaveCount(0);
  await done.focus();
  await page.keyboard.press("Enter");
  // the button is gone, so focus is on the line that holds the link: Tab reaches the link, and Enter held down doesn't follow it
  await expect(step(page).locator(".go")).toBeFocused();
  await page.keyboard.press("Tab");
  const words = step(page).getByRole("link", { name: "Go on to the new words" });
  await expect(words).toBeFocused();
  await words.click();

  await expect(page).toHaveURL(/\/chapter\/\?n=3&s=words$/);
  await page.getByRole("button", { name: /^Add these \d+ words to my review$/ }).click();
  await expect(step(page).locator(".go")).toBeFocused();
  // what was done is said once
  await expect(step(page).getByText(/in your review|to your review/)).toHaveCount(1);
  await step(page).getByRole("link", { name: "Go on to the reading" }).click();

  await expect(page).toHaveURL(/\/chapter\/\?n=3&s=reading$/);
  await page.getByRole("button", { name: "Mark as read" }).click();
  await expect(step(page).locator(".go")).toBeFocused();
  await expect(step(page).getByText(/marked/i)).toHaveCount(1);
  await step(page).getByRole("link", { name: "Go on to the exercises" }).click();
  await expect(page).toHaveURL(/\/chapter\/\?n=3&s=exercises$/);
});

test("a step done before still leads on, and doesn't take the focus", async ({ page }) => {
  await serve03(page);
  await page.goto("chapter/?n=3&s=lesson");
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.locator(".steps li").nth(0)).toHaveClass(/done/);
  await page.reload();
  await expect(step(page).getByRole("link", { name: "Go on to the new words" })).toHaveAttribute("href", /\/chapter\/\?n=3&s=words$/);
  await expect(step(page).locator(".go")).not.toBeFocused();
});

test("a reading opened from a chapter leads back to it", async ({ page }) => {
  await serve03(page);
  await page.goto("read/?c=MATT.6&v=9&ms=zogr&ch=3");
  // before the passage and after it, as a reading opens at its first verse
  const back = page.getByRole("link", { name: "Back to chapter 3 of the course" });
  await expect(back).toHaveCount(2);
  for (const i of [0, 1]) await expect(back.nth(i)).toHaveAttribute("href", /\/chapter\/\?n=3&s=reading$/);
  // a chapter opened from the books has no such link
  await page.goto("read/?c=MATT.6");
  await expect(page.locator(".passage .row").first()).toBeVisible();
  await expect(back).toHaveCount(0);
});

test("a finished review leads on to the course", async ({ page }) => {
  await serve03(page);
  await page.goto("chapter/?n=3&s=reading");
  await page.getByRole("button", { name: "Mark as read" }).click();
  await expect(page.getByRole("status")).toContainText("Marked as read.");
  await page.goto("review/");
  await page.getByRole("button", { name: "Start" }).click();
  const end = page.getByText("Done for today.");
  const answer = page.getByRole("button", { name: "Show answer" });
  await expect(answer).toBeVisible();
  while (!(await end.isVisible())) {
    await answer.click();
    await page.getByRole("button", { name: /^Got it/ }).click();
    await expect(answer.or(end)).toBeVisible();
  }
  await expect(page.locator(".review").getByRole("link", { name: "Go on with the course" })).toHaveAttribute("href", /\/course\/$/);
});

test("the menu marks the page you are on, and the part of the site a page belongs to", async ({ page }) => {
  // the page itself is "page"; a page under it, as a chapter is under the course, is "true"
  for (const [path, name, current] of [
    ["", "Read", "page"],
    ["course/", "Course", "page"],
    ["review/", "Review", "page"],
    ["search/", "Search", "page"],
    ["settings/", "Settings", "page"],
    ["read/?c=MATT.6", "Read", "true"],
    ["handout/?c=MATT.6", "Read", "true"],
    ["chapter/?n=1", "Course", "true"],
    ["story/", "Course", "true"],
  ]) {
    await page.goto(path);
    await expect(menu(page).locator("[aria-current]"), path).toHaveCount(1);
    await expect(menu(page).getByRole("link", { name, exact: true }), path).toHaveAttribute("aria-current", current);
  }
  // a word's page and the sources belong to no one part
  for (const path of ["sources/", "word/"]) {
    await page.goto(path);
    await expect(menu(page).locator("[aria-current]"), path).toHaveCount(0);
  }
  // it shows by more than its colour
  await page.goto("course/");
  const line = (name: string) => menu(page).getByRole("link", { name }).evaluate((a) => getComputedStyle(a).textDecorationThickness);
  expect(await line("Course")).not.toBe(await line("Review"));
});

test.describe("at 390 pixels wide", () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test("the course keeps each chapter's count of steps on one line", async ({ page }) => {
    await page.goto("course/");
    const counts = page.locator(".chapters li .soft");
    await expect(counts).toHaveCount(30);
    expect(await counts.evaluateAll((all) => all.filter((s) => new Set([...s.getClientRects()].map((r) => Math.round(r.top))).size > 1).map((s) => s.parentElement!.textContent))).toEqual([]);
  });
});
