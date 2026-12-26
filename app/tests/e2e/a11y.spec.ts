// Accessibility: axe finds nothing against WCAG 2.1 A and AA on any screen, in light and in dark.
import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { cards } from "./idb";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

// axe takes several seconds over a chapter's words, and Firefox and WebKit take longer: 25 seconds on a slow laptop
// with nothing else running, and over 60 beside other tests
test.describe.configure({ timeout: 120_000 });

/** What axe finds on the page as it stands, one line for each rule broken, naming where. */
async function violations(page: Page): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  return violations.map((v) => `${v.id}: ${v.help} — ${v.nodes.slice(0, 4).map((n) => n.target.join(" ")).join(" | ")}`);
}

const row = (page: Page, name: string) => page.getByRole("group", { name, exact: true });

/** Serves chapters 1–3's files from tests/e2e/fixtures/course/: the course's own are written in Plan 4. */
async function chapterFiles(page: Page) {
  for (const n of ["01", "02", "03"]) {
    const body = JSON.parse(readFileSync(new URL(`./fixtures/course/${n}.json`, import.meta.url), "utf8"));
    await page.route(`**/content/course/${n}.json`, (route) => route.fulfill({ json: body }));
  }
}

/** Answers whatever an exercise or a check question asks, right or wrong, and goes on; true after the last. */
async function answerAny(page: Page): Promise<boolean> {
  const q = page.locator(".exercise");
  await q.locator(".opt, .verses .word, textarea, input").first().waitFor();
  if (await q.locator("textarea").count()) {
    await q.getByRole("textbox", { name: "Your translation" }).fill("A translation of mine.");
    await q.getByRole("button", { name: "Compare with the model" }).click();
    await q.getByRole("button", { name: "Mine differs" }).click();
  } else if (await q.getByRole("textbox", { name: "Your answer" }).count()) {
    await q.getByRole("textbox", { name: "Your answer" }).fill("а");
    await q.getByRole("button", { name: "Check" }).click();
  } else {
    await q.locator(".opt, .verses .word").first().click();
  }
  const go = q.getByRole("button", { name: /^(Next|See how you did)$/ });
  const last = (await go.textContent()) === "See how you did";
  await go.click();
  return last;
}

for (const theme of ["light", "dark"] as const) {
  test.describe(`in ${theme}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript((t) => {
        if (!localStorage.getItem("iskoni.settings")) localStorage.setItem("iskoni.settings", JSON.stringify({ v: 1, theme: t }));
      }, theme);
    });

    test("no accessibility violations on the home, settings and sources pages", async ({ page }) => {
      await page.goto("");
      await page.getByRole("button", { name: /^Psalms/ }).click();
      await expect(page.getByRole("link", { name: "Psalm 50 (51)" })).toBeVisible();
      expect(await violations(page), "home").toEqual([]);
      await page.goto("settings/");
      await expect(page.getByRole("button", { name: "Download the Psalter" })).toBeVisible();
      expect(await violations(page), "settings").toEqual([]);
      await page.goto("sources/");
      await expect(page.getByRole("heading", { name: "Codex Marianus" })).toBeVisible();
      expect(await violations(page), "sources").toEqual([]);
    });

    // The reader is checked one state to a test, so each stays well inside its time
    const reader = async (page: Page) => {
      await page.goto("read/?c=MATT.6&v=9");
      const otche = row(page, "Matthew 6:9").locator("button.w").nth(5);
      await expect(otche).toHaveText("Отьче");
      return otche;
    };
    const everySwitch = async (page: Page) => {
      await page.getByRole("button", { name: "Manuscript" }).click();
      await page.getByRole("button", { name: "Today's text" }).click();
      await page.getByRole("button", { name: "Interlinear" }).click();
      await expect(row(page, "Matthew 6:9").locator(".today")).toBeVisible();
      await expect(row(page, "Matthew 6:9").locator(".gk").first()).toBeVisible();
    };

    test("no accessibility violations on the reader", async ({ page }) => {
      await reader(page);
      expect(await violations(page), "reader").toEqual([]);
    });

    test("no accessibility violations on the reader with every switch on", async ({ page }) => {
      await reader(page);
      await everySwitch(page);
      expect(await violations(page), "reader with every switch").toEqual([]);
    });

    test("no accessibility violations in a note with More open", async ({ page }) => {
      const otche = await reader(page);
      await everySwitch(page);
      await otche.click();
      const note = page.getByRole("dialog");
      await note.getByRole("button", { name: "More" }).click();
      await expect(note.getByRole("button", { name: "More" })).toHaveAttribute("aria-expanded", "true");
      expect(await violations(page), "a note with More open").toEqual([]);
    });

    test("no accessibility violations in a note on today's word", async ({ page }) => {
      await reader(page);
      await everySwitch(page);
      await row(page, "Matthew 6:9").locator(".today button.w").first().click();
      await expect(page.getByRole("dialog")).toBeVisible();
      expect(await violations(page), "a note on today's word").toEqual([]);
    });

    test("no accessibility violations on dictionary pages, a search with results and a handout", async ({ page }) => {
      await page.goto("word/?l=L18ab257755");
      await expect(page.locator("details.occ").first()).toBeVisible();
      expect(await violations(page), "dictionary").toEqual([]);
      // a verb, whose tables of forms are wider than a phone
      await page.goto("word/?l=L2ce5d15f97");
      await expect(page.locator("details.occ").first()).toBeVisible();
      expect(await violations(page), "dictionary, a verb").toEqual([]);
      await page.goto("search/?q=%D0%BE%D1%82%D1%87%D0%B5");
      await expect(page.getByRole("region", { name: "Dictionary words", exact: true }).getByRole("listitem").first()).toBeVisible();
      expect(await violations(page), "search").toEqual([]);
      await page.goto("handout/?c=MATT.6&from=9&to=13&parts=old,today,il,tr,notes");
      await expect(page.locator(".wordlist tbody tr").first()).toBeVisible();
      expect(await violations(page), "handout").toEqual([]);
    });

    test("no accessibility violations on the course, testing out, a lesson and a chapter's words", async ({ page }) => {
      await chapterFiles(page);
      await page.goto("course/");
      const testOut = page.getByRole("button", { name: "Test out of Part I" });
      await expect(testOut).toBeVisible();
      expect(await violations(page), "course").toEqual([]);
      await testOut.click();
      await expect(page.locator(".exercise .prompt")).toBeVisible();
      expect(await violations(page), "testing out").toEqual([]);
      await page.goto("chapter/?n=3&s=lesson");
      await expect(page.locator(".lesson table")).toBeVisible();
      expect(await violations(page), "a lesson").toEqual([]);
      await page.goto("chapter/?n=1&s=words");
      await expect(page.locator(".words li").first()).toBeVisible();
      expect(await violations(page), "a chapter's words").toEqual([]);
    });

    test("no accessibility violations in an exercise with its feedback, and in the check's result", async ({ page }) => {
      await chapterFiles(page);
      await page.goto("chapter/?n=3&s=exercises");
      await page.locator(".exercise .opt").first().click();
      await expect(page.locator(".exercise .fb")).not.toBeEmpty();
      expect(await violations(page), "an exercise with its feedback").toEqual([]);
      await page.goto("chapter/?n=3&s=check");
      await page.getByRole("button", { name: "Start the check" }).click();
      for (let i = 0; i < 30 && !(await answerAny(page)); i++);
      await expect(page.locator(".result")).toBeVisible();
      expect(await violations(page), "the check's result").toEqual([]);
    });

    test("no accessibility violations in the review: empty, a card's front and its back", async ({ page }) => {
      await page.goto("review/");
      await expect(page.getByText("Nothing to review today.")).toBeVisible();
      expect(await violations(page), "an empty review").toEqual([]);
      const otche = await reader(page);
      await otche.click();
      await expect.poll(async () => Object.keys(await cards(page))).toContain("w:L18ab257755");
      await page.goto("review/");
      await page.getByRole("button", { name: "Start" }).click();
      await expect(page.locator(".rcard .ask")).toBeFocused();
      expect(await violations(page), "a card's front").toEqual([]);
      await page.getByRole("button", { name: "Show answer" }).click();
      await expect(page.getByRole("button", { name: /^Got it/ })).toBeVisible();
      expect(await violations(page), "a card's back").toEqual([]);
    });
  });
}
