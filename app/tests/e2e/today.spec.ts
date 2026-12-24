// Full notes on today's words, against the built site with the real data (npm run data first). The links are served from a
// fixture in which Matthew 6:9's unit has hand work, marked ai-checked with its real fingerprint (fixtures/links/MATT/6.json:
// the build's own output for a hand-made file, marked by scripts/mark-checked.mjs); a test about a verse without checked hand
// work serves the site's own links with every unit a draft (drafts.ts). A check that something is absent is only worth making once the links (and meanings) have been
// answered or have failed and the page has drawn: an absent note also reads as absent before its files arrive.
import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { translit } from "../../src/lib/translit";
import { draftUnits } from "./drafts";
import { answered, failed, failMeanings, FATHER, NOT_CHECKED, serveMeanings, settle } from "./meanings";

const LINKS = "**/data/treebank/links/MATT/6.json";
const HEADWORDS = "**/data/treebank/headwords.json";
const FIXTURE = JSON.parse(readFileSync(new URL("./fixtures/links/MATT/6.json", import.meta.url), "utf8"));
const HEADWORDS_DATA = JSON.parse(readFileSync(new URL("../../public/data/treebank/headwords.json", import.meta.url), "utf8"));
const SHORT = "A full note on this word will appear once it has been checked.";
const FILE = "data-src/treebank/today/MATT/6.json";

const serveLinks = (page: Page, body: object = FIXTURE) => page.route(LINKS, (route) => route.fulfill({ json: body }));
const linksAnswered = (page: Page) => page.waitForResponse(LINKS);
const linksFailed = (page: Page) => page.waitForEvent("requestfailed", (r) => r.url().includes("/treebank/links/MATT/6.json"));

const note = (page: Page) => page.getByRole("dialog");
const word = (page: Page, id: string) => page.locator(`button.w[data-id="${id}"]`);

/**
 * Opens Matthew 6:9 with today's text, taps a word and resolves with what `links` waits for. The wait starts before the
 * page opens: the reader fetches a chapter's links with the page where the chapter has differences, as Matthew 6 has,
 * and otherwise only when a note opens, so a wait that starts at the tap can miss them.
 */
async function openAndTap<T>(page: Page, id: string, links: (page: Page) => Promise<T>): Promise<T> {
  const tap = async () => {
    await page.goto("read/?c=MATT.6&v=9&today=1");
    await word(page, id).click();
  };
  const [answer] = await Promise.all([links(page), tap()]);
  return answer;
}

// What a sighted reader sees: the text without what is there only for screen readers
const seen = (l: Locator) =>
  l.evaluate((el) => {
    const copy = el.cloneNode(true) as HTMLElement;
    copy.querySelectorAll(".visually-hidden").forEach((x) => x.remove());
    return (copy.textContent ?? "").replace(/\s+/g, " ").trim();
  });

/** The text of a report's "Where" line, from the link a note offers. */
async function reported(n: Locator): Promise<string> {
  const url = new URL((await n.getByRole("link", { name: "Report a mistake" }).getAttribute("href"))!);
  return /\nWhere: (.*)\n/.exec(url.searchParams.get("body")!)![1];
}

test("a checked today's word shows its meaning, dictionary form, grammar and the old word it matches", async ({ page }) => {
  await serveLinks(page);
  await serveMeanings(page);
  await page.route(HEADWORDS, (route) => route.fulfill({ json: { ...HEADWORDS_DATA, checked: [] } }));
  const [links] = await Promise.all([openAndTap(page, "MATT.6.9:5", linksAnswered), answered(page)]);
  await expect(word(page, "MATT.6.9:5")).toHaveText("ѻ҆́ч҃е");
  expect(links.ok()).toBe(true);
  const n = note(page);
  await expect(n.locator(".gloss")).toHaveText("father");
  await expect(n.locator(".gloss + .status")).toContainText(NOT_CHECKED);
  // today's headword isn't checked: the old dictionary form shows, and says so
  expect(await seen(n.locator(".dict"))).toBe("from отьць (old dictionary form)");
  await expect(n.locator(".dict a")).toHaveAttribute("href", new RegExp(`word/\\?l=${FATHER}$`));
  await expect(n.locator(".grammar")).toHaveText("noun · vocative singular");
  expect(await seen(n.locator(".pair"))).toBe("The same word as Отьче in Codex Zographensis");
  // its unit's check, then More; the short answer comes first, in this order
  const unit = n.locator(".pair ~ .status");
  await expect(unit).toContainText(NOT_CHECKED);
  await expect(unit.getByRole("link", { name: "How the course is checked" })).toBeVisible();
  await expect(unit.getByRole("link", { name: FILE })).toHaveCount(0); // only a draft in the review build names the file to correct
  const order = await n.locator(".head, .gloss, .status, .dict, .grammar, .pair, .more").evaluateAll((els) => els.map((e) => e.className.split(" ")[0]));
  expect(order).toEqual(["head", "gloss", "status", "dict", "grammar", "pair", "status", "more"]);
  await expect(n).not.toContainText(SHORT);
  // More: our longer note on the meaning, the printed word's source and where the grammar comes from
  await n.getByRole("button", { name: "More" }).click();
  const detail = await seen(n.locator(".detail"));
  expect(detail).toContain("Meaning Of a human father");
  expect(detail).toContain("Elizabeth Bible, 1751 (Ponomar project, GPL-3.0)");
  expect(detail).toContain("Grammar and dictionary form: carried across from the PROIEL/TOROT treebank's old word and checked by hand (CC BY-NC-SA 4.0)");
  // the report names the word, the unit's hand-made file and the unit, then our meaning's word and file
  expect(await reported(n)).toBe(`Matthew 6:9 (MATT.6.9:5, ${FILE}, MATT 6.9, ${FATHER}, content/meanings.json)`);
});

test("the old word a today's word matches opens its own note", async ({ page }) => {
  await serveLinks(page);
  await serveMeanings(page);
  await openAndTap(page, "MATT.6.9:5", linksAnswered);
  const open = note(page).getByRole("button", { name: translit("Отьче") });
  await expect(open).toBeVisible();
  await open.click();
  // the note on the old word replaces the note on today's word
  const n = note(page);
  await expect(n).toHaveCount(1);
  await expect(n).toHaveAccessibleName(translit("Отьче"));
  await expect(n.locator(".gloss")).toHaveText("father");
  await expect(n.locator(".pair")).toHaveCount(0);
  expect(await reported(n)).toBe(`Matthew 6:9 (zogr:3523813, ${FATHER}, content/meanings.json)`);
});

test("a pair says how today's word and its old words are related", async ({ page }) => {
  await serveLinks(page);
  // other words stand in the old word's place
  await openAndTap(page, "MATT.6.9:1", linksAnswered);
  expect(await seen(note(page).locator(".pair"))).toBe("In Codex Zographensis: тако");
  await expect(note(page).locator(".grammar")).toHaveText("adverb");
  // two old words are one of today's, each opening its own note
  await word(page, "MATT.6.9:12").click();
  const n = note(page);
  await expect(n.locator(".head .form")).toContainText("ст҃и́тсѧ");
  expect(await seen(n.locator(".pair"))).toBe("The same word as с҃титъ сѧ in Codex Zographensis");
  await expect(n.locator(".pair button")).toHaveCount(2);
  await expect(n.locator(".grammar")).toHaveText("verb · 3rd person singular present");
});

test("a checked word with today's headword checked shows it, and one without shows the old one", async ({ page }) => {
  await serveLinks(page);
  await serveMeanings(page);
  await page.route(HEADWORDS, (route) => route.fulfill({ json: { ...HEADWORDS_DATA, checked: [FATHER] } }));
  await page.goto("read/?c=MATT.6&v=9&today=1");
  const [headwords] = await Promise.all([page.waitForResponse(HEADWORDS), word(page, "MATT.6.9:5").click()]);
  expect(headwords.ok()).toBe(true);
  const n = note(page);
  // отьць's headword is a word of Matthew 10:21, which the note fetches to print it
  await expect(n.locator(".dict")).toContainText("from ѻ҆те́цъ");
  await expect(n.locator(".dict")).not.toContainText("old dictionary form");
  await expect(n.locator(".dict a")).toHaveAttribute("href", new RegExp(`word/\\?l=${FATHER}$`));
  // a word whose dictionary word isn't checked keeps the old headword
  await word(page, "MATT.6.9:6").click();
  expect(await seen(note(page).locator(".dict"))).toMatch(/^from .+ \(old dictionary form\)$/);
});

test("a today's word keeps its note when the headwords or the meanings can't be fetched", async ({ page }) => {
  await serveLinks(page);
  await failMeanings(page);
  await page.route(HEADWORDS, (route) => route.abort());
  await page.goto("read/?c=MATT.6&v=9&today=1");
  await Promise.all([failed(page), page.waitForEvent("requestfailed", (r) => r.url().includes("/treebank/headwords.json")), word(page, "MATT.6.9:5").click()]);
  const n = note(page);
  await expect(n.locator(".grammar")).toHaveText("noun · vocative singular");
  await settle(page);
  // the Greek meaning and the old headword show, with no error
  await expect(n.locator(".gloss")).toContainText("Usually translates Greek πατήρ");
  expect(await seen(n.locator(".dict"))).toBe("from отьць (old dictionary form)");
  await expect(n.getByRole("alert")).toHaveCount(0);
  // no meaning of ours, so the report names the unit but not our meanings
  expect(await reported(n)).toBe(`Matthew 6:9 (MATT.6.9:5, ${FILE}, MATT 6.9)`);
});

test("an unchecked today's word keeps the short note", async ({ page }) => {
  // the site's own links, with every unit a draft
  await draftUnits(page, "MATT/6");
  const response = await openAndTap(page, "MATT.6.9:5", linksAnswered);
  await expect(word(page, "MATT.6.9:5")).toHaveText("ѻ҆́ч҃е");
  expect(response.ok()).toBe(true);
  const n = note(page);
  await expect(n).toContainText(SHORT);
  await settle(page);
  await expect(n).toContainText(SHORT);
  for (const part of [".gloss", ".grammar", ".pair", ".status", ".more"]) await expect(n.locator(part), part).toHaveCount(0);
  await expect(n).toContainText("Elizabeth Bible, 1751 (Ponomar project, GPL-3.0)");
  expect(await reported(n)).toBe("Matthew 6:9 (MATT.6.9:5)");

  // hand work that is still a draft is no better: the public build keeps the short note
  const { checked: _checked, ...rest } = FIXTURE.units[0];
  await page.unroute(LINKS);
  await serveLinks(page, { ...FIXTURE, units: [{ ...rest, status: "draft" }, ...FIXTURE.units.slice(1)] });
  await openAndTap(page, "MATT.6.9:5", linksAnswered);
  await expect(note(page)).toContainText(SHORT);
  await settle(page);
  await expect(note(page).locator(".gloss")).toHaveCount(0);
  await expect(note(page).locator(".pair")).toHaveCount(0);

  // the control: the checked unit, served the same way, shows the full note
  await page.unroute(LINKS);
  await serveLinks(page);
  await openAndTap(page, "MATT.6.9:5", linksAnswered);
  await expect(note(page).locator(".grammar")).toHaveText("noun · vocative singular");
  await expect(note(page)).not.toContainText(SHORT);
});

test("a today's word whose links can't be fetched keeps the short note", async ({ page }) => {
  await page.route(LINKS, (route) => route.abort());
  await openAndTap(page, "MATT.6.9:5", linksFailed);
  await expect(word(page, "MATT.6.9:5")).toHaveText("ѻ҆́ч҃е");
  const n = note(page);
  await expect(n).toContainText(SHORT);
  await settle(page);
  await expect(n).toContainText(SHORT);
  for (const part of [".gloss", ".grammar", ".pair", ".status"]) await expect(n.locator(part), part).toHaveCount(0);
  await expect(n.getByRole("alert")).toHaveCount(0);
  expect(await reported(n)).toBe("Matthew 6:9 (MATT.6.9:5)");

  // the control: once the links can be fetched, the same word shows the full note
  await page.unroute(LINKS);
  await serveLinks(page);
  await openAndTap(page, "MATT.6.9:5", linksAnswered);
  await expect(note(page).locator(".grammar")).toHaveText("noun · vocative singular");
});

test("a word of a verse with no links keeps the short note, and asks for no links", async ({ page }) => {
  // Matthew 1 has no old text, so the catalog names no links file for it
  let asked = false;
  page.on("request", (r) => void (asked ||= r.url().includes("/treebank/links/MATT/1.json")));
  await page.goto("read/?c=MATT.1&v=1&today=1");
  const first = page.locator('button.w[data-id^="MATT.1.1:"]').first();
  await first.click();
  await expect(note(page)).toContainText(SHORT);
  await settle(page);
  expect(asked).toBe(false);
  await expect(note(page).locator(".gloss")).toHaveCount(0);
});

test("today's note passes axe at phone width", async ({ page }) => {
  // axe takes several seconds over a chapter's words, and Firefox and WebKit take longer: 40 seconds on a slow laptop
  test.setTimeout(120_000);
  await serveLinks(page);
  await serveMeanings(page);
  await page.setViewportSize({ width: 320, height: 700 });
  await openAndTap(page, "MATT.6.9:5", linksAnswered);
  const n = note(page);
  await expect(n.locator(".grammar")).toHaveText("noun · vocative singular");
  await n.getByRole("button", { name: "More" }).click();
  await expect(n.locator(".detail")).toBeVisible();
  // it fits the screen
  const box = (await n.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(320);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((x) => x.target.join(" ")).join(" | ")}`), scheme).toEqual([]);
  }
});
