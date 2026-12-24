// Dictionary pages, against the built site with the real data (npm run data first).
import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { answered, failed, failMeanings, FATHER, NOT_CHECKED, serveMeanings, settle } from "./meanings";

const PATER_LEMMA = "πατήρ"; // πατήρ

// What a sighted reader sees: the text without what is there only for screen readers
const seen = (l: Locator) =>
  l.evaluate((el) => {
    const copy = el.cloneNode(true) as HTMLElement;
    copy.querySelectorAll(".visually-hidden").forEach((x) => x.remove());
    return (copy.textContent ?? "").replace(/\s+/g, " ").trim();
  });
const exactly = (text: string) => new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`);
const group = (page: Page, chapter: string) =>
  page.locator("details.occ").filter({ has: page.locator("summary .ch", { hasText: exactly(chapter) }) });

test('a dictionary page shows the checked meaning above "Usually translates"', async ({ page }) => {
  await serveMeanings(page);
  const [response] = await Promise.all([answered(page), page.goto(`word/?l=${FATHER}`)]);
  expect(response.ok()).toBe(true);
  const meaning = page.locator(".meaning");
  await expect(meaning.locator(".ours")).toHaveText("Meaning: father");
  await expect(meaning.locator(".ours + .status")).toContainText(NOT_CHECKED);
  expect(await seen(meaning.locator(".more-meaning"))).toBe('Of a human father, and of God as Father, as in Отьче нашь, "our Father".');
  // above the Greek: our meaning, then "Usually translates", then Dodson's label
  const order = await meaning.locator(".ours, .status, .usually, .src").evaluateAll((els) => els.map((e) => e.className.split(" ")[0]));
  expect(order).toEqual(["ours", "status", "usually", "src"]);
  await expect(meaning.locator(".usually")).toContainText("Usually translates Greek πατήρ: father, Father, ancestor");
  // the report names the file to correct, with the word's id
  const href = await page.getByRole("link", { name: "Report a mistake" }).getAttribute("href");
  expect(/\nWhere: (.*)\n/.exec(new URL(href!).searchParams.get("body")!)![1]).toBe(`Dictionary (${FATHER}, content/meanings.json)`);
});

test("a dictionary page whose meanings can't be fetched shows the Greek meaning", async ({ page }) => {
  await failMeanings(page);
  await Promise.all([failed(page), page.goto(`word/?l=${FATHER}`)]);
  await expect(page.locator(".usually")).toContainText("Usually translates Greek πατήρ");
  await settle(page);
  await expect(page.locator(".ours")).toHaveCount(0);
  await expect(page.locator(".meaning .status")).toHaveCount(0);
  await expect(page.getByRole("alert")).toHaveCount(0);
  const href = await page.getByRole("link", { name: "Report a mistake" }).getAttribute("href");
  expect(/\nWhere: (.*)\n/.exec(new URL(href!).searchParams.get("body")!)![1]).toBe(`Dictionary (${FATHER})`);
});

test("the dictionary page with our meaning passes axe in light and dark", async ({ page }) => {
  await serveMeanings(page);
  await Promise.all([answered(page), page.goto(`word/?l=${FATHER}`)]);
  await expect(page.locator(".ours")).toHaveText("Meaning: father");
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`), scheme).toEqual([]);
  }
});

test("a dictionary page shows today's headword once its word is checked", async ({ page }) => {
  const HEADWORDS = "**/data/treebank/headwords.json";
  const data = JSON.parse(readFileSync(new URL("../../public/data/treebank/headwords.json", import.meta.url), "utf8"));
  // with no hand work checked, only the old headword shows. Wait for the headwords to be answered and the page to draw.
  await page.route(HEADWORDS, (route) => route.fulfill({ json: { ...data, checked: [] } }));
  const [first] = await Promise.all([page.waitForResponse(HEADWORDS), page.goto(`word/?l=${FATHER}`)]);
  expect(first.ok()).toBe(true);
  expect(await seen(page.locator("h1.headword"))).toBe("отьць");
  await settle(page);
  await expect(page.locator(".todays")).toHaveCount(0);
  // the same page with the word checked shows today's headword under the old one, which is a word of Matthew 10:21
  await page.unroute(HEADWORDS);
  await page.route(HEADWORDS, (route) => route.fulfill({ json: { ...data, checked: [FATHER] } }));
  await Promise.all([page.waitForResponse(HEADWORDS), page.goto(`word/?l=${FATHER}`)]);
  expect(await seen(page.locator(".todays"))).toBe("Today's text: ѻ҆те́цъ");
  const order = await page.locator("h1.headword, .todays, .pos").evaluateAll((els) => els.map((e) => e.className.split(" ")[0]));
  expect(order).toEqual(["headword", "todays", "pos"]);
  // headwords that can't be fetched leave the page as it was
  await page.unroute(HEADWORDS);
  await page.route(HEADWORDS, (route) => route.abort());
  await Promise.all([page.waitForEvent("requestfailed", (r) => r.url().includes("/treebank/headwords.json")), page.goto(`word/?l=${FATHER}`)]);
  expect(await seen(page.locator("h1.headword"))).toBe("отьць");
  await settle(page);
  await expect(page.locator(".todays")).toHaveCount(0);
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("the dictionary page for отьць", async ({ page }) => {
  await page.goto("word/?l=L18ab257755");
  const h1 = page.getByRole("heading", { level: 1 });
  expect(await seen(h1)).toBe("отьць");
  await expect(page).toHaveTitle("отьць · Iskoni");
  await expect(page.locator(".pos")).toHaveText("noun");
  await expect(page.locator(".freq")).toHaveText("336 times · the 41st most common word");
  // the Greek-based meaning, labeled, then the Greek equivalents with counts and meanings
  await expect(page.locator(".meaning")).toContainText(`Usually translates Greek ${PATER_LEMMA}: father, Father, ancestor`);
  await expect(page.locator(".meaning .src")).toHaveText("Dodson's Greek–English lexicon, not yet checked");
  await expect(page.locator(".greek-list li").first()).toContainText(`${PATER_LEMMA} 304`);
  await expect(page.locator(".greek-list li").first()).toContainText("father, Father, ancestor");
  // the forms: the vocative singular cell holds Отьче
  const table = page.locator("table.forms").first();
  await expect(table.locator("caption")).toHaveText("noun");
  await expect(table.locator("thead th")).toHaveText(["singular", "dual", "plural"]);
  const vocative = table.locator("tbody tr").nth(6);
  await expect(vocative.locator("th")).toHaveText("vocative");
  expect(await seen(vocative.locator("td").first())).toContain("Отьче 4");
  // occurrences, grouped by chapter with counts, in canonical order
  const first = page.locator("details.occ summary").first();
  await expect(first.locator(".ch")).toHaveText("Matthew 4");
  await expect(group(page, "Matthew 6").locator("summary .n")).toHaveText("23");
  await expect(page.getByRole("link", { name: "Report a mistake" })).toHaveAttribute("href", /L18ab257755/);
});

test("occurrences open the verse in the reader", async ({ page }) => {
  await page.goto("word/?l=L18ab257755");
  const matt6 = group(page, "Matthew 6");
  await matt6.locator("summary").click();
  const v9 = matt6.getByRole("link", { name: "Matthew 6:9", exact: true }).first();
  await expect(v9).toBeVisible();
  // each verse's words, with the word marked
  const item = matt6.locator("li").filter({ has: page.getByRole("link", { name: "Matthew 6:9", exact: true }) }).first();
  expect(await seen(item.locator("mark").first())).toMatch(/^(Отьче|Ѡтьче)$/);
  await v9.click();
  await expect(page).toHaveURL(/read\/\?c=MATT\.6&v=9(&|$)/);
  await expect(page.getByRole("group", { name: "Matthew 6:9", exact: true })).toHaveClass(/\bhl\b/);
});

test("a placeholder's page says its dictionary form is not settled", async ({ page }) => {
  await page.goto("word/?l=Lfb30db639a");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dictionary form not settled yet");
  await expect(page.locator("table.forms")).toContainText("Вѣхъ");
  await expect(group(page, "Psalm 24 (25)").locator("summary .n")).toHaveText("1");
  await expect(page.locator("main")).not.toContainText("FIXME");
  await expect(page).not.toHaveTitle(/FIXME/);
});

test("an unknown word id says so", async ({ page }) => {
  for (const address of ["word/?l=L0000000000", "word/?l=nonsense", "word/"]) {
    await page.goto(address);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("No such dictionary word");
    await expect(page).toHaveTitle("No such dictionary word · Iskoni");
    await expect(page.getByRole("link", { name: "Search the dictionary" })).toHaveAttribute("href", /search\/$/);
  }
});

test("a word's page fits 320 pixels without sideways scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("word/?l=L2c3ee644a1");
  await expect(page.locator("table.forms").first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("a table of forms wider than the screen can be scrolled from the keyboard", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("word/?l=L2ce5d15f97"); // глаголати
  const wrap = (caption: string) => page.locator(".table-wrap").filter({ has: page.locator("caption", { hasText: exactly(caption) }) });
  // the imperfect is wider than the screen: its frame takes the focus, named by its caption
  const imperfect = wrap("imperfect");
  await expect(imperfect).toHaveAttribute("tabindex", "0");
  await expect(imperfect).toHaveAttribute("role", "group");
  await expect(imperfect).toHaveAccessibleName("imperfect");
  await imperfect.focus();
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => imperfect.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  // the imperative fits, so it is not a stop on the way
  await expect(wrap("imperative")).not.toHaveAttribute("tabindex");
  await expect(wrap("imperative")).not.toHaveAttribute("role");
  // on a wide screen every table fits
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(imperfect).not.toHaveAttribute("tabindex");
});
