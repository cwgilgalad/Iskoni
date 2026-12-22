// The course and a chapter's lesson, new words and reading, against the built site with the real data (npm run data
// first). The course's own chapter files are written in Plan 4, so chapter 3's comes from tests/e2e/fixtures/course/.
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { cards } from "./idb";
import { answered, serveMeanings, settle } from "./meanings";

const read = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const FIXTURE = read("./fixtures/course/03.json");
const COURSE = read("../../public/data/treebank/course.json");
const OUTLINE = read("../../../content/course/outline.json");

/** Serves chapter 3's file, or the version of it given, in place of the site's. */
const serve03 = (page: Page, chapter: object = FIXTURE) =>
  page.route("**/content/course/03.json", (route) => route.fulfill({ json: chapter }));

const steps = (page: Page) => page.locator(".steps li");
const lesson = (page: Page) => page.locator(".lesson");

test("the course lists 30 chapters in four parts, those open as links and the rest as later", async ({ page }) => {
  await page.goto("course/");
  await expect(page).toHaveTitle("The course · Iskoni");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("The course");
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Course" })).toHaveAttribute("href", /\/course\/$/);
  await expect(page.getByRole("heading", { level: 2 })).toHaveText([
    "Part I · Letters and sounds",
    "Part II · Nouns and prayer",
    "Part III · Verbs and the Gospel story",
    "Part IV · Psalms and longer sentences",
  ]);
  const chapters = page.locator(".chapters li");
  await expect(chapters).toHaveCount(30);
  await expect(page.locator(".chapters li a")).toHaveCount(OUTLINE.open);
  await expect(chapters.nth(2).getByRole("link")).toHaveText(`3. ${OUTLINE.chapters[2].title}`);
  await expect(chapters.nth(2).getByRole("link")).toHaveAttribute("href", /\/chapter\/\?n=3$/);
  await expect(chapters.nth(2)).toContainText("0 of 5 steps");
  // a title's Slavonic is tagged, and read to screen readers in Latin letters
  await expect(chapters.nth(12)).toContainText("13. The present tense; ");
  await expect(chapters.nth(12).locator('[lang="cu"]')).toHaveText(["бꙑти", "дати", "ꙗсти", "вѣдѣти", "имѣти"]);
  await expect(chapters.filter({ hasText: "Later" })).toHaveCount(30 - OUTLINE.open);
  await expect(chapters.nth(OUTLINE.open - 1)).toContainText("0 of 5 steps");
  await expect(page.getByRole("link", { name: "Continue with chapter 1" })).toHaveAttribute("href", /\/chapter\/\?n=1$/);
});

test("a chapter past the open ones says it comes later, though its file exists", async ({ page }) => {
  // the outline with chapters 1 to 12 open, and a file for chapter 13
  await page.route("**/content/course/outline.json", (route) => route.fulfill({ json: { ...OUTLINE, open: 12 } }));
  await page.route("**/content/course/13.json", (route) => route.fulfill({ json: { ...read("../../../content/course/12.json"), n: 13 } }));
  await page.goto("chapter/?n=13");
  await expect(page.getByText("This chapter comes later.")).toBeVisible();
  await expect(page.getByRole("link", { name: "See the chapters written so far" })).toHaveAttribute("href", /\/course\/$/);
  await expect(steps(page)).toHaveCount(0);
  await expect(lesson(page)).toHaveCount(0);
  // and chapter 12, the last open one, doesn't send the learner on to it
  await page.goto("chapter/?n=12");
  await expect(steps(page)).toHaveCount(5);
  await expect(page.locator('a[href*="chapter/?n=13"]')).toHaveCount(0);
});

test("the Words step shows the checked meaning", async ({ page }) => {
  await serveMeanings(page);
  const [response] = await Promise.all([answered(page), page.goto("chapter/?n=2&s=words")]);
  expect(response.ok()).toBe(true);
  const words = page.locator(".words li");
  await expect(words).toHaveCount(COURSE.chapters["2"].length);
  // отьць, the fifth word of chapter 2, has our meaning; the others keep the Greek one, and the step says so
  await expect(words.nth(4).locator("a [lang=cu]")).toHaveText("отьць");
  await expect(words.nth(4).locator(".meaning")).toHaveText("father");
  await expect(words.nth(4).locator('[lang="grc"]')).toHaveCount(0);
  await expect(words.nth(3).locator('.meaning [lang="grc"]')).toHaveCount(1);
  await expect(page.getByText("Where a word has no checked meaning yet, its meaning is the Greek it usually translates, from Dodson's lexicon, not yet checked."))
    .toBeVisible();
  await expect(page.getByText("Meanings: Not yet checked by a specialist")).toBeVisible();
});

test("the Words step says nothing of our meanings when none is shown", async ({ page }) => {
  await serveMeanings(page, { schema: 1, words: {} });
  await Promise.all([answered(page), page.goto("chapter/?n=2&s=words")]);
  await expect(page.locator(".words li")).toHaveCount(COURSE.chapters["2"].length);
  await expect(page.locator(".words li").nth(4).locator('.meaning [lang="grc"]')).toHaveCount(1);
  await settle(page);
  await expect(page.getByText(/^Meanings: /)).toHaveCount(0);
  await expect(page.getByText("The meanings are the Greek each word usually translates, from Dodson's lexicon, not yet checked.")).toBeVisible();
});

test("a chapter's new words join the review", async ({ page }) => {
  await serveMeanings(page, { schema: 1, words: {} });
  const n = COURSE.chapters["1"].length;
  await page.goto("chapter/?n=1&s=words");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(OUTLINE.chapters[0].title);
  await expect(page.getByRole("heading", { level: 2 })).toHaveText("New words");
  await expect(page.getByText("The meanings are the Greek each word usually translates, from Dodson's lexicon, not yet checked."))
    .toBeVisible();
  const words = page.locator(".words li");
  await expect(words).toHaveCount(n);
  await expect(words.first().locator('a [lang="cu"]')).toHaveCount(1);
  await expect(words.first().locator('[lang="grc"]').first()).toBeVisible();
  await page.getByRole("button", { name: `Add these ${n} words to my review` }).click();
  await expect(page.getByRole("status")).toHaveText(`Added ${n} words to your review.`);
  await expect(steps(page).nth(1)).toHaveClass(/done/);
  expect(Object.keys(await cards(page))).toHaveLength(n);
  // adding them again adds none, and the step stays done
  await page.reload();
  await expect(page.getByText(`These ${n} words are in your review.`)).toBeVisible();
  await expect(page.getByRole("button", { name: /^Add these/ })).toHaveCount(0);
  await page.goto("review/");
  await expect(page.getByText(`${Math.min(n, 20)} cards today`, { exact: false })).toBeVisible();
});

test("a chapter with no content file says its lesson is being written", async ({ page }) => {
  // chapter 1's file is written now, so here it answers 404, as an unwritten chapter's does
  await page.route("**/content/course/01.json", (route) => route.fulfill({ status: 404 }));
  await page.goto("chapter/?n=1");
  await expect(page).toHaveTitle(`${OUTLINE.chapters[0].title} · Chapter 1 · Iskoni`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(OUTLINE.chapters[0].title);
  await expect(page.getByText("Part I · Letters and sounds")).toBeVisible();
  await expect(page.getByText("Chapter 1 of 30")).toBeVisible();
  await expect(page.getByText(`Heard in church: ${OUTLINE.chapters[0].church}`)).toBeVisible();
  await expect(steps(page)).toHaveCount(5);
  await expect(steps(page).nth(0)).toContainText("Being written");
  await expect(steps(page).nth(0).getByRole("link", { name: "Lesson" })).toHaveAttribute("aria-current", "step");
  await expect(page.getByRole("heading", { level: 2 })).toHaveText("Lesson");
  await expect(page.getByText("This lesson is being written.")).toBeVisible();
  // the words and the reading are there all the same
  await expect(steps(page).nth(1)).toContainText(`${COURSE.chapters["1"].length} words`);
  await expect(steps(page).nth(2)).toContainText("Luke 18:13");
  await steps(page).nth(2).getByRole("link", { name: "Reading" }).click();
  await expect(page).toHaveURL(/chapter\/\?n=1&s=reading$/);
  await expect(page.getByRole("link", { name: "Luke 18:13" })).toHaveAttribute("href", /\/read\/\?c=LUKE\.18&v=13&ms=marianus&ch=1$/);
  await page.goBack();
  await expect(page.getByText("This lesson is being written.")).toBeVisible();
});

test("a lesson shows its table, and its Slavonic and Greek are marked", async ({ page }) => {
  await serve03(page);
  await page.goto("chapter/?n=3&s=lesson");
  await expect(page.getByText("Heard in church: The Lord's Prayer, at every service")).toBeVisible();
  await expect(lesson(page).getByRole("heading", { level: 3 })).toHaveText("Calling on God");
  await expect(lesson(page).locator("em").first()).toHaveText("vocative");
  await expect(lesson(page).locator('p [lang="grc"]')).toHaveText(["πάτερ"]);
  const table = lesson(page).getByRole("table");
  await expect(table.locator("caption")).toHaveText("The vocative's endings");
  await expect(table.getByRole("columnheader")).toHaveText(["Noun", "Vocative", "Ending"]);
  await expect(table.locator("tbody tr")).toHaveCount(6);
  await expect(table.locator("tbody tr").nth(2).locator('[lang="cu"]')).toHaveText(["отьць", "отьче", "е"]);
  // the example: Matthew 6:9 from Zographensis, its vocatives marked, in the reading spelling
  const example = lesson(page).locator(".example");
  await expect(example.locator('mark [lang="cu"]')).toHaveText(["Отьче", "нашь"]);
  await expect(example.getByRole("link", { name: "Matthew 6:9, Codex Zographensis" }))
    .toHaveAttribute("href", /\/read\/\?c=MATT\.6&v=9&ms=zogr$/);
  await expect(example.locator('a[href$="/word/?l=L18ab257755"] [lang="cu"]')).toHaveText("отьць");
  await expect(lesson(page).getByRole("link", { name: "Report a mistake" })).toBeVisible();
  // Done marks the step
  await lesson(page).getByRole("button", { name: "Done" }).click();
  await expect(steps(page).nth(0)).toHaveClass(/done/);
  await page.reload();
  await expect(steps(page).nth(0)).toHaveClass(/done/);
  await expect(lesson(page).getByRole("button", { name: "Done" })).toHaveCount(0);
});

test("a lesson whose Done can't be saved says so, and can be marked again", async ({ page }) => {
  await page.goto("chapter/?n=2&s=lesson");
  await expect(page.getByRole("button", { name: "Done" })).toBeVisible();
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = () => {
      throw new DOMException("The device is full.", "QuotaExceededError");
    };
    Object.assign(window, { repair: () => void (IDBObjectStore.prototype.put = put) });
  });
  await page.getByRole("button", { name: "Done" }).click();
  await expect(lesson(page).locator(".said")).toHaveText("This step couldn't be saved on this device. Try again.");
  await page.evaluate(() => (window as unknown as { repair: () => void }).repair());
  await page.getByRole("button", { name: "Done" }).click();
  await expect(steps(page).nth(0)).toHaveClass(/done/);
  await expect(lesson(page).locator(".said")).toHaveText("");
});

test("drafts are hidden in the public build", async ({ page }) => {
  await serve03(page, { ...FIXTURE, lesson: { ...FIXTURE.lesson, status: "draft" } });
  await page.goto("chapter/?n=3&s=lesson");
  await expect(page.getByText("This lesson is being written.")).toBeVisible();
  await expect(lesson(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Calling on God", exact: true })).toHaveCount(0);
  await expect(page.getByRole("table")).toHaveCount(0);
  await expect(steps(page).nth(0)).toContainText("Being written");
});

test("an AI-checked lesson says it is not yet checked by a specialist", async ({ page }) => {
  await serve03(page);
  await page.goto("chapter/?n=3&s=lesson");
  const status = lesson(page).locator(".status");
  await expect(status).toContainText("Not yet checked by a specialist");
  await expect(status.getByRole("link", { name: "How the course is checked" })).toHaveAttribute("href", /\/sources\/#checked$/);
  await expect(steps(page).nth(0)).toContainText("Not yet checked by a specialist");
});

test("marking the reading read adds its forms to review", async ({ page }) => {
  await serve03(page);
  await page.goto("chapter/?n=3&s=reading");
  await expect(page.getByRole("link", { name: "Matthew 6:9–10" })).toHaveAttribute("href", /\/read\/\?c=MATT\.6&v=9&ms=zogr&ch=3$/);
  await page.getByRole("button", { name: "Mark as read" }).click();
  await expect(page.getByRole("status")).toHaveText("Marked as read. Added 2 forms to your review.");
  expect(Object.keys(await cards(page)).sort()).toEqual(["f:zogr:3523813", "f:zogr:3523814"]);
  await expect(steps(page).nth(2)).toHaveClass(/done/);
  await page.reload();
  await expect(steps(page).nth(2)).toHaveClass(/done/);
  await expect(page.getByText("You marked this reading read.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Mark as read" })).toHaveCount(0);
});

test("a chapter whose words can't be fetched offline says so, as a chapter of the course", async ({ page }) => {
  let fail = true;
  await page.route("**/data/treebank/course.json", (route) => (fail ? route.abort("internetdisconnected") : route.fallback()));
  await page.goto("chapter/?n=1&s=words");
  const alert = page.getByRole("alert");
  await expect(alert).toContainText("This chapter of the course isn't saved on this device yet. Connect to the internet to open it.");
  fail = false;
  await alert.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { level: 2 })).toHaveText("New words");
});

test("a chapter that can't be fetched offline says so and offers Try again", async ({ page }) => {
  let fail = true;
  await page.route("**/content/course/03.json", (route) => (fail ? route.abort() : route.fulfill({ json: FIXTURE })));
  await page.goto("chapter/?n=3&s=lesson");
  const alert = page.getByRole("alert");
  await expect(alert).toContainText("This lesson isn't saved on this device yet. Connect to the internet to open it.");
  // the other steps are there all the same
  await expect(steps(page).nth(1)).toContainText("30 words");
  await expect(steps(page).nth(2)).toContainText("Matthew 6:9–10");
  fail = false;
  await alert.getByRole("button", { name: "Try again" }).click();
  await expect(lesson(page).getByRole("heading", { level: 3 })).toHaveText("Calling on God");
  await expect(page.getByRole("alert")).toHaveCount(0);
});
