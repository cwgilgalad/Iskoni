// The daily review, against the built site with the real data (npm run data first).
import { expect, test, type Page } from "@playwright/test";
import { cards, putCards } from "./idb";
import { answered, FATHER as FATHER_ID, NOT_CHECKED, noMeanings, serveMeanings } from "./meanings";

const FATHER = "w:L18ab257755"; // отьць
const OUR = "w:Ld9ea5f9060"; // нашь

const words = (page: Page) => page.getByRole("group", { name: "Matthew 6:9", exact: true }).locator("button.w");

/** Opens a word of Matthew 6:9 (Zographensis) on the reading screen, and waits until it has joined the review. */
async function tap(page: Page, n: number, id: string) {
  const word = words(page).nth(n);
  await word.click();
  await expect.poll(async () => Object.keys(await cards(page))).toContain(id);
  return word;
}

/** Opens Отьче, which adds отьць to the review. */
async function tapOtche(page: Page) {
  await page.goto("read/?c=MATT.6&v=9");
  await expect(words(page).nth(5)).toHaveText("Отьче");
  return tap(page, 5, FATHER);
}

const card = (page: Page) => page.locator(".rcard");
const ask = (page: Page) => card(page).locator(".ask");

test("an empty review says how words join it", async ({ page }) => {
  await page.goto("review/");
  await expect(page).toHaveTitle("Daily review · Iskoni");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Daily review");
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Review" })).toBeVisible();
  await expect(page.getByText("Nothing to review today.")).toBeVisible();
  await expect(page.getByRole("link", { name: "the course" })).toHaveAttribute("href", /\/course\/$/);
  await expect(page.getByRole("link", { name: "reading" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Start" })).toHaveCount(0);
});

test("a word tapped in the reader comes up in the review", async ({ page }) => {
  // a word without a meaning of ours: the back gives the Greek one
  await noMeanings(page);
  await tapOtche(page);
  await page.goto("review/");
  await expect(page.getByText("1 card today · about 1 minute")).toBeVisible();
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByText("1 of 1")).toBeVisible();
  await expect(page.getByRole("button", { name: "Stop for now" })).toBeVisible();
  // the front: the dictionary word, and the line where it was met, with the word marked
  await expect(card(page).locator(".hw [lang=cu]")).toHaveText("отьць");
  await expect(card(page).locator("mark [lang=cu]")).toHaveText("Отьче");
  await expect(ask(page)).toHaveText("What does it mean?");
  await expect(ask(page)).toBeFocused();
  await expect(card(page)).not.toContainText("πατήρ");
  // the back
  await page.getByRole("button", { name: "Show answer" }).click();
  await expect(card(page)).toContainText("Usually translates Greek πατήρ");
  await expect(card(page)).toContainText("Dodson's Greek–English lexicon, not yet checked");
  await expect(card(page)).toContainText("From Matthew 6:9, where you tapped it");
  await expect(card(page).getByRole("link", { name: "Report a mistake" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Missed it/ })).toContainText("again in 1 minute");
  await expect(page.getByRole("button", { name: /^Got it/ })).toContainText("again in 10 minutes");
});

test("a review card shows the checked meaning", async ({ page }) => {
  await tapOtche(page);
  await serveMeanings(page);
  await Promise.all([answered(page), page.goto("review/")]);
  await page.getByRole("button", { name: "Start" }).click();
  await expect(card(page).locator("mark [lang=cu]")).toHaveText("Отьче");
  await expect(card(page)).not.toContainText("father");
  await page.getByRole("button", { name: "Show answer" }).click();
  await expect(card(page).locator(".meaning")).toHaveText("father");
  await expect(card(page).locator(".meaning + .src")).toHaveText(NOT_CHECKED);
  await expect(card(page)).not.toContainText("Dodson");
  await expect(card(page)).not.toContainText("Usually translates");
  // the report names the file to correct and the word
  const href = await card(page).getByRole("link", { name: "Report a mistake" }).getAttribute("href");
  const where = /\nWhere: (.*)\n/.exec(new URL(href!).searchParams.get("body")!)![1];
  expect(where).toBe(`Daily review (${FATHER_ID}, zogr:3523813, content/meanings.json)`);
});

test("the review works from the keyboard", async ({ page }) => {
  await tapOtche(page);
  await page.goto("review/");
  await page.getByRole("button", { name: "Start" }).focus();
  await page.keyboard.press("Enter");
  for (let i = 0; i < 2; i++) {
    // a new card comes back after 10 minutes, within the session: got twice, it is done for today
    await expect(ask(page)).toBeFocused();
    await page.keyboard.press("Space");
    await expect(page.getByRole("button", { name: /^Got it/ })).toBeVisible();
    await page.keyboard.press("2");
  }
  await expect(page.getByText("Done for today.")).toBeVisible();
  await expect(page.getByText(/^The next card is due in \d+ days?\.$/)).toBeVisible();
  const saved = (await cards(page))[FATHER];
  expect(saved).toMatchObject({ reps: 2, state: 2 });
});

test("a learned word's dots fade in the reader", async ({ page }) => {
  await tapOtche(page);
  await page.goto("review/");
  await page.getByRole("button", { name: "Start" }).click();
  for (let i = 0; i < 2; i++) {
    await page.getByRole("button", { name: "Show answer" }).click();
    await page.getByRole("button", { name: /^Got it/ }).click();
  }
  await expect(page.getByText("Done for today.")).toBeVisible();
  await page.goto("read/?c=MATT.6&v=9");
  await expect(words(page).nth(5)).toHaveClass("w lrn");
});

test("stopping keeps every card graded so far", async ({ page }) => {
  await tapOtche(page);
  await page.keyboard.press("Escape");
  await tap(page, 6, OUR); // нашь
  await page.goto("review/");
  await expect(page.getByText("2 cards today · about 1 minute")).toBeVisible();
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByText("1 of 2")).toBeVisible();
  await page.getByRole("button", { name: "Show answer" }).click();
  await page.getByRole("button", { name: /^Got it/ }).click();
  await expect(page.getByText("2 of 2")).toBeVisible();
  await page.getByRole("button", { name: "Stop for now" }).click();
  await expect(page.getByText("Stopped. Every answer so far is saved.")).toBeVisible();
  await page.reload();
  // отьць, got once, comes back in 10 minutes; нашь is still new
  await expect(page.getByText("1 card today · about 1 minute")).toBeVisible();
  const saved = await cards(page);
  expect(saved[FATHER]).toMatchObject({ reps: 1, state: 1 });
  expect(saved[OUR]).toMatchObject({ reps: 0, state: 0 });
});

test("a card whose verse isn't saved on this device is kept, and the end says why it wasn't shown", async ({ page }) => {
  await tapOtche(page);
  const word = (await cards(page))[FATHER];
  // a form card from the same line, as a chapter's reading adds them
  expect(await putCards(page, [{ ...word, id: `f:${(word.ctx as { t: string }).t}`, kind: "f", from: "reading", chapter: 1 }])).toBe(true);
  await page.route("**/data/treebank/old/MATT/6.json", (route) => route.abort("internetdisconnected"));
  await page.goto("review/");
  await expect(page.getByText("2 cards today", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Start" }).click();
  // the word card shows without its line, and comes back within the session once; the form card can't be answered
  // without its line
  for (let i = 0; i < 2; i++) {
    await expect(ask(page)).toHaveText("What does it mean?");
    await page.getByRole("button", { name: "Show answer" }).click();
    await page.getByRole("button", { name: /^Got it/ }).click();
  }
  const why = "1 card couldn't be shown, as the verse it comes from isn't saved on this device yet. Connect to the internet to review it.";
  await expect(page.getByText("Done for today.")).toBeVisible();
  await expect(page.getByText(why)).toBeVisible();
  // when no card could be shown, the end says only why
  await page.reload();
  await expect(page.getByText("1 card today", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByText(why)).toBeFocused();
  await expect(page.getByText("Done for today.")).toHaveCount(0);
  // online again, it shows
  await page.unroute("**/data/treebank/old/MATT/6.json");
  await page.reload();
  await page.getByRole("button", { name: "Start" }).click();
  await expect(ask(page)).toHaveText("What form is this?");
});
