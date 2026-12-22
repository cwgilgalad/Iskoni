// Word notes, against the built site with the real data (npm run data first).
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { translit } from "../../src/lib/translit";
import { draftUnits } from "./drafts";
import { answered, DODSON, failed, failMeanings, FATHER, NOT_CHECKED, noMeanings, serveMeanings, settle } from "./meanings";

// Greek is written with escapes, in NFC, as the data has it
const PATER = "πάτερ"; // πάτερ
const PATER_LEMMA = "πατήρ"; // πατήρ

const note = (page: Page) => page.getByRole("dialog");
const words = (page: Page, name: string) => page.getByRole("group", { name, exact: true }).locator("button.w");

// What a sighted reader sees: the text without what is there only for screen readers
const seen = (l: Locator) =>
  l.evaluate((el) => {
    const copy = el.cloneNode(true) as HTMLElement;
    copy.querySelectorAll(".visually-hidden").forEach((x) => x.remove());
    return (copy.textContent ?? "").replace(/\s+/g, " ").trim();
  });

async function openOtche(page: Page): Promise<Locator> {
  await page.goto("read/?c=MATT.6&v=9");
  const otche = words(page, "Matthew 6:9").nth(5);
  await expect(otche).toHaveText("Отьче");
  await otche.click();
  await expect(note(page)).toBeVisible();
  return otche;
}

test("tapping a word opens its note, short answer first", async ({ page }) => {
  // a word without a meaning of ours: the Greek meaning is its short answer
  await noMeanings(page);
  await openOtche(page);
  const n = note(page);
  // named for screen readers in Latin letters, like the word itself
  await expect(n).toHaveAccessibleName(translit("Отьче"));
  await expect(n.locator(".head .form")).toContainText("Отьче");
  await expect(n.locator(".gloss")).toHaveText(`Greek ${PATER} (${PATER_LEMMA}): father, Father, ancestor`);
  await expect(n.locator(".gloss [lang=grc]")).toHaveText([PATER, PATER_LEMMA]);
  await expect(n.locator(".gloss + .src")).toHaveText("Dodson's Greek–English lexicon, not yet checked");
  expect(await seen(n.locator(".dict"))).toBe("from отьць");
  await expect(n.locator(".dict a")).toHaveAttribute("href", /word\/\?l=L18ab257755$/);
  await expect(n.locator(".grammar")).toHaveText("noun · vocative singular");
  // the short answer comes first, in this order, and the detail waits for "More"
  const order = await n.locator(".head, .gloss, .dict, .grammar").evaluateAll((els) => els.map((e) => e.className.split(" ")[0]));
  expect(order).toEqual(["head", "gloss", "dict", "grammar"]);
  await expect(n.locator(".detail")).toHaveCount(0);
  await expect(n.getByRole("button", { name: "More" })).toHaveAttribute("aria-expanded", "false");
});

/** The text of a report's "Where" line, from the link a note offers. */
async function reported(n: Locator): Promise<string> {
  const url = new URL((await n.getByRole("link", { name: "Report a mistake" }).getAttribute("href"))!);
  return /\nWhere: (.*)\n/.exec(url.searchParams.get("body")!)![1];
}

test("a word note shows the checked meaning and says a specialist hasn't checked it", async ({ page }) => {
  // axe takes several seconds over a chapter's words, and Firefox and WebKit take longer
  test.setTimeout(60_000);
  await serveMeanings(page);
  await page.goto("read/?c=MATT.6&v=9");
  const otche = words(page, "Matthew 6:9").nth(5);
  await expect(otche).toHaveText("Отьче");
  const [response] = await Promise.all([answered(page), otche.click()]);
  expect(response.ok()).toBe(true);
  const n = note(page);
  // the short answer is ours, with what its check says, and not Dodson's
  await expect(n.locator(".gloss")).toHaveText("father");
  await expect(n.locator(".gloss + .status")).toContainText(NOT_CHECKED);
  await expect(n.locator(".status").getByRole("link", { name: "How the course is checked" })).toBeVisible();
  await expect(n).not.toContainText(DODSON);
  await expect(n.locator(".gloss [lang=grc]")).toHaveCount(0);
  // the Greek and our longer note wait in More
  await n.getByRole("button", { name: "More" }).click();
  const detail = n.locator(".detail");
  await expect(detail).toContainText("Greek πάτερ, from πατήρ");
  expect(await seen(detail)).toContain("Meaning Of a human father, and of God as Father, as in Отьче нашь, \"our Father\".");
  await expect(detail.locator("em [lang=cu]")).toHaveText("Отьче нашь");
  // the report names the file to correct and the word's id, with the word's own
  expect(await reported(n)).toBe(`Matthew 6:9 (zogr:3523813, ${FATHER}, content/meanings.json)`);
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((x) => x.target.join(" ")).join(" | ")}`), scheme).toEqual([]);
  }
});

test("a word note whose meanings can't be fetched shows the Greek meaning", async ({ page }) => {
  await failMeanings(page);
  await page.goto("read/?c=MATT.6&v=9");
  const otche = words(page, "Matthew 6:9").nth(5);
  await expect(otche).toHaveText("Отьче");
  await Promise.all([failed(page), otche.click()]);
  const n = note(page);
  await expect(n.locator(".gloss")).toHaveText(`Greek ${PATER} (${PATER_LEMMA}): father, Father, ancestor`);
  await settle(page);
  await expect(n.locator(".gloss + .src")).toHaveText(DODSON);
  // no error, no status of ours, and a report that names no file of ours
  await expect(n.getByRole("alert")).toHaveCount(0);
  await expect(n.locator(".status")).toHaveCount(0);
  expect(await reported(n)).toBe("Matthew 6:9 (zogr:3523813)");
});

test("on a wide screen the note opens next to the word", async ({ page, isMobile }) => {
  test.skip(isMobile, "phones get the sheet");
  const otche = await openOtche(page);
  const word = (await otche.boundingBox())!;
  const box = (await note(page).boundingBox())!;
  expect(box.y).toBeGreaterThan(word.y + word.height - 1);
  expect(box.y).toBeLessThan(word.y + word.height + 24);
  expect(box.width).toBeLessThanOrEqual(340);
});

test("More adds the Greek, the manuscript spelling, the full tag and the sources", async ({ page }) => {
  await openOtche(page);
  const n = note(page);
  const more = n.getByRole("button", { name: "More" });
  await more.click();
  await expect(more).toHaveAttribute("aria-expanded", "true");
  const detail = n.locator(".detail");
  await expect(detail).toBeVisible();
  const text = await seen(detail);
  expect(text).toContain(`Greek ${PATER}, from ${PATER_LEMMA} · noun · vocative singular · Strong's G3962`);
  expect(text).toContain("Ѡ҃че · Codex Zographensis, about 1000");
  expect(text).toContain("Matthew 6:9");
  // Marianus writes Ѡ҅тьче; its reading spelling keeps the Ѡ
  expect(text).toContain("Codex Marianus: Ѡтьче");
  expect(text).toContain("Nb -s---mv--i");
  expect(text).toContain("Grammar, dictionary form and Greek link: PROIEL/TOROT treebank (CC BY-NC-SA 4.0)");
  expect(text).toContain("Greek meaning: Dodson's Greek–English lexicon (CC0), not yet checked");
  expect(text).toContain("Reading spelling: the abbreviation written out as the manuscripts spell the word in full");
  await more.click();
  await expect(n.locator(".detail")).toHaveCount(0);
});

test("a manuscript with a printed edition names it", async ({ page }) => {
  await page.goto("read/?c=MATT.6&v=1");
  await words(page, "Matthew 6:1").first().click();
  await note(page).getByRole("button", { name: "More" }).click();
  expect(await seen(note(page).locator(".detail"))).toContain("Edition Vatroslav Jagić (Berlin, 1883)");
});

test("Enter opens the note and Escape returns focus to the word", async ({ page }) => {
  await page.goto("read/?c=MATT.6&v=9");
  const otche = words(page, "Matthew 6:9").nth(5);
  await otche.focus();
  await page.keyboard.press("Enter");
  const n = note(page);
  await expect(n).toBeVisible();
  // focus moves into the note
  expect(await n.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(n).toHaveCount(0);
  await expect(otche).toBeFocused();
  await expect(otche).not.toHaveClass(/\bsel\b/);
  // the close button does the same
  await page.keyboard.press("Enter");
  await n.getByRole("button", { name: "Close" }).click();
  await expect(n).toHaveCount(0);
  await expect(otche).toBeFocused();
});

test("a tap outside closes the note, and another word opens its own", async ({ page }) => {
  const otche = await openOtche(page);
  const nash = words(page, "Matthew 6:9").nth(6);
  await nash.click();
  await expect(note(page)).toHaveCount(1);
  await expect(note(page).locator(".head .form")).toContainText("нашь");
  await expect(nash).toHaveClass(/\bsel\b/);
  await expect(otche).not.toHaveClass(/\bsel\b/);
  await page.getByRole("heading", { level: 1 }).click();
  await expect(note(page)).toHaveCount(0);
  await expect(nash).not.toHaveClass(/\bsel\b/);
});

test("Report a mistake links to a prefilled issue", async ({ page }) => {
  // a word without a meaning of ours, so the report names the word alone
  await noMeanings(page);
  await openOtche(page);
  const link = note(page).getByRole("link", { name: "Report a mistake" });
  // the versions arrive with version.json
  await expect(link).toHaveAttribute("href", /Data%3A%20[0-9a-f]{8}/);
  await expect(link).toHaveAttribute("href", /^https:\/\/github\.com\/cwgilgalad\/Iskoni\/issues\/new\?title=/);
  await expect(link).toHaveAttribute("href", /zogr%3A3523813/);
  await expect(link).toHaveAttribute("target", "_blank");
  const url = new URL((await link.getAttribute("href"))!);
  expect(url.searchParams.get("title")).toBe("Mistake: Отьче, Matthew 6:9");
  const body = url.searchParams.get("body")!;
  expect(body).toContain("What: word note\nWhere: Matthew 6:9 (zogr:3523813)\nShown: Отьче\n");
  expect(body).toMatch(/\nPage: http:\/\/127\.0\.0\.1:\d+\/(.+\/)?read\/\?c=MATT\.6&v=9\n/);
  expect(body).toMatch(/\nApp: [0-9a-f]{7,} · Data: [0-9a-f]{8}\n/);
  await expect(note(page).getByRole("button", { name: "Copy the report" })).toBeVisible();
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test("the note slides up from the bottom", async ({ page }) => {
    await openOtche(page);
    const n = note(page);
    await expect.poll(async () => {
      const box = await n.boundingBox();
      return box && Math.round(box.y + box.height);
    }).toBe(667);
    const box = (await n.boundingBox())!;
    expect(Math.round(box.x)).toBe(0);
    expect(Math.round(box.width)).toBe(375);
  });
});

test("a word with an unsettled dictionary form says so", async ({ page }) => {
  await page.goto("read/?c=PS.24&v=19");
  const vekh = words(page, "Psalm 24:19").filter({ hasText: "Вѣхъ" });
  await vekh.click();
  const n = note(page);
  await expect(n.locator(".dict")).toHaveText("Dictionary form not settled yet");
  await expect(n.locator(".gloss")).toHaveText("No meaning yet.");
  await n.getByRole("button", { name: "More" }).click();
  await expect(n.locator(".detail")).toBeVisible();
  await expect(n).not.toContainText("FIXME");
});

test("today's word note shows the printed word and its source", async ({ page }) => {
  // its unit's hand work not yet checked
  await draftUnits(page, "MATT/6");
  await page.goto("read/?c=MATT.6&v=9&today=1");
  const word = page.locator('button.w[data-id="MATT.6.9:5"]');
  await expect(word).toHaveText("ѻ҆́ч҃е");
  await word.click();
  const n = note(page);
  await expect(n.locator(".head .form")).toContainText("ѻ҆́ч҃е");
  // its written-out form was made by rule, so it isn't shown
  await expect(n).not.toContainText("ѻ҆́тче");
  await expect(n).toContainText("Elizabeth Bible, 1751 (Ponomar project, GPL-3.0)");
  await expect(n).toContainText("A full note on this word will appear once it has been checked.");
  const link = n.getByRole("link", { name: "Report a mistake" });
  await expect(link).toHaveAttribute("href", /MATT\.6\.9%3A5/);
});
