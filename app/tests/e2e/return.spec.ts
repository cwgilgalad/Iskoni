// Pages left open: one that the learner comes back to (Back, another tab, the next day) shows what is saved now, and
// two open at once keep each other's changes. Against the built site with the real data (npm run data first).
import { expect, test, type Page } from "@playwright/test";
import { cards, putCards } from "./idb";

const steps = (page: Page) => page.locator(".steps li");
const addWords = (page: Page) => page.getByRole("button", { name: /^Add these \d+ words to my review$/ });
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("iskoni.settings") ?? "null"));

/** Comes back to a page left open: the browser says so when its tab shows again. The tests' pages are always
 * "visible", so the event is all that is missing. */
const comeBack = (page: Page) => page.evaluate(() => void document.dispatchEvent(new Event("visibilitychange")));

test("a chapter open in two tabs keeps the steps done in each", async ({ page, context }) => {
  await page.goto("chapter/?n=2&s=lesson");
  await expect(page.getByRole("button", { name: "Done" })).toBeVisible();
  const other = await context.newPage();
  await other.goto("chapter/?n=2&s=words");
  await addWords(other).click();
  await expect(steps(other).nth(1)).toHaveClass(/done/);
  await page.getByRole("button", { name: "Done" }).click();
  await expect(steps(page).nth(0)).toHaveClass(/done/);
  await page.reload();
  await expect(steps(page).nth(0)).toHaveClass(/done/);
  await expect(steps(page).nth(1)).toHaveClass(/done/);
});

test("a chapter, the course and the home page show the steps done since they were opened", async ({ page, context }) => {
  await page.goto("chapter/?n=2&s=lesson");
  await expect(page.getByRole("button", { name: "Done" })).toBeVisible();
  const course = await context.newPage();
  await course.goto("course/");
  await expect(course.locator(".chapters li").nth(1)).toContainText("0 of 5 steps");
  const home = await context.newPage();
  await home.goto("./");
  await expect(home.locator(".course-line")).toHaveText("New to Old Church Slavonic? Start the course");
  const other = await context.newPage();
  await other.goto("chapter/?n=2&s=words");
  await addWords(other).click();
  await expect(steps(other).nth(1)).toHaveClass(/done/);
  await comeBack(page);
  await expect(steps(page).nth(1)).toHaveClass(/done/);
  await comeBack(course);
  await expect(course.locator(".chapters li").nth(1)).toContainText("1 of 5 steps");
  await comeBack(home);
  await expect(home.locator(".course-line")).toContainText("cards to review");
});

test("a switch on the reading screen keeps the settings chosen since it was opened", async ({ page, context }) => {
  await page.goto("read/?c=MATT.6&v=9");
  await expect(page.getByRole("button", { name: "Interlinear" })).toBeVisible();
  const settings = await context.newPage();
  await settings.goto("settings/");
  await settings.getByRole("radio", { name: "Dark" }).check();
  await expect.poll(async () => (await saved(settings)).theme).toBe("dark");
  await page.getByRole("button", { name: "Interlinear" }).click();
  await expect.poll(async () => (await saved(page)).interlinear).toBe(true);
  expect((await saved(page)).theme).toBe("dark");
});

test("a page come back to takes the theme and the size chosen since", async ({ page, context }) => {
  await page.goto("sources/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "system");
  const settings = await context.newPage();
  await settings.goto("settings/");
  await settings.getByRole("radio", { name: "Dark" }).check();
  await settings.getByRole("radio", { name: "Extra large" }).check();
  await expect.poll(async () => (await saved(settings)).size).toBe("xl");
  await comeBack(page);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("html")).toHaveAttribute("data-size", "xl");
});

test("a review left open overnight offers the new day's cards", async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 0, 15, 20));
  await page.goto("read/?c=MATT.6&v=9");
  await page.getByRole("group", { name: "Matthew 6:9", exact: true }).locator("button.w").nth(5).click();
  await expect.poll(async () => Object.keys(await cards(page))).toHaveLength(1);
  const [card] = Object.values(await cards(page));
  // reviewed the day before, and due the next morning
  const due = new Date(2026, 0, 16, 8).getTime();
  expect(await putCards(page, [{ ...card, state: 2, reps: 3, stability: 2, difficulty: 5, scheduled_days: 2, last_review: due - 2 * 86_400_000, due }])).toBe(true);
  await page.goto("review/");
  await expect(page.getByText("Nothing to review today.")).toBeVisible();
  await page.clock.setFixedTime(new Date(2026, 0, 16, 9));
  await comeBack(page);
  await expect(page.getByText("1 card today", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByText("1 of 1")).toBeVisible();
  // a card being asked stays as it is
  await page.getByRole("button", { name: "Show answer" }).click();
  await comeBack(page);
  await expect(page.getByRole("button", { name: /^Got it/ })).toBeVisible();
});
