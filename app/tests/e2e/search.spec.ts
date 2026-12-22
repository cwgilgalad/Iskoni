// Search and the letter keyboard, against the built site with the real data (npm run data first).
import { expect, test, type Locator, type Page } from "@playwright/test";

const box = (page: Page) => page.getByRole("searchbox", { name: "Search for a word or a verse" });
const results = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const letters = (page: Page) => page.getByRole("toolbar", { name: "Slavonic letters" });
const toggle = (page: Page) => page.getByRole("button", { name: "Slavonic letters" });

// What a sighted reader sees: the text without what is there only for screen readers
const seen = (l: Locator) =>
  l.evaluate((el) => {
    const copy = el.cloneNode(true) as HTMLElement;
    copy.querySelectorAll(".visually-hidden").forEach((x) => x.remove());
    return (copy.textContent ?? "").replace(/\s+/g, " ").trim();
  });

test("отче finds the dictionary word отьць and verses of today's text", async ({ page }) => {
  await page.goto("search/");
  await box(page).fill("отче");
  const words = results(page, "Dictionary words");
  const first = words.getByRole("listitem").first();
  expect(await seen(first)).toBe("отьць noun · 335 times");
  await expect(first.getByRole("link")).toHaveAttribute("href", /word\/\?l=L18ab257755$/);
  // today's text spells it out in Luke 15:12, and the link opens the reader with today's text
  const luke = results(page, "Today's text").getByRole("link", { name: "Luke 15:12" });
  await expect(luke).toHaveAttribute("href", /read\/\?c=LUKE\.15&v=12&today=1$/);
  await expect(page.getByRole("status")).toContainText("verses of today's text");
});

test("today's abbreviated words are found by their letters", async ({ page }) => {
  await page.goto("search/");
  await box(page).fill("оче");
  const mt = results(page, "Today's text").getByRole("link", { name: "Matthew 6:9" });
  await expect(mt).toHaveAttribute("href", /read\/\?c=MATT\.6&v=9&today=1$/);
  await mt.click();
  await expect(page).toHaveURL(/read\/\?c=MATT\.6&v=9&today=1$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Matthew 6");
});

test("a verse reference opens the reader", async ({ page }) => {
  await page.goto("search/");
  await box(page).fill("Mt 6:9");
  await expect(results(page, "Verse").getByRole("link", { name: "Matthew 6:9" })).toHaveAttribute("href", /read\/\?c=MATT\.6&v=9$/);
  await box(page).press("Enter");
  await expect(page).toHaveURL(/read\/\?c=MATT\.6&v=9$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Matthew 6");
  // back in search, the reference is still there
  await page.goBack();
  await expect(box(page)).toHaveValue("Mt 6:9");
});

test("a reference to a chapter that isn't here says so", async ({ page }) => {
  await page.goto("search/");
  await box(page).fill("Mt 29");
  await expect(results(page, "Verse")).toContainText("There's no Matthew 29 here: Matthew has 28 chapters.");
  await box(page).press("Enter");
  await expect(page).toHaveURL(/search\/\?q=Mt(\+|%20)29$/);
});

test("the letter keyboard types ѣ where the caret is", async ({ page }) => {
  await page.goto("search/");
  const b = box(page);
  await b.fill("свтъ");
  await b.evaluate((el: HTMLInputElement) => el.setSelectionRange(2, 2));
  await toggle(page).click();
  await expect(toggle(page)).toHaveAttribute("aria-expanded", "true");
  await expect(letters(page).getByRole("button")).toHaveCount(19);
  await letters(page).getByRole("button", { name: "yat ѣ" }).click();
  await expect(b).toHaveValue("свѣтъ");
  await expect(b).toBeFocused();
  expect(await b.evaluate((el: HTMLInputElement) => [el.selectionStart, el.selectionEnd])).toEqual([3, 3]);
  // the search follows the box
  const first = results(page, "Dictionary words").getByRole("listitem").first();
  expect((await seen(first)).startsWith("свѣтъ")).toBe(true);
});

test("the letter keyboard works from the keyboard", async ({ page }) => {
  await page.goto("search/");
  const b = box(page);
  await b.fill("вра");
  await b.evaluate((el: HTMLInputElement) => el.setSelectionRange(1, 1));
  await b.press("Tab");
  await expect(toggle(page)).toBeFocused();
  await page.keyboard.press("Enter");
  // the letters are one stop: Tab reaches the first, the arrows move along them
  await page.keyboard.press("Tab");
  await expect(letters(page).getByRole("button", { name: "yat ѣ" })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(letters(page).getByRole("button", { name: "big yus ѫ" })).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Enter");
  await expect(b).toHaveValue("вѣра");
  await expect(b).toBeFocused();
  expect(await b.evaluate((el: HTMLInputElement) => el.selectionStart)).toBe(2);
  // Escape closes the letters and leaves the box as it is
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Escape");
  await expect(letters(page)).toHaveCount(0);
  await expect(toggle(page)).toBeFocused();
});

test("search keeps its query in the address", async ({ page }) => {
  await page.goto("search/");
  await box(page).fill("отче");
  await expect.poll(() => new URL(page.url()).searchParams.get("q")).toBe("отче");
  await page.reload();
  await expect(box(page)).toHaveValue("отче");
  await expect(results(page, "Dictionary words").getByRole("link").first()).toHaveAttribute("href", /L18ab257755$/);
  await expect(page).toHaveTitle("отче · Search · Iskoni");
});

test("what is typed before the page is ready is searched", async ({ page }) => {
  // hold the search island's code back, so the box is typed in before the island runs
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/_astro/Search.*.js", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("search/", { waitUntil: "domcontentloaded" });
  await box(page).fill("отче");
  release();
  await expect(box(page)).toHaveValue("отче");
  await expect(results(page, "Dictionary words").getByRole("link").first()).toHaveAttribute("href", /L18ab257755$/);
  await expect.poll(() => new URL(page.url()).searchParams.get("q")).toBe("отче");
});

test("a common word lists its first hundred verses, and all of them on request", async ({ page }) => {
  await page.goto("search/?q=не");
  const today = results(page, "Today's text");
  await expect(today.getByRole("link")).toHaveCount(100);
  // only the first 50 dictionary words are listed
  await expect(results(page, "Dictionary words").getByRole("link")).toHaveCount(50);
  await expect(results(page, "Dictionary words")).toContainText("Only the first 50 are listed");
  const more = today.getByRole("button", { name: /^Show all [0-9,]+ verses$/ });
  const total = Number((await more.textContent())!.replace(/[^0-9]/g, ""));
  expect(total).toBeGreaterThan(1000);
  await more.click();
  await expect(today.getByRole("link")).toHaveCount(total);
  // the button is gone: focus is on the first verse it showed
  await expect(today.getByRole("link").nth(100)).toBeFocused();
});

test("a psalm typed by the number most English Bibles give it is offered too", async ({ page }) => {
  await page.goto("search/");
  await box(page).fill("Ps 51");
  const verse = results(page, "Verse");
  await expect(verse.getByRole("link").first()).toHaveText("Psalm 51 (52)");
  await expect(verse).toContainText("If you meant Psalm 51 as most English Bibles number it, that's Psalm 50 (51) here.");
  await expect(verse.getByRole("link", { name: "Psalm 50 (51)" })).toHaveAttribute("href", /read\/\?c=PS\.50$/);
});

test("a search that couldn't be loaded says nothing about the one before it", async ({ page }) => {
  await page.goto("search/");
  const box = page.getByRole("searchbox");
  await box.fill("отьць");
  await expect(page.locator(".search").getByRole("status")).toContainText("dictionary word");
  await page.route("**/data/*/search/*.json", (route) => route.abort("internetdisconnected"));
  await box.fill("богъ");
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  // the words of the first search are still here
  await box.fill("отьць");
  await expect(page.locator(".search").getByRole("status")).toContainText("dictionary word");
  await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);
});

test("words that find nothing say so, with what search takes", async ({ page }) => {
  await page.goto("search/?q=father");
  await expect(page.getByRole("status")).toHaveText(/^Nothing found for “father”\./);
  await box(page).fill("отче наш");
  await expect(page.getByRole("status")).toContainText("one word at a time");
  await box(page).fill("о");
  await expect(page.getByRole("status")).toHaveText("Type at least two letters.");
});

test.describe("at 320 pixels wide", () => {
  test.use({ viewport: { width: 320, height: 640 } });
  test("the search page fits, with its letters open", async ({ page }) => {
    await page.goto("search/?q=же");
    await expect(results(page, "Today's text").getByRole("link")).toHaveCount(100);
    await toggle(page).click();
    await expect(letters(page)).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBe(0);
  });
});
