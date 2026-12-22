// The numbered differences of a verse, against the built site with the real data (npm run data first). The files come
// from fixtures/differences (index.json, common.json and MATT/6.json) and the links from fixtures/links/MATT/6.json, whose
// Matthew 6:9 unit holds today's words 1 to 14. Differences: 1 (word 1, words), 2 (words 5, 6, 10 and 12, sound, from the
// common note "sounds"), 3 (words 2, 3, 4, 7 and 8, marks) and 4, a draft (words 13 and 14), which the public build hides.
// A check that something is absent is only worth making once every file the reader asks for has been answered or has
// failed, and the page has drawn: absent differences also read as absent before their files arrive. Each test has a
// control on the same page that shows what the absence is the absence of.
import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { fingerprint } from "../../scripts/fingerprint.mjs";
import { noMeanings, settle } from "./meanings";

const fixture = (rel: string) => JSON.parse(readFileSync(new URL(`./fixtures/${rel}`, import.meta.url), "utf8"));
const INDEX = fixture("differences/index.json");
const COMMON = fixture("differences/common.json");
const FILE = fixture("differences/MATT/6.json");
const LINKS = fixture("links/MATT/6.json");
const STORY = fixture("story.json");

const URLS = {
  index: "**/content/differences/index.json",
  file: "**/content/differences/MATT/6.json",
  common: "**/content/differences/common.json",
  links: "**/data/treebank/links/MATT/6.json",
  story: "**/content/story.json",
};
type Name = keyof typeof URLS;
const BODIES: Record<Name, object> = { index: INDEX, file: FILE, common: COMMON, links: LINKS, story: STORY };
const READ = "read/?c=MATT.6&v=9&today=1";
const FILE_PATH = "content/differences/MATT/6.json";

/** Serves the fixtures, with any of them replaced by another body, or (`null`) made unreachable. */
async function serve(page: Page, bodies: Partial<Record<Name, object | null>> = {}) {
  for (const name of Object.keys(URLS) as Name[]) {
    const body = name in bodies ? bodies[name] : BODIES[name];
    await page.route(URLS[name], (route) => (body === null ? route.abort() : route.fulfill({ json: body })));
  }
}

/**
 * Opens the reading screen and returns once each of the four files has been answered or has failed (those the page asks
 * for: after a failure of the index it asks for no others), the page has drawn today's text, and it has had time to act.
 */
async function visit(page: Page, url = READ, asks: Name[] = ["index", "file", "common", "links"]) {
  const done = asks.map((name) => {
    const part = URLS[name].replace("**", "");
    return Promise.race([page.waitForResponse((r) => r.url().endsWith(part)), page.waitForEvent("requestfailed", (r) => r.url().endsWith(part))]);
  });
  await Promise.all([...done, page.goto(url)]);
  await expect(word(page, "MATT.6.9:5")).toHaveText("ѻ҆́ч҃е");
  await settle(page);
}

const word = (page: Page, id: string) => page.locator(`button.w[data-id="${id}"]`);
const verse = (page: Page, n = 9) => page.getByRole("group", { name: `Matthew 6:${n}`, exact: true });
const button = (page: Page) => verse(page).getByRole("button", { name: /differences?$/ });
const list = (page: Page) => verse(page).locator("ol.dlist");
const note = (page: Page) => page.getByRole("dialog");

// What a sighted reader sees: the text without what is there only for screen readers
const seen = (l: Locator) =>
  l.evaluate((el) => {
    const copy = el.cloneNode(true) as HTMLElement;
    copy.querySelectorAll(".visually-hidden").forEach((x) => x.remove());
    return (copy.textContent ?? "").replace(/\s+/g, " ").trim();
  });

/** The text of a report's "Where" line, from the link of an entry or a note. */
async function reported(where: Locator): Promise<string> {
  const url = new URL((await where.getByRole("link", { name: "Report a mistake" }).getAttribute("href"))!);
  return /\nWhere: (.*)\n/.exec(url.searchParams.get("body")!)![1];
}

test("today's text shows the verse's numbered differences", async ({ page }) => {
  await serve(page);
  await visit(page);
  // the draft is hidden, so three differences are counted, and a verse with none has no button
  await expect(button(page)).toHaveText("3 differences");
  await expect(button(page)).toHaveAttribute("aria-expanded", "false");
  await expect(verse(page, 10).getByRole("button", { name: /differences?$/ })).toHaveCount(0);
  await expect(list(page)).toHaveCount(0);
  await expect(page.locator("button.w.dif")).toHaveCount(0);

  // it opens a real, numbered list, and underlines and numbers the words that belong to a difference
  await button(page).click();
  await expect(button(page)).toHaveAttribute("aria-expanded", "true");
  await expect(button(page)).toHaveAttribute("aria-controls", /.+/);
  await expect(list(page)).toBeVisible();
  await expect(list(page).getByRole("listitem")).toHaveCount(3);
  await expect(list(page).locator(".dtype")).toHaveText(["Words", "Sound and spelling", "Marks"]);
  const underlined = await page.locator("button.w.dif").evaluateAll((els) => els.map((e) => `${e.getAttribute("data-id")}`.replace("MATT.6.9:", "")));
  expect(underlined).toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "10", "12"]);
  // words 9 and 11 are the same in both texts, and 13 and 14 belong only to the hidden draft
  for (const n of [9, 11, 13, 14]) await expect(word(page, `MATT.6.9:${n}`)).not.toHaveClass(/dif/);
  expect(await seen(page.locator(".dn").nth(0))).toBe("1");
  await expect(word(page, "MATT.6.9:5")).toHaveAttribute("aria-label", /, difference 2$/);
  // the numbers are drawn for sighted readers; screen readers hear them in the word's name, once
  await expect(page.locator(".dn").first()).toHaveAttribute("aria-hidden", "true");
  await expect(page.locator(".dn")).toHaveCount(10);
  await expect(word(page, "MATT.6.9:1")).toHaveText("Си́це");

  // closing it takes the underlines away
  await button(page).click();
  await expect(button(page)).toHaveAttribute("aria-expanded", "false");
  await expect(list(page)).toHaveCount(0);
  await expect(page.locator("button.w.dif")).toHaveCount(0);

  // the keyboard opens it too
  await button(page).focus();
  await page.keyboard.press("Enter");
  await expect(list(page)).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(list(page)).toHaveCount(0);
});

test("the count says '1 difference' for one, and a draft difference shows only once it is checked", async ({ page }) => {
  const one = { ...FILE, verses: { "MATT 6.9": [FILE.verses["MATT 6.9"][0]] } };
  await serve(page, { file: one });
  await visit(page);
  await expect(button(page)).toHaveText("1 difference");
  // the control: with the draft checked, it shows, and its words are numbered
  const draft = structuredClone(FILE.verses["MATT 6.9"][3]);
  const checked = { ...draft, status: "ai-checked", checked: { by: "ai", refs: ["a published grammar"], date: "2026-12-17", hash: fingerprint(draft) } };
  await page.unroute(URLS.file);
  await page.route(URLS.file, (route) => route.fulfill({ json: { ...FILE, verses: { "MATT 6.9": [...FILE.verses["MATT 6.9"].slice(0, 3), checked] } } }));
  await visit(page);
  await expect(button(page)).toHaveText("4 differences");
  await button(page).click();
  await expect(list(page).getByRole("listitem")).toHaveCount(4);
  await expect(word(page, "MATT.6.9:13")).toHaveClass(/dif/);
});

test("a difference names its type, its words and its section of the story", async ({ page }) => {
  await serve(page);
  await visit(page);
  await Promise.all([page.waitForResponse((r) => r.url().endsWith("/content/story.json")), button(page).click()]);
  const [first, second, third] = await list(page).getByRole("listitem").all();
  // one pair: the old word and today's, side by side
  expect(await seen(first.locator(".dpair"))).toBe("тако → Си́це");
  await expect(first.locator(".dpair [lang=cu]")).toHaveCount(2);
  await expect(first.locator(".dtext")).toHaveText("A different word stands here for the same Greek word.");
  // the story's section is a draft in the fixture, which the story page wouldn't show: no heading either
  await expect(first.getByRole("link", { name: "The story of the language", exact: true })).toHaveAttribute("href", /\/story\/#revisions$/);
  // its longer note waits behind More
  const more = first.getByRole("button", { name: "More" });
  await expect(more).toHaveAttribute("aria-expanded", "false");
  await expect(first.locator(".detail")).toHaveCount(0);
  await more.click();
  await expect(more).toHaveAttribute("aria-expanded", "true");
  await expect(first.locator(".detail")).toContainText("keeps the Greek sense");
  // how it was checked, and where to correct a draft only in the review build
  await expect(first.locator(".status")).toContainText("Not yet checked by a specialist");
  await expect(first.locator(".status").getByRole("link", { name: "How the course is checked" })).toBeVisible();
  await expect(first.locator(".status").getByRole("link", { name: FILE_PATH })).toHaveCount(0);
  // a difference of several pairs has no single pair to show, and takes its text and its section from the common note
  await expect(second.locator(".dpair")).toHaveCount(0);
  await expect(second.locator(".dtype")).toHaveText("Sound and spelling");
  expect(await seen(second.locator(".dtext"))).toContain("the weak vowels were written differently, as in нашь and на́шъ");
  await expect(second.locator(".dtext [lang=cu]")).toHaveCount(2);
  await expect(second.getByRole("link", { name: "The story of the language: The sounds that changed", exact: true })).toHaveAttribute("href", /\/story\/#sounds$/);
  await expect(second.getByRole("button", { name: "More" })).toHaveCount(1);
  await expect(third.locator(".dtext")).toContainText("Accents and breathings were added");
  await expect(third.getByRole("button", { name: "More" })).toHaveCount(0);
  // the report names the file and the key; a common note's text also names the common file and its id
  expect(await reported(first)).toBe(`Matthew 6:9 (${FILE_PATH}, MATT 6.9 #1)`);
  expect(await reported(second)).toBe(`Matthew 6:9 (${FILE_PATH}, MATT 6.9 #2, content/differences/common.json, common:sounds)`);
  expect(await reported(third)).toBe(`Matthew 6:9 (${FILE_PATH}, MATT 6.9 #3)`);
  // lang on Slavonic
  for (const l of await list(page).locator("[lang=cu]").all()) await expect(l).toHaveAttribute("lang", "cu");
});

test("a difference that names two common notes shows both, with one More button and each story section once", async ({ page }) => {
  // difference 2 of the fixture takes its text from "sounds" alone; here it names a second note, and a third of the same section
  const file = structuredClone(FILE);
  file.verses["MATT 6.9"][1].is = ["sounds", "titlo", "nasals"];
  file.verses["MATT 6.9"][1].checked.hash = fingerprint(file.verses["MATT 6.9"][1]);
  const lent = (t: string, text: string, story: string, more?: string) => {
    const n = { t, text, ...(more ? { more } : {}), story, status: "ai-checked", checked: { ...COMMON.notes.sounds.checked } };
    return { ...n, checked: { ...n.checked, hash: fingerprint(n) } };
  };
  const common = { ...COMMON, notes: { ...COMMON.notes, titlo: lent("marks", "The word is shortened under a sign.", "marks", "Such words are mostly holy ones."), nasals: lent("sound", "The nasal vowels were lost.", "sounds") } };
  await serve(page, { file, common });
  await visit(page);
  await Promise.all([page.waitForResponse((r) => r.url().endsWith("/content/story.json")), button(page).click()]);
  const second = list(page).getByRole("listitem").nth(1);
  await expect(second.locator(".dtype")).toHaveText("Sound and spelling");
  await expect(second.locator(".dtext")).toHaveCount(3);
  await expect(second.locator(".dtext").nth(0)).toContainText("the weak vowels were written differently");
  await expect(second.locator(".dtext").nth(1)).toHaveText("The word is shortened under a sign.");
  await expect(second.locator(".dtext").nth(2)).toHaveText("The nasal vowels were lost.");
  const more = second.getByRole("button", { name: "More" });
  await expect(more).toHaveCount(1);
  await more.click();
  await expect(second.locator(".detail p")).toHaveCount(2);
  await expect(second.locator(".detail")).toContainText("Such words are mostly holy ones.");
  // each section once: two of the three notes link to the same one
  await expect(second.locator(".dstory a")).toHaveCount(2);
  await expect(second.locator(".dstory a").nth(0)).toHaveAttribute("href", /\/story\/#sounds$/);
  await expect(second.locator(".dstory a").nth(1)).toHaveAttribute("href", /\/story\/#marks$/);
  expect(await reported(second)).toBe(`Matthew 6:9 (${FILE_PATH}, MATT 6.9 #2, content/differences/common.json, common:sounds, common:titlo, common:nasals)`);
});

test("a difference's link to the story names the section's heading, or the story alone when the story can't be fetched", async ({ page }) => {
  await serve(page);
  await visit(page);
  await Promise.all([page.waitForResponse((r) => r.url().endsWith("/content/story.json")), button(page).click()]);
  const link = list(page).getByRole("listitem").nth(1).getByRole("link", { name: /^The story of the language/ });
  await expect(link).toHaveText("The story of the language: The sounds that changed");
  // the fallback: without the story the link still goes to the section
  await page.unrouteAll();
  await serve(page, { story: null });
  await visit(page);
  await Promise.all([page.waitForEvent("requestfailed", (r) => r.url().endsWith("/content/story.json")), button(page).click()]);
  await settle(page);
  const plain = list(page).getByRole("listitem").nth(1).getByRole("link", { name: /^The story of the language/ });
  await expect(plain).toHaveText("The story of the language");
  await expect(plain).toHaveAttribute("href", /\/story\/#sounds$/);
  await expect(list(page).getByRole("alert")).toHaveCount(0);
});

// What a screen reader is given: the text without what is hidden from it
const spoken = (l: Locator) =>
  l.evaluate((el) => {
    const copy = el.cloneNode(true) as HTMLElement;
    copy.querySelectorAll("[aria-hidden=true]").forEach((x) => x.remove());
    return (copy.textContent ?? "").replace(/\s+/g, " ").replace(/\s+,/g, ",").trim();
  });

test("a pair with a word in only one of the texts shows the word and a dash", async ({ page }) => {
  // the fixtures' words 9 and zogr:3523817 are one pair; here they are two, each alone
  const links = structuredClone(LINKS);
  const unit = links.units[0];
  const at = unit.pairs.findIndex((p: { n: string[] }) => p.n[0] === "MATT.6.9:9");
  unit.pairs.splice(at, 1, { by: "hand", n: [], o: ["zogr:3523817"], s: 1, t: "text" }, { by: "hand", n: ["MATT.6.9:9"], o: [], s: 1, t: "text" });
  const alone = (extra: object) => ({ text: "Only one text has this word.", t: "text", story: "marks", status: "ai-checked", checked: { by: "ai", refs: ["a published grammar"], date: "2026-12-17", hash: "0000000000000000" }, ...extra });
  const file = { ...FILE, verses: { "MATT 6.9": [...FILE.verses["MATT 6.9"].slice(0, 3), alone({ n: [], o: ["zogr:3523817"] }), alone({ n: ["MATT.6.9:9"], o: [] })] } };
  await serve(page, { links, file });
  await visit(page);
  await button(page).click();
  const [oldOnly, todayOnly] = (await list(page).getByRole("listitem").all()).slice(3);
  expect(await seen(oldOnly.locator(".dpair"))).toBe("на → —");
  expect(await spoken(oldOnly.locator(".dpair"))).toBe("na, not in today's text");
  expect(await seen(todayOnly.locator(".dpair"))).toBe("— → на");
  expect(await spoken(todayOnly.locator(".dpair"))).toBe("na, not in the old text");
  await expect(oldOnly.locator(".dpair [lang=cu]")).toHaveCount(1);
  await expect(todayOnly.locator(".dpair [lang=cu]")).toHaveCount(1);
  // the control: a pair with both sides keeps its arrow and "becomes"
  expect(await spoken(list(page).getByRole("listitem").first().locator(".dpair"))).toBe("tako becomes sice");
});

test("today's note lists its word's difference", async ({ page }) => {
  // without meanings of ours, whose check would also show in the note
  await noMeanings(page);
  await serve(page);
  await visit(page);
  await word(page, "MATT.6.9:5").click();
  const n = note(page);
  await expect(n.locator(".grammar")).toHaveText("noun · vocative singular");
  await expect(n.locator(".diff")).toHaveCount(1);
  expect(await seen(n.locator(".diff"))).toBe(
    "Difference 2 · Sound and spelling: Some words are spelled differently from the old text: the weak vowels were written differently, as in нашь and на́шъ.",
  );
  // between the pair and the unit's check
  const order = await n.locator(".pair, .diff, .status").evaluateAll((els) => els.map((e) => e.className.split(" ")[0]));
  expect(order).toEqual(["pair", "diff", "status"]);
  // a word the same in both texts has none, and a word of the first difference has that one
  await word(page, "MATT.6.9:9").click();
  await expect(note(page).locator(".grammar")).toBeVisible();
  await expect(note(page).locator(".diff")).toHaveCount(0);
  await word(page, "MATT.6.9:1").click();
  await expect(note(page).locator(".diff")).toHaveCount(1);
  expect(await seen(note(page).locator(".diff"))).toBe("Difference 1 · Words: A different word stands here for the same Greek word.");
  // a word of the hidden draft has none either
  await page.keyboard.press("Escape");
  await word(page, "MATT.6.9:13").click();
  await expect(note(page).locator(".grammar")).toBeVisible();
  await expect(note(page).locator(".diff")).toHaveCount(0);
});

test("with Codex Marianus shown, Matthew 6:9's differences say they compare Codex Zographensis", async ({ page }) => {
  await serve(page);
  // the control: with Zographensis shown, which the differences compare, there is nothing to say
  await visit(page, `${READ}&ms=zogr`);
  await button(page).click();
  await expect(list(page)).toBeVisible();
  await expect(verse(page).locator(".dnote")).toHaveCount(0);
  await expect(verse(page).locator("p.old")).toContainText("нашь");

  await visit(page, `${READ}&ms=marianus`);
  await expect(verse(page).locator("p.old")).toContainText("нашъ"); // Marianus's verse, which the differences don't compare
  await button(page).click();
  await expect(verse(page).locator(".dnote")).toHaveText("These differences compare Codex Zographensis with today's text.");
  // the list begins with it, and still shows the Zographensis words
  const parts = await verse(page).locator(".differences > div > *").evaluateAll((els) => els.map((e) => e.tagName));
  expect(parts).toEqual(["P", "OL"]);
  expect(await seen(list(page).getByRole("listitem").first().locator(".dpair"))).toBe("тако → Си́це");
});

test("differences that can't be fetched leave today's text readable", async ({ page }) => {
  for (const name of ["index", "file", "common", "links"] as const) {
    await page.unrouteAll();
    await serve(page, { [name]: null });
    // after the index fails the page asks for no other file
    await visit(page, READ, name === "index" ? ["index"] : ["index", "file", "common", "links"]);
    await expect(word(page, "MATT.6.9:5"), name).toHaveText("ѻ҆́ч҃е");
    await expect(page.locator(".today .text").first(), name).toBeVisible();
    await expect(page.locator(".differences"), name).toHaveCount(0);
    await expect(page.getByRole("alert"), name).toHaveCount(0);
    // today's note still opens, without differences
    await word(page, "MATT.6.9:5").click();
    await expect(note(page), name).toBeVisible();
    await settle(page);
    await expect(note(page).locator(".diff"), name).toHaveCount(0);
    await page.keyboard.press("Escape");
  }
  // the control: with every file served, the differences show
  await page.unrouteAll();
  await serve(page);
  await visit(page);
  await expect(button(page)).toHaveText("3 differences");
});

test("a chapter the index doesn't list asks for no file of differences", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (r) => void (r.url().includes("/content/differences/") && asked.push(new URL(r.url()).pathname.replace(/^.*\/content\//, ""))));
  // an index that lists no chapter
  await page.route(URLS.index, (route) => route.fulfill({ json: { ...INDEX, chapters: [] } }));
  await visit(page, READ, ["index"]);
  await expect(page.locator(".differences")).toHaveCount(0);
  expect(asked).toEqual(["differences/index.json"]);
  // the control: an index that lists the chapter makes the reader ask for its file and the common notes
  await serve(page);
  await visit(page);
  await expect(button(page)).toBeVisible();
  expect(asked).toContain("differences/MATT/6.json");
  expect(asked).toContain("differences/common.json");
});

test("the list of differences passes axe at phone width, in light and dark", async ({ page }) => {
  // axe takes several seconds over a chapter's words, three times; Firefox, WebKit and slow computers take longer
  test.setTimeout(180_000);
  await serve(page);
  await page.setViewportSize({ width: 320, height: 700 });
  await visit(page);
  await button(page).click();
  for (const more of await list(page).getByRole("button", { name: "More" }).all()) await more.click();
  await expect(list(page).locator(".detail")).toHaveCount(2);
  await expect(list(page).locator(".detail").first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const box = (await list(page).boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(320);
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((x) => x.target.join(" ")).join(" | ")}`), scheme).toEqual([]);
  }
  // with a word's note open too, at the same width
  await word(page, "MATT.6.9:5").click();
  await expect(note(page).locator(".diff")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
});
