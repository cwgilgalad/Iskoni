// Exercises, the chapter check and testing out of Part I, against the built site with the real data (npm run data
// first). The chapter files are written in Plan 4, so chapters 1–3 come from tests/e2e/fixtures/course/.
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { cards, putCards } from "./idb";

const read = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const COURSE = read("../../public/data/treebank/course.json");
const DAY = 86_400_000;

test.beforeEach(async ({ page }) => {
  for (const n of ["01", "02", "03"]) {
    const body = read(`./fixtures/course/${n}.json`);
    await page.route(`**/content/course/${n}.json`, (route) => route.fulfill({ json: body }));
  }
});

const item = (page: Page) => page.locator(".exercise");
const count = (page: Page) => item(page).locator(".count");
const option = (page: Page, text: string) => item(page).locator(".opt").filter({ hasText: text });
const feedback = (page: Page) => item(page).locator(".fb");
const next = (page: Page) => item(page).getByRole("button", { name: /^(Next|See how you did)$/ });
const words = (page: Page) => item(page).locator(".verses .word");
const steps = (page: Page) => page.locator(".steps li");

async function type(page: Page, answer: string) {
  await item(page).getByRole("textbox", { name: "Your answer" }).fill(answer);
  await item(page).getByRole("button", { name: "Check" }).click();
}

async function translate(page: Page, mine: string, same: boolean) {
  await item(page).getByRole("textbox", { name: "Your translation" }).fill(mine);
  await item(page).getByRole("button", { name: "Compare with the model" }).click();
  await item(page).getByRole("button", { name: same ? "Mine says the same" : "Mine differs" }).click();
}

/** Answers the current item, then goes on. */
async function answer(page: Page, how: () => Promise<unknown>) {
  await how();
  await expect(feedback(page)).not.toBeEmpty();
  await next(page).click();
}

/** Chapter 3's six exercises, each answered right. */
const EXERCISES = (page: Page) => [
  () => option(page, "-и").click(),
  () => type(page, "отьче"),
  () => option(page, "vocative singular").click(),
  () => words(page).nth(5).click(),
  () => option(page, "πάτερ").click(),
  () => translate(page, "So pray: Our Father, who is in heaven, may your name be holy.", true),
];

/** Chapter 3's check, with the first, fourth and last questions missed. */
const CHECK = (page: Page) => [
  () => option(page, "господе").click(),
  () => option(page, "боже").click(),
  () => type(page, "отьче"),
  () => option(page, "nominative singular").click(),
  () => option(page, "locative plural").click(),
  () => words(page).nth(5).click(),
  () => option(page, "πάτερ").click(),
  () => option(page, "ὄνομα").click(),
  () => option(page, "father").click(),
  () => translate(page, "Let your kingdom arrive.", false),
];

test("a choose exercise explains the answer, right or wrong", async ({ page }) => {
  await page.goto("chapter/?n=3&s=exercises");
  await expect(steps(page).nth(3)).toContainText("6 exercises, each explained");
  await expect(count(page)).toHaveText("Exercise 1 of 6");
  await expect(item(page).locator(".q")).toContainText("Make the vocative of");
  await expect(item(page).locator(".q [lang=cu]")).toHaveText("господь");
  await expect(item(page).locator(".status")).toContainText("Not yet checked by a specialist");
  await expect(feedback(page)).toBeEmpty();
  await option(page, "-е").click();
  await expect(feedback(page)).toContainText("Not quite.");
  // Slavonic is read in Latin letters too (Cu), so its words are checked on their own
  await expect(feedback(page)).toContainText("belongs to another class, whose vocative ends in");
  await expect(feedback(page).locator(".answer")).toContainText("The answer:");
  await expect(feedback(page).locator(".answer [lang=cu]")).toHaveText("и");
  await expect(option(page, "-е")).toHaveClass(/wrong/);
  await expect(option(page, "-и")).toHaveClass(/right/);
  await expect(item(page).locator(".opt:enabled")).toHaveCount(0);
  await expect(item(page).getByRole("link", { name: "Report a mistake" })).toBeVisible();
  await expect(next(page)).toBeFocused();
  await next(page).click();
  await expect(count(page)).toHaveText("Exercise 2 of 6");
  await expect(item(page).locator(".q")).toBeFocused();

  await page.reload();
  await option(page, "-и").click();
  await expect(feedback(page)).toContainText("Right.");
  await expect(feedback(page)).toContainText(" takes -");
  await expect(feedback(page).locator("[lang=cu]").last()).toHaveText("помилоуи");
  await expect(feedback(page).locator(".answer")).toHaveCount(0);
  await expect(option(page, "-и")).toHaveClass(/right/);
});

test("a typed answer box has the letter keyboard", async ({ page }) => {
  await page.goto("chapter/?n=3&s=exercises");
  await answer(page, EXERCISES(page)[0]);
  await expect(count(page)).toHaveText("Exercise 2 of 6");
  const box = item(page).getByRole("textbox", { name: "Your answer" });
  await expect(item(page).getByRole("button", { name: "Check" })).toBeDisabled();
  await box.fill("от");
  await item(page).getByRole("button", { name: "Slavonic letters" }).click();
  await page.getByRole("button", { name: "front yer ь" }).click();
  await expect(box).toBeFocused();
  await box.press("End");
  await box.pressSequentially("че");
  await expect(box).toHaveValue("отьче");
  await box.press("Enter");
  await expect(feedback(page)).toContainText("Right.");
  await expect(feedback(page)).toContainText("Before the ending -");
  await expect(box).not.toBeEditable();

  // a known wrong answer gets its own explanation, and the answer
  await page.reload();
  await answer(page, EXERCISES(page)[0]);
  await type(page, "Отьце");
  await expect(feedback(page)).toContainText("Not quite.");
  await expect(feedback(page)).toContainText("Close: before the ending");
  await expect(feedback(page).locator(".answer [lang=cu]")).toHaveText("отьче");
});

test("a find exercise takes a tap on a word of the passage", async ({ page }) => {
  await page.goto("chapter/?n=3&s=exercises");
  for (const how of EXERCISES(page).slice(0, 3)) await answer(page, how);
  await expect(count(page)).toHaveText("Exercise 4 of 6");
  await expect(words(page)).toHaveCount(16);
  await expect(words(page).nth(5).locator("[lang=cu]")).toHaveText("Отьче");
  await words(page).nth(4).click();
  await expect(feedback(page)).toContainText("Not quite.");
  await expect(feedback(page)).toContainText("is nominative: it names the ones who pray.");
  await expect(feedback(page).locator(".answer [lang=cu]")).toHaveText(["Отьче", "нашь"]);
  await expect(words(page).nth(4)).toHaveClass(/wrong/);
  await expect(words(page).nth(5)).toHaveClass(/right/);
  await expect(words(page).nth(6)).toHaveClass(/right/);
  await expect(item(page).locator(".word:enabled")).toHaveCount(0);

  await page.reload();
  for (const how of EXERCISES(page).slice(0, 3)) await answer(page, how);
  await words(page).nth(6).click();
  await expect(feedback(page)).toContainText("Right.");
});

test("a translate exercise shows the model answer to compare with yours", async ({ page }) => {
  await page.goto("chapter/?n=3&s=exercises");
  for (const how of EXERCISES(page).slice(0, 5)) await answer(page, how);
  await expect(count(page)).toHaveText("Exercise 6 of 6");
  await expect(item(page).locator(".verses [lang=cu]").first()).toHaveText("тако");
  const box = item(page).getByRole("textbox", { name: "Your translation" });
  await expect(item(page).getByRole("button", { name: "Compare with the model" })).toBeDisabled();
  await box.fill("So pray: Our Father, who is in heaven, may your name be holy.");
  await item(page).getByRole("button", { name: "Compare with the model" }).click();
  await expect(item(page).locator(".model")).toContainText("So pray ye: Our Father, who art in heaven, hallowed be thy name.");
  await expect(item(page).locator(".model")).toBeFocused();
  await expect(box).not.toBeEditable();
  await item(page).getByRole("button", { name: "Mine says the same" }).click();
  await expect(feedback(page)).toContainText("Right.");
  await expect(feedback(page)).toContainText("calls on Him");
  await next(page).click();
  // the exercises end with the score, and the step is done
  await expect(page.locator(".result")).toHaveText("You got 6 of 6 right.");
  await expect(page.locator(".result")).toBeFocused();
  await expect(steps(page).nth(3)).toHaveClass(/done/);
  await expect(steps(page).nth(3)).toContainText("6 of 6 right");
  await expect(page.getByRole("link", { name: "Go on to the chapter check" })).toHaveAttribute("href", /\/chapter\/\?n=3&s=check$/);
  await page.reload();
  await expect(steps(page).nth(3)).toContainText("6 of 6 right");
  await expect(page.getByText("You did these: 6 of 6 right.")).toBeVisible();
  await page.getByRole("button", { name: "Do them again" }).click();
  await expect(count(page)).toHaveText("Exercise 1 of 6");
});

test("the check shows the score and what to review, and you can move on either way", async ({ page }) => {
  await page.goto("chapter/?n=3&s=check");
  await expect(steps(page).nth(4)).toContainText("10 questions; you can move on either way");
  await expect(page.getByText("10 questions. You can move on whatever your score.")).toBeVisible();
  await page.getByRole("button", { name: "Start the check" }).click();
  await expect(count(page)).toHaveText("Question 1 of 10");
  await expect(item(page).locator(".q")).toBeFocused();
  for (const how of CHECK(page)) await answer(page, how);
  await expect(page.locator(".result")).toHaveText("You got 7 of 10 right.");
  await expect(page.getByRole("heading", { name: "Review these" })).toBeVisible();
  const missed = page.locator(".missed li");
  await expect(missed.locator("[lang=cu]")).toHaveText(["господь", "Отьче", "цѣсарьствиѥ"]);
  await expect(missed.nth(1)).toContainText("Matthew 6:9");
  await expect(page.getByText("They're in your review now.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Go on to chapter 4" })).toHaveAttribute("href", /\/chapter\/\?n=4$/);
  await expect(steps(page).nth(4)).toHaveClass(/done/);
  await expect(steps(page).nth(4)).toContainText("7 of 10 right");
  await page.getByRole("button", { name: "Try the check again" }).click();
  await expect(count(page)).toHaveText("Question 1 of 10");
  await page.reload();
  await expect(page.getByText("Last time you got 7 of 10 right.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Try the check again" })).toBeVisible();
});

test("missed check items join the review", async ({ page }) => {
  await page.goto("chapter/?n=3&s=check");
  await expect(page.getByRole("button", { name: "Start the check" })).toBeVisible();
  const now = await page.evaluate(() => Date.now());
  const seen = {
    id: "f:zogr:3523813", kind: "f", lemma: "L18ab257755", ctx: { c: "MATT 6", t: "zogr:3523813", ms: "zogr" }, from: "reading",
    chapter: 3, added: now - 9 * DAY, due: now + 3 * DAY, stability: 5, difficulty: 5, elapsed_days: 1, scheduled_days: 3,
    learning_steps: 0, reps: 3, lapses: 0, state: 2, last_review: now - DAY,
  };
  expect(await putCards(page, [seen])).toBe(true);
  await page.getByRole("button", { name: "Start the check" }).click();
  for (const how of CHECK(page)) await answer(page, how);
  await expect(page.getByText("They're in your review now.")).toBeVisible();
  const saved = await cards(page);
  expect(Object.keys(saved).sort()).toEqual(["f:zogr:3523813", "w:L2ff61ca21c", "w:Lab8811847c"]);
  expect(saved["w:Lab8811847c"]).toMatchObject({ kind: "w", from: "check", state: 0, reps: 0 });
  expect(saved["w:L2ff61ca21c"]).toMatchObject({ kind: "w", from: "check", state: 0 });
  // the word already in the review keeps its history, and comes back today
  expect(saved["f:zogr:3523813"]).toMatchObject({ from: "reading", reps: 3, state: 2 });
  expect(saved["f:zogr:3523813"].due).toBeLessThanOrEqual(await page.evaluate(() => Date.now()));
  await page.goto("review/");
  await expect(page.getByText("3 cards today · about")).toBeVisible();
});

test("testing out of Part I marks it done and adds its words to the review", async ({ page }) => {
  const n = COURSE.chapters["1"].length + COURSE.chapters["2"].length;
  await page.goto("course/");
  await expect(page.locator(".test-out")).toContainText("Already read Cyrillic?");
  await page.getByRole("button", { name: "Test out of Part I" }).click();
  await expect(page.getByRole("heading", { name: "Testing out of Part I" })).toBeVisible();
  await expect(page.getByText("5 questions from chapters 1 and 2. With 4 right, Part I is marked done.")).toBeVisible();
  await expect(count(page)).toHaveText("Question 1 of 5");
  for (const text of ["ѣ", "ѫ", "мꙑтарь", "Отьче", "свѧтитъ"]) await answer(page, () => option(page, text).click());
  await expect(page.locator(".result")).toHaveText(`You got 5 of 5 right. Part I is marked done, and its ${n} words are in your review.`);
  const saved = Object.values(await cards(page));
  expect(saved).toHaveLength(n);
  expect(new Set(saved.map((c) => c.from))).toEqual(new Set(["test"]));
  await expect(page.getByRole("link", { name: "Continue with chapter 3" })).toHaveAttribute("href", /\/chapter\/\?n=3$/);
  await page.getByRole("button", { name: "Back to the course" }).click();
  const chapters = page.locator(".chapters li");
  await expect(chapters.nth(0)).toContainText("5 of 5 steps");
  await expect(chapters.nth(1)).toContainText("5 of 5 steps");
  await expect(page.locator(".test-out")).toHaveCount(0);
  await page.goto("chapter/?n=1");
  await expect(steps(page)).toHaveClass([/done/, /done/, /done/, /done/, /done/]);
  await expect(steps(page).nth(3)).toContainText("Tested out");
  // each step still opens to be done for itself: the reading was never marked read, so its forms can still be added
  await page.goto("chapter/?n=1&s=reading");
  await expect(page.getByRole("button", { name: "Mark as read" })).toBeVisible();
  await expect(page.getByText("You marked this reading read.")).toHaveCount(0);
});

test("testing out with fewer than 80% right adds nothing", async ({ page }) => {
  await page.goto("course/");
  await page.getByRole("button", { name: "Test out of Part I" }).click();
  for (const text of ["ѣ", "ѧ", "мьнѣ", "Отьче", "свѧтитъ"]) await answer(page, () => option(page, text).click());
  await expect(page.locator(".result")).toHaveText("Part I is worth doing: you got 3 of 5.");
  expect(Object.keys(await cards(page))).toHaveLength(0);
  await expect(page.getByRole("link", { name: "Start with chapter 1" })).toHaveAttribute("href", /\/chapter\/\?n=1$/);
  await page.getByRole("button", { name: "Back to the course" }).click();
  await expect(page.locator(".chapters li").nth(0)).toContainText("0 of 5 steps");
  await expect(page.locator(".test-out")).toContainText("Already read Cyrillic?");
});
