// Accessibility: axe finds nothing against WCAG 2.1 A and AA on any screen, in light and in dark.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

// axe takes several seconds over a chapter's words, and Firefox and WebKit take longer
test.describe.configure({ timeout: 60_000 });

/** What axe finds on the page as it stands, one line for each rule broken, naming where. */
async function violations(page: Page): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  return violations.map((v) => `${v.id}: ${v.help} — ${v.nodes.slice(0, 4).map((n) => n.target.join(" ")).join(" | ")}`);
}

const row = (page: Page, name: string) => page.getByRole("group", { name, exact: true });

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
  });
}
