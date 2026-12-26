// Every chapter open to learners that has a file (content/course/NN.json): each of its five steps opens, shows its content and passes
// axe for WCAG 2.1 AA in light and dark. One test per file, so with no chapter files there are no tests: run it with
// `--pass-with-no-tests` until the first is written. Items still drafts show only in the review build
// (PUBLIC_ISKONI_DRAFTS=1), so a step with none shown is checked for axe alone.
import { readdirSync, readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const COURSE = new URL("../../../content/course/", import.meta.url);
const drafts = process.env.PUBLIC_ISKONI_DRAFTS === "1";
/** The last chapter open to learners; the review build opens them all. */
const LAST = drafts ? Infinity : JSON.parse(readFileSync(new URL("outline.json", COURSE), "utf8")).open;
const shown = <T extends { status: string }>(items: readonly T[] = []) => items.filter((i) => drafts || i.status !== "draft");
/** A heading's text as the page shows it: without the *emphasis* and [link](to) marks. */
const plain = (text: string) => text.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/\*+/g, "");

// axe takes several seconds over a step, in each of two colour schemes, in each of five steps
test.describe.configure({ timeout: 120_000 });

/** Axe finds nothing on the page as it stands, in light and in dark. */
async function passesAxe(page: Page, step: string) {
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`), `${step}, ${scheme}`).toEqual([]);
  }
}

for (const name of readdirSync(COURSE).filter((f) => /^\d\d\.json$/.test(f) && Number(f.slice(0, 2)) <= LAST)) {
  const n = Number(name.slice(0, 2));
  const file = JSON.parse(readFileSync(new URL(name, COURSE), "utf8"));

  test(`chapter ${n}'s steps show and pass axe`, async ({ page }) => {
    const open = async (step: string) => {
      await page.goto(`chapter/?n=${n}&s=${step}`);
      await expect(page.locator(".steps li")).toHaveCount(5);
    };

    await open("lesson");
    const heading = shown([file.lesson]).length ? file.lesson.blocks.find((b: { h?: string }) => b.h !== undefined) : undefined;
    if (heading) await expect(page.locator(".lesson").getByRole("heading").first()).toHaveText(plain(heading.h));
    else if (shown([file.lesson]).length) await expect(page.locator(".lesson")).toBeVisible();
    await passesAxe(page, "lesson");

    await open("words");
    await expect(page.locator(".words li").first()).toBeVisible();
    await passesAxe(page, "words");

    await open("reading");
    await expect(page.locator(".readings li").first()).toBeVisible();
    await passesAxe(page, "reading");

    await open("exercises");
    const exercises = shown(file.exercises);
    if (exercises.length) await expect(page.locator(".exercise .count")).toHaveText(`Exercise 1 of ${exercises.length}`);
    await passesAxe(page, "exercises");

    await open("check");
    const check = shown(file.check);
    if (check.length) {
      await page.getByRole("button", { name: /^(Start|Try) the check/ }).click();
      await expect(page.locator(".exercise .count")).toHaveText(`Question 1 of ${check.length}`);
    }
    await passesAxe(page, "check");
  });
}

/** The words a lesson's tables break in two: a line may end between words, not inside one. */
const brokenWords = (page: Page) =>
  page.locator(".lesson table").evaluateAll((tables) => {
    const broken: string[] = [];
    for (const table of tables) {
      const texts = document.createTreeWalker(table, NodeFilter.SHOW_TEXT);
      for (let t = texts.nextNode() as Text | null; t; t = texts.nextNode() as Text | null) {
        for (const word of t.data.matchAll(/\S+/g)) {
          const r = document.createRange();
          r.setStart(t, word.index);
          r.setEnd(t, word.index + word[0].length);
          if (new Set([...r.getClientRects()].map((line) => Math.round(line.top))).size > 1) broken.push(word[0]);
        }
      }
    }
    return broken;
  });

test("a lesson's tables keep their words whole on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  for (const n of [4, 5, 7, 8]) {
    await page.goto(`chapter/?n=${n}&s=lesson`);
    await expect(page.locator(".lesson table").first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    expect(await brokenWords(page), `chapter ${n}`).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `chapter ${n}`).toBe(true);
  }
});

test("a scribe's marks between the words are Slavonic, as the words are", async ({ page }) => {
  // Codex Marianus ends Matthew 22:22 with the mark of a church reading's end, letters the English font lacks
  await page.goto("chapter/?n=17&s=exercises");
  const text = page.locator(".verses .text").first();
  await expect(text).toContainText("кⷰ҇ ⁘");
  const outside = await text.evaluate((p) => {
    const found: string[] = [];
    const texts = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) {
      const t = texts.currentNode as Text;
      if (/[\p{Script=Cyrillic}\u{2058}]/u.test(t.data) && !t.parentElement?.closest('[lang="cu"]')) found.push(t.data);
    }
    return found;
  });
  expect(outside).toEqual([]);
});

// the long readings of Part III: each of their verses has a row with words of the old text and of today's
for (const [n, book, chapter, first, last] of [
  [19, "John", 9, 1, 38],
  [20, "John", 11, 1, 45],
  [21, "John", 4, 5, 42],
  [22, "Mark", 16, 1, 8],
  [22, "John", 20, 1, 18],
] as const) {
  test(`chapter ${n}'s reading shows all ${last - first + 1} verses of ${book} ${chapter} at 320 pixels`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto(`chapter/?n=${n}&s=reading`);
    await page.getByRole("link", { name: `${book} ${chapter}:${first}–${last}` }).click();
    await expect(page.locator(".passage > .row").first()).toBeVisible();
    await page.getByRole("button", { name: "Today's text" }).click();
    await page.evaluate(() => document.fonts.ready);
    for (let v = first; v <= last; v++) {
      const row = page.locator(`.passage > .row[aria-label="${book} ${chapter}:${v}"]`);
      await expect(row.locator("p.old"), `verse ${v}`).toHaveText(/\p{L}/u);
      await expect(row.locator(".today .text"), `verse ${v}`).toHaveText(/\p{L}/u);
      expect(await row.evaluate((el) => el.scrollWidth <= el.clientWidth), `verse ${v}`).toBe(true);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  });
}

test("a lesson's table wider than the screen can be scrolled from the keyboard", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("chapter/?n=5&s=lesson");
  // chapter 5's tables have five columns: their frames take the focus, named by their captions
  const wrap = page.locator(".lesson .table-wrap").first();
  const caption = plain((await wrap.locator("caption").textContent())!);
  await expect(wrap).toHaveAttribute("tabindex", "0");
  await expect(wrap).toHaveAttribute("role", "group");
  await expect(wrap).toHaveAccessibleName(caption);
  await wrap.focus();
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => wrap.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  // on a wide screen every table fits
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(wrap).not.toHaveAttribute("tabindex");
});
