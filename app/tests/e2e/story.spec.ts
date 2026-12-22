// The story of the language: its page (story/), the course page's way in, and what each section shows. The story's
// file comes from tests/e2e/fixtures/story.json, in which two sections are AI-checked and the rest are drafts. A check
// that a section is absent is only worth making once the file has been answered and the page has drawn: an absent
// section also reads as absent before the file arrives.
import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { fingerprint } from "../../scripts/fingerprint.mjs";

const FILE = "**/content/story.json";
const FIXTURE = JSON.parse(readFileSync(new URL("./fixtures/story.json", import.meta.url), "utf8"));
const SHOWN = FIXTURE.sections.filter((s: { status: string }) => s.status !== "draft");
const DRAFTS = FIXTURE.sections.filter((s: { status: string }) => s.status === "draft");
const NOT_CHECKED = "Not yet checked by a specialist";

/** Serves the fixture, or the version of it given, in place of the site's story. */
const serve = (page: Page, story: object = FIXTURE) => page.route(FILE, (route) => route.fulfill({ json: story }));

/** Lets what the page does after a file arrives run: its promises, then two frames and a timer. */
const settle = (page: Page) =>
  page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 50)))));

/**
 * Opens the story page and returns once the story has been fetched, the page has drawn what it shows (`ready`, a
 * heading or the "being written" line), and it has had time to act on the file.
 */
async function visit(page: Page, ready: (p: Page) => ReturnType<Page["locator"]>, url = "story/") {
  await Promise.all([page.waitForResponse(FILE), page.goto(url)]);
  await ready(page).first().waitFor();
  await settle(page);
}

const sections = (page: Page) => page.locator("h2");
const heading = (page: Page) => page.getByRole("heading", { level: 2 });
const none = (page: Page) => page.getByText("This chapter is being written.");

test("the course page opens the story of the language", async ({ page }) => {
  await page.goto("course/");
  const link = page.getByRole("link", { name: "The story of the language" });
  await expect(link).toHaveAttribute("href", /\/story\/$/);
  // before Part I's heading
  await expect(page.getByRole("heading", { name: /^Part I ·/ })).toBeVisible();
  const order = await page.locator("a, h2").evaluateAll((els) =>
    els.map((e) => (e.textContent ?? "").trim()).filter((t) => t === "The story of the language" || t.startsWith("Part I ·")),
  );
  expect(order.slice(0, 2)).toEqual(["The story of the language", "Part I · Letters and sounds"]);
  await serve(page);
  await link.click();
  await expect(page).toHaveURL(/\/story\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("The story of the language");
  await expect(page).toHaveTitle("The story of the language · Iskoni");
});

test("the story link shows when the outline can't be fetched", async ({ page }) => {
  await page.route("**/content/course/outline.json", (route) => route.abort());
  await page.goto("course/");
  await expect(page.getByRole("alert")).toBeVisible(); // the failed state, not the loading one
  const link = page.getByRole("link", { name: "The story of the language" });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("href", /\/story\/$/);
});

test("shown sections have anchors, status and Report a mistake", async ({ page }) => {
  await serve(page);
  await visit(page, heading);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("The story of the language");
  await expect(heading(page)).toHaveText(SHOWN.map((s: { h: string }) => s.h));
  await expect(sections(page)).toHaveCount(SHOWN.length);
  // each section is a region named by its heading, and its heading is the anchor of the section's id
  for (const s of SHOWN) {
    await expect(page.locator(`h2#${s.id}`)).toHaveText(s.h);
    await expect(page.locator(`section[aria-labelledby="${s.id}"]`)).toHaveCount(1);
  }
  const mission = page.locator('section[aria-labelledby="mission"]');
  // the blocks as lessons show them: a heading, a paragraph with its link, and an example from the reading
  await expect(mission.getByRole("heading", { level: 3 })).toHaveText("A first heading");
  await expect(mission.getByRole("link", { name: "the sounds that changed" })).toHaveAttribute("href", /\/story\/#sounds$/);
  await expect(mission.locator('[lang="cu"]').first()).toBeVisible();
  await expect(mission.locator("figure.example .verses .text")).toHaveCount(1);
  await expect(mission.locator("figure.example")).toContainText("Matthew 6:9");
  await expect(page.locator('section[aria-labelledby="sounds"]').getByRole("table", { name: "Sounds" })).toBeVisible();
  // each says how it was checked, and offers "Report a mistake" naming the file and the section
  await expect(page.locator(".status")).toHaveText([NOT_CHECKED + " · How the course is checked", NOT_CHECKED + " · How the course is checked"]);
  const reports = page.getByRole("link", { name: "Report a mistake" });
  await expect(reports).toHaveCount(SHOWN.length);
  const url = new URL((await reports.nth(1).getAttribute("href"))!);
  const body = url.searchParams.get("body")!;
  expect(body).toContain("What: story section");
  expect(body).toContain(`Where: The story of the language, ${SHOWN[1].h} (content/story.json, ${SHOWN[1].id})`);
  // an address with a section's id opens the page at that section
  await page.goto("course/"); // a hash alone would not load the page again
  await visit(page, heading, "story/#sounds");
  await expect(page.locator("h2#sounds")).toBeInViewport();
  expect(await page.evaluate(() => location.hash)).toBe("#sounds");
});

test("draft sections are hidden in the public build", async ({ page }) => {
  await serve(page);
  await visit(page, heading);
  // the sections served as AI-checked show; the drafts, with their files' headings and text, do not
  await expect(heading(page)).toHaveText(SHOWN.map((s: { h: string }) => s.h));
  for (const s of DRAFTS) {
    await expect(page.getByText(s.h, { exact: false })).toHaveCount(0);
    await expect(page.locator(`#${s.id}`)).toHaveCount(0);
  }
  await expect(page.getByText("Draft: not checked")).toHaveCount(0);
  await expect(none(page)).toHaveCount(0);
  // the same section, served as AI-checked with a record that fits it, shows
  const draft = structuredClone(DRAFTS[0]);
  const checked = { ...structuredClone(draft), status: "ai-checked", checked: { by: "ai", refs: ["a published history"], date: "2026-12-16", hash: fingerprint(draft) } };
  const sections = FIXTURE.sections.map((s: { id: string }) => (s.id === draft.id ? checked : s));
  await page.unroute(FILE);
  await serve(page, { ...FIXTURE, sections });
  await visit(page, (p) => p.locator(`h2#${draft.id}`));
  await expect(heading(page)).toHaveText(sections.filter((s: { status: string }) => s.status !== "draft").map((s: { h: string }) => s.h));
  await expect(page.locator(`h2#${draft.id}`)).toHaveText(draft.h);
});

test("a story with no section shown says it is being written", async ({ page }) => {
  const drafts = { ...FIXTURE, sections: FIXTURE.sections.map((s: object) => ({ ...s, status: "draft", checked: undefined })) };
  await serve(page, drafts);
  await visit(page, none);
  await expect(none(page)).toBeVisible();
  await expect(sections(page)).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Report a mistake" })).toHaveCount(0);
});

test("a story that can't be fetched says so, and trying again loads it", async ({ page }) => {
  await page.route(FILE, (route) => route.abort());
  await Promise.all([page.waitForEvent("requestfailed", (r) => r.url().includes("/content/story.json")), page.goto("story/")]);
  const alert = page.getByRole("alert");
  await expect(alert).toBeVisible();
  await expect(alert).toContainText("story.json");
  await page.unroute(FILE);
  await serve(page);
  await alert.getByRole("button", { name: "Try again" }).click();
  await expect(heading(page).first()).toBeVisible();
});

test("the story page passes axe at phone width", async ({ page }) => {
  await serve(page);
  await page.setViewportSize({ width: 320, height: 800 });
  await visit(page, heading);
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`), scheme).toEqual([]);
  }
  // nothing runs off the screen at 320 pixels
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});
