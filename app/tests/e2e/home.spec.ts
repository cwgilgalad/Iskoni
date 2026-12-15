import { expect, test, type Page } from "@playwright/test";
import { cards } from "./idb";

const GOSPELS = [["Matthew", 28], ["Mark", 16], ["Luke", 24], ["John", 21]] as const;
const book = (page: Page, name: string) => page.getByRole("button", { name });
/** The chapters a book's button shows, wherever it puts them. */
const grid = async (page: Page, name: string) => page.locator(`[id="${await book(page, name).getAttribute("aria-controls")}"]`);

async function open(page: Page, name: string) {
  await book(page, name).click();
  await expect(book(page, name)).toHaveAttribute("aria-expanded", "true");
  return grid(page, name);
}

test("the home page offers the five books, and a book opens its chapters", async ({ page }) => {
  await page.goto("./");
  await expect(page).toHaveTitle("Iskoni");
  for (const name of ["Matthew", "Mark", "Luke", "John", "Psalms"]) await expect(book(page, name)).toHaveAttribute("aria-expanded", "false");
  // no chapter can be seen or reached until its book opens: a newcomer's one link is to the course
  await expect(page.locator("main").getByRole("link")).toHaveText(["Start the course"]);
  let chapters = 0;
  for (const [name, count] of GOSPELS) {
    await expect((await open(page, name)).getByRole("link")).toHaveCount(count);
    chapters += count;
  }
  expect(chapters).toBe(89);
  const matthew = await grid(page, "Matthew");
  await expect(matthew.getByRole("link", { name: "Matthew 1, not in the old manuscripts" })).toHaveText("1");
  await expect(matthew).toContainText("Matthew 1 and 2 aren't in the old manuscripts: they show today's text only.");
  const psalms = await open(page, "Psalms");
  await expect(psalms.getByRole("link")).toHaveCount(151);
  await expect(psalms.getByRole("link").last()).toHaveText("151");
  await expect(psalms.getByRole("link", { name: "Psalm 1, not in the Sinai Psalter" })).toHaveText("1");
  await expect(psalms).toContainText("Psalm 1 isn't in the Sinai Psalter: it shows today's text only.");
  // a book closes again
  await book(page, "Mark").click();
  await expect(book(page, "Mark")).toHaveAttribute("aria-expanded", "false");
  await expect(await grid(page, "Mark")).toBeHidden();
  // a chapter opens in the reader
  await psalms.getByRole("link", { name: "Psalm 50 (51)", exact: true }).click();
  await expect(page).toHaveURL(/read\/\?c=PS\.50$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Psalm 50 (51)");
});

test("the home page offers the course to a newcomer, and continues where you left off", async ({ page }) => {
  await page.goto("./");
  const line = page.locator(".course-line");
  await expect(line).toHaveText("New to Old Church Slavonic? Start the course");
  await expect(line.getByRole("link", { name: "Start the course" })).toHaveAttribute("href", /\/course\/$/);
  // a tapped word is progress, though the course isn't started
  await page.goto("read/?c=MATT.6&v=9");
  const otche = page.getByRole("group", { name: "Matthew 6:9", exact: true }).locator("button.w").nth(5);
  await expect(otche).toHaveText("Отьче");
  await otche.click();
  await expect.poll(async () => Object.keys(await cards(page))).toContain("w:L18ab257755");
  await page.goto("./");
  await expect(line).toHaveText("Start the course · 1 card to review");
  await expect(line.getByRole("link", { name: "1 card to review" })).toHaveAttribute("href", /\/review\/$/);
  // a chapter step done
  await page.goto("chapter/?n=1&s=words");
  await page.getByRole("button", { name: /^Add these \d+ words to my review$/ }).click();
  await expect(page.locator(".steps li").nth(1)).toHaveClass(/done/);
  await page.goto("./");
  await expect(line).toHaveText("Continue with chapter 1 · 20 cards to review");
  await expect(line.getByRole("link", { name: "Continue with chapter 1" })).toHaveAttribute("href", /\/chapter\/\?n=1$/);
  await line.getByRole("link", { name: "20 cards to review" }).click();
  await expect(page.getByText("20 cards today", { exact: false })).toBeVisible();
});

test("continue reading returns to the last chapter", async ({ page }) => {
  await page.goto("read/?c=PS.50");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Psalm 50 (51)");
  await page.goto("./");
  const go = page.getByRole("link", { name: "Continue reading: Psalm 50 (51)" });
  await expect(go).toBeVisible();
  await go.click();
  await expect(page).toHaveURL(/read\/\?c=PS\.50$/);
});

test("the search box searches, with its Slavonic letters", async ({ page }) => {
  await page.goto("./");
  const box = page.getByRole("searchbox", { name: "Search for a word or a verse" });
  await page.getByRole("button", { name: "Slavonic letters" }).click();
  await page.getByRole("toolbar", { name: "Slavonic letters" }).getByRole("button", { name: "yat ѣ" }).click();
  await expect(box).toHaveValue("ѣ");
  await box.fill("отче");
  await box.press("Enter");
  await expect(page).toHaveURL(/search\/\?q=%D0%BE%D1%82%D1%87%D0%B5$/);
  await expect(page.getByRole("heading", { name: "Dictionary words" })).toBeVisible();
});

test.describe("at 320 pixels wide", () => {
  test.use({ viewport: { width: 320, height: 640 } });
  test("the home page fits, with the Psalms open", async ({ page }) => {
    await page.goto("./");
    await expect((await open(page, "Psalms")).getByRole("link")).toHaveCount(151);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });
});
