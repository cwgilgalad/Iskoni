// Handouts, against the built site with the real data (npm run data first).
import { expect, test, type Locator } from "@playwright/test";
import { answered, noMeanings, serveMeanings } from "./meanings";

const LORDS_PRAYER = "handout/?c=MATT.6&from=9&to=13&parts=old,today,il,tr,notes";
// Greek is written with escapes, in NFC, as the data has it
const PATER_LEMMA = "\u03c0\u03b1\u03c4\u03ae\u03c1"; // πατήρ
const GAP_NOTE = "No old text survives for this verse in the data. Today's text is shown instead.";

// What a sighted reader sees: the text without what is there only for screen readers
const seen = (l: Locator) =>
  l.evaluate((el) => {
    const copy = el.cloneNode(true) as HTMLElement;
    copy.querySelectorAll(".visually-hidden").forEach((x) => x.remove());
    return (copy.textContent ?? "").replace(/\s+/g, " ").trim();
  });

test("a handout of the Lord's Prayer has the chosen parts and the credits", async ({ page }) => {
  // without meanings of ours, the word list gives the Greek ones, and the credits name Dodson's lexicon
  await noMeanings(page);
  await page.goto(LORDS_PRAYER);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Matthew 6:9–13");
  await expect(page).toHaveTitle("Matthew 6:9–13 · Handout · Iskoni");
  await page.emulateMedia({ media: "print" });
  // verses 9–13 only, and nothing of the site or the controls
  const verses = page.locator(".handout .hv");
  await expect(verses.locator(".vn")).toHaveText(["9", "10", "11", "12", "13"]);
  await expect(page.locator("header.site")).toBeHidden();
  await expect(page.locator("footer.site")).toBeHidden();
  await expect(page.locator(".handout-controls")).toBeHidden();
  // each part chosen
  const nine = verses.first();
  expect(await seen(nine.locator("p.old"))).toContain("Отьче");
  await expect(nine.locator("p.old .gk").first()).toBeVisible();
  await expect(nine.locator("p.today")).toBeVisible();
  await expect(nine.locator("p.tr")).toContainText("Our Father which art in heaven");
  await expect(page.locator(".wordlist")).toBeVisible();
  // the credits always print
  const credits = page.locator(".credits");
  await expect(credits).toBeVisible();
  await expect(credits).toContainText("Codex Zographensis");
  await expect(credits).toContainText("CC BY-NC-SA 4.0");
  await expect(credits).toContainText("Elizabeth Bible, 1751 (Ponomar project, GPL-3.0)");
  await expect(credits).toContainText("King James Version");
  await expect(credits).toContainText("Dodson's Greek–English lexicon (CC0)");
  await expect(credits).toContainText("Made with Iskoni");
  await expect(credits).toContainText("/handout/?c=MATT.6&from=9&to=13&parts=old,today,il,tr,notes");

  // the parts follow the checkboxes, and the address follows them
  await page.emulateMedia({ media: "screen" });
  await page.getByRole("checkbox", { name: "Today's text" }).uncheck();
  await expect(nine.locator("p.today")).toHaveCount(0);
  await expect(credits).not.toContainText("Elizabeth Bible");
  await page.getByRole("checkbox", { name: "Word list" }).uncheck();
  await expect(page.locator(".wordlist")).toHaveCount(0);
  await expect.poll(() => new URL(page.url()).searchParams.get("parts")).toBe("old,il,tr");
  await expect(credits).toContainText("/handout/?c=MATT.6&from=9&to=13&parts=old,il,tr");
  // and so do the verses
  await page.getByRole("spinbutton", { name: "To verse" }).fill("10");
  await page.getByRole("spinbutton", { name: "To verse" }).press("Tab");
  await expect(verses.locator(".vn")).toHaveText(["9", "10"]);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Matthew 6:9–10");
});

test("the word list holds each word of the passage once", async ({ page }) => {
  // without meanings of ours, each row gives the Greek meaning
  await noMeanings(page);
  await page.goto("handout/?c=MATT.6&from=9&to=13&parts=old,notes");
  const rows = page.locator(".wordlist tbody tr");
  await expect(rows.first()).toBeVisible();
  const entries = await rows.evaluateAll((trs) =>
    trs.map((tr) =>
      Array.from(tr.querySelectorAll("td"), (td) => {
        const copy = td.cloneNode(true) as HTMLElement;
        copy.querySelectorAll(".visually-hidden").forEach((x) => x.remove());
        return (copy.textContent ?? "").trim();
      }),
    ),
  );
  const keys = entries.map(([word, dict, grammar]) => `${word.toLowerCase()} ${dict} ${grammar}`);
  expect(new Set(keys).size).toBe(keys.length);
  // и comes five times in the prayer: four times as the conjunction "and", once as the adverb
  // "also", two dictionary words in the treebank, so one row for each
  expect(entries.filter(([w]) => w === "и").map(([, , grammar]) => grammar)).toEqual(["conjunction", "adverb"]);
  const otche = entries.find(([w]) => w === "Отьче")!;
  expect(otche.slice(1)).toEqual(["отьць", "noun · vocative singular", `${PATER_LEMMA}: father, Father, ancestor`]);
  await expect(page.locator(".wordlist")).toContainText("Dodson's Greek–English lexicon, not yet checked");

  // a word whose dictionary form isn't settled says so
  await page.goto("handout/?c=PS.24&from=19&to=19&parts=old,notes");
  const vex = page.locator(".wordlist tbody tr").filter({ hasText: "Вѣхъ" });
  await expect(vex.locator("td").nth(1)).toHaveText("dictionary form not settled yet");
});

test("the handout prints to PDF", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "only Chromium makes PDFs");
  await page.goto("handout/?c=MATT.6&from=9&to=13&parts=old,today,tr");
  await expect(page.locator(".handout .hv")).toHaveCount(5);
  await page.evaluate(() => document.fonts.ready);
  const pdf = await page.pdf({ format: "A4" });
  const pages = pdf.toString("latin1").match(/\/Type\s*\/Page\b(?!s)/g) ?? [];
  expect(pages).toHaveLength(1);
});

test("a handout range past the chapter's end is cut to the chapter", async ({ page }) => {
  await page.goto("handout/?c=MATT.6&from=30&to=99");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Matthew 6:30–34");
  await expect(page.locator(".handout .hv .vn")).toHaveText(["30", "31", "32", "33", "34"]);
  await expect(page.getByRole("spinbutton", { name: "From verse" })).toHaveValue("30");
  await expect(page.getByRole("spinbutton", { name: "To verse" })).toHaveValue("34");

  await page.goto("handout/?c=MATT.6&from=13&to=9");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("No such verses");
  await expect(page.locator(".handout")).toContainText("Matthew 6 has verses 1 to 34.");
  await expect(page.locator(".handout .hv")).toHaveCount(0);
});

test("the reader's Make a handout starts from its verse and its switches", async ({ page }) => {
  await page.goto("read/?c=MATT.6&v=9&today=1");
  await page.getByRole("link", { name: "Make a handout" }).click();
  await expect(page).toHaveURL(/handout\/\?c=MATT\.6&from=9&to=9&parts=old,today$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Matthew 6:9");
});

test("Print or save as PDF opens the print dialog", async ({ page }) => {
  await page.goto(LORDS_PRAYER);
  await expect(page.locator(".handout .hv")).toHaveCount(5);
  await page.evaluate(() => {
    (window as unknown as { printed: number }).printed = 0;
    window.print = () => void (window as unknown as { printed: number }).printed++;
  });
  await page.getByRole("button", { name: "Print or save as PDF" }).click();
  expect(await page.evaluate(() => (window as unknown as { printed: number }).printed)).toBe(1);
});

test("verses with no old text show today's text, with a note", async ({ page }) => {
  await page.goto("handout/?c=MATT.1&from=1&to=2");
  const verses = page.locator(".handout .hv");
  await expect(verses).toHaveCount(2);
  await expect(verses.first().locator(".gap-note")).toHaveText(GAP_NOTE);
  await expect(verses.first().locator("p.today")).toBeVisible();
  await expect(page.locator(".credits")).toContainText("Elizabeth Bible, 1751 (Ponomar project, GPL-3.0)");
});

test("an address that names no chapter says so", async ({ page }) => {
  await page.goto("handout/?c=MATT.99");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("No such chapter");
  await expect(page.getByRole("link", { name: "Choose one on the home page" })).toBeVisible();
});

test.describe("at 320 pixels wide", () => {
  test.use({ viewport: { width: 320, height: 640 } });
  test("a handout with every part fits", async ({ page }) => {
    await page.goto(LORDS_PRAYER);
    await expect(page.locator(".wordlist tbody tr").first()).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBe(0);
  });
});

test("a word list wider than the screen can be scrolled from the keyboard", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(LORDS_PRAYER);
  await expect(page.locator(".wordlist tbody tr").first()).toBeVisible();
  const wrap = page.locator(".wordlist .table-wrap");
  await expect(wrap).toHaveAttribute("tabindex", "0");
  await expect(wrap).toHaveAttribute("role", "group");
  await expect(wrap).toHaveAccessibleName("Words");
  await wrap.focus();
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => wrap.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  // on a wide screen it fits, and is not a stop on the way
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(wrap).not.toHaveAttribute("tabindex");
  await expect(wrap).not.toHaveAttribute("role");
});

test("the word list shows the checked meaning, and the credits name it", async ({ page }) => {
  await serveMeanings(page);
  await Promise.all([answered(page), page.goto("handout/?c=MATT.6&from=9&to=9&parts=old,il,notes")]);
  const rows = page.locator(".wordlist tbody tr");
  await expect(rows.filter({ hasText: "Отьче" }).first().locator("td").nth(3)).toHaveText("father");
  // a word with no meaning of ours keeps its Greek
  await expect(rows.filter({ hasText: "нашь" }).first().locator('td [lang="grc"]')).toHaveCount(1);
  await expect(page.locator(".credits li").filter({ has: page.locator(".what", { hasText: /^Meanings:$/ }) })).toHaveText("Meanings: Iskoni, CC BY-SA 4.0. Not yet checked by a specialist.");
});
