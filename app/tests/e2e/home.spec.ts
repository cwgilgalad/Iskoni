import { expect, test, type Page } from "@playwright/test";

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
  // no chapter can be seen or reached until its book opens
  await expect(page.locator("main").getByRole("link")).toHaveCount(0);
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
