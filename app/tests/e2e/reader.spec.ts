// The reading screen, against the built site with the real data (npm run data first).
import { expect, test, type Page } from "@playwright/test";
import { cards, putCards } from "./idb";
import { answered, noMeanings, serveMeanings, settle } from "./meanings";

const LEGEND =
  "Under each word, its meaning; where it has no checked meaning yet, the Greek word it translates. ≈ marks the Greek its dictionary word usually translates, where the word isn't linked to the Greek text.";

const BASE = (process.env.ISKONI_BASE ?? "/").replace(/\/?$/, "/");

// Greek is written with escapes, in NFC, as the data has it
const PATER = "πάτερ"; // πάτερ
const ELEEO = "ἐλεέω"; // ἐλεέω
const PATER_HEMON = "Πάτερ ἡμῶν"; // Πάτερ ἡμῶν

const row = (page: Page, name: string) => page.getByRole("group", { name, exact: true });
const words = (page: Page, name: string) => row(page, name).locator("button.w");
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("iskoni.settings") ?? "null"));

test("opens Matthew 6 at verse 9 from Zographensis", async ({ page }) => {
  await page.goto("read/?c=MATT.6&v=9");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Matthew 6");
  await expect(page).toHaveTitle("Matthew 6 · Iskoni");
  const v9 = row(page, "Matthew 6:9");
  const otche = words(page, "Matthew 6:9").nth(5);
  await expect(otche).toHaveText("Отьче");
  await expect(v9.locator(".source")).toHaveText("Codex Zographensis, about 1000");
  await expect(row(page, "Matthew 6:1").locator(".source")).toHaveText("Codex Marianus, about 1000");
  await expect(row(page, "Matthew 6:14").locator(".source")).toHaveText("Codex Marianus, about 1000");
  await expect(row(page, "Matthew 6:10").locator(".source")).toHaveCount(0);
  // v scrolls to the verse and highlights it
  await expect(v9).toHaveClass(/\bhl\b/);
  await expect(v9).toBeInViewport();
  // each word is a button in Slavonic whose name is the word as shown, then in Latin letters for
  // screen readers: a person using speech input can say what they see (WCAG 2.5.3)
  await expect(otche).toHaveAttribute("lang", "cu");
  await expect(otche).toHaveAccessibleName("Отьче (otĭče)");
  await expect(otche).toHaveAttribute("data-id", "zogr:3523813");
  // "Continue reading" remembers the chapter
  expect((await saved(page)).last).toBe("MATT.6");
});

test("the Manuscript switch shows the edition's letters", async ({ page }) => {
  await page.goto("read/?c=MATT.6&v=9");
  const otche = words(page, "Matthew 6:9").nth(5);
  await expect(otche).toHaveText("Отьче");
  await expect(page.getByRole("button", { name: "Reading spelling" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Manuscript" }).click();
  await expect(page.getByRole("button", { name: "Manuscript" })).toHaveAttribute("aria-pressed", "true");
  await expect(otche).toHaveText("Ѡ҃че");
  await page.reload();
  await expect(otche).toHaveText("Ѡ҃че");
  await page.getByRole("button", { name: "Reading spelling" }).click();
  await expect(otche).toHaveText("Отьче");
});

test("Today's text puts the Elizabeth Bible's verse under each verse", async ({ page }) => {
  // the address can ask for it, as search results do, without changing the setting
  await page.goto("read/?c=PS.50&v=3&today=1");
  const v3 = row(page, "Psalm 50:3");
  await expect(v3.locator(".today .label")).toHaveText("Elizabeth Bible (1751) [1]");
  await expect(page.getByRole("button", { name: "Today's text" })).toHaveAttribute("aria-pressed", "true");

  await page.goto("read/?c=MATT.6&v=9");
  const v9 = row(page, "Matthew 6:9");
  await expect(v9.locator(".today")).toHaveCount(0);
  await page.getByRole("button", { name: "Today's text" }).click();
  await expect(page.getByRole("button", { name: "Today's text" })).toHaveAttribute("aria-pressed", "true");
  await expect(v9.locator(".today")).toContainText("на́шъ");
  // the same verse number in both, so no number in brackets
  await expect(v9.locator(".today .label")).toHaveText("Elizabeth Bible (1751)");
  await expect(page.locator(".row .today")).toHaveCount(34);
  expect((await saved(page)).today).toBe(true);
});

test("Interlinear prints the Greek word under each word, marked as Greek", async ({ page }) => {
  // without meanings of ours: a checked meaning takes the Greek word's place (the next test)
  await noMeanings(page);
  await page.goto("read/?c=MATT.6&v=9");
  await page.getByRole("button", { name: "Interlinear" }).click();
  await expect(page.getByRole("button", { name: "Interlinear" })).toHaveAttribute("aria-pressed", "true");
  const pair = row(page, "Matthew 6:9").locator(".il").nth(5);
  await expect(pair.locator("button.w")).toHaveText("Отьче");
  await expect(pair.locator(".gk")).toHaveText(PATER);
  await expect(pair.locator('.gk [lang="grc"]')).toHaveText(PATER);
  const word = (await pair.locator("button.w").boundingBox())!;
  const greek = (await pair.locator(".gk").boundingBox())!;
  expect(greek.y).toBeGreaterThanOrEqual(word.y + word.height - 1);
});

test("Interlinear prints the checked meaning under the word", async ({ page }) => {
  await serveMeanings(page);
  await page.goto("read/?c=MATT.6&v=9");
  await expect(words(page, "Matthew 6:9").nth(5)).toHaveText("Отьче");
  await Promise.all([answered(page), page.getByRole("button", { name: "Interlinear" }).click()]);
  const pairs = row(page, "Matthew 6:9").locator(".il");
  // Отьче's dictionary word has a meaning of ours: it replaces the Greek, without the ≈ mark
  await expect(pairs.nth(5).locator(".gk")).toHaveText("father");
  await expect(pairs.nth(5).locator('.gk [lang="grc"]')).toHaveCount(0);
  await expect(pairs.nth(5).locator(".approx")).toHaveCount(0);
  // a word without one still shows its Greek
  await expect(pairs.nth(6).locator(".gk")).toHaveText(/\S/);
  await expect(pairs.nth(6).locator('.gk [lang="grc"]')).toHaveCount(1);
  await expect(page.locator(".legend").first()).toHaveText(LEGEND);
  // one line says how the meanings of ours were checked
  await expect(page.locator(".legend.meanings-note")).toHaveText("Meanings: Not yet checked by a specialist");
});

test("Interlinear says nothing of our meanings when no word on screen has one", async ({ page }) => {
  await serveMeanings(page, { schema: 1, words: {} });
  await page.goto("read/?c=MATT.6&v=9");
  await expect(words(page, "Matthew 6:9").nth(5)).toHaveText("Отьче");
  await Promise.all([answered(page), page.getByRole("button", { name: "Interlinear" }).click()]);
  await expect(row(page, "Matthew 6:9").locator(".il").nth(5).locator(".gk")).toHaveText(PATER);
  await settle(page);
  await expect(page.locator(".legend").first()).toHaveText(LEGEND);
  await expect(page.locator(".meanings-note")).toHaveCount(0);
});

test("in the Psalter, Interlinear marks the Greek a word usually translates", async ({ page }) => {
  // the course's checked meanings stand in for the Greek (по has one since chapter 3); this test is about the Greek
  await noMeanings(page);
  await page.goto("read/?c=PS.50&v=3");
  await page.getByRole("button", { name: "Interlinear" }).click();
  const pairs = row(page, "Psalm 50:3").locator(".il");
  await expect(pairs.nth(0).locator("button.w")).toHaveText("Помилоуи");
  await expect(pairs.nth(0).locator(".gk")).toHaveText(`≈ ${ELEEO}`);
  await expect(pairs.nth(0).locator('.gk [lang="grc"]')).toHaveText(ELEEO);
  await expect(pairs.nth(3).locator("button.w")).toHaveText("по");
  await expect(pairs.nth(3).locator(".gk")).toHaveCount(0);
  await expect(page.locator(".legend").first()).toContainText("≈");
});

test("a translation stays hidden until asked", async ({ page }) => {
  await page.goto("read/?c=MATT.6&v=9");
  const v9 = row(page, "Matthew 6:9");
  await expect(v9.getByText("Our Father which art in heaven")).toHaveCount(0);
  await v9.getByRole("button", { name: "Show translation" }).click();
  await expect(v9.locator(".tr")).toContainText("Our Father which art in heaven");
  await expect(v9.locator(".tr .label")).toHaveText(["King James Version", "Patriarchal Text (Antoniades)"]);
  await expect(v9.locator('.tr [lang="grc"]')).toContainText(PATER_HEMON);
  await expect(v9.getByRole("button", { name: "Hide translation" })).toHaveAttribute("aria-expanded", "true");
  await v9.getByRole("button", { name: "Hide translation" }).click();
  await expect(v9.locator(".tr")).toHaveCount(0);

  await page.evaluate(() => localStorage.setItem("iskoni.settings", JSON.stringify({ v: 1, english: "modern" })));
  await page.reload();
  await row(page, "Matthew 6:9").getByRole("button", { name: "Show translation" }).click();
  await expect(row(page, "Matthew 6:9").locator(".tr")).toContainText("Our Father in heaven");
  await expect(row(page, "Matthew 6:9").locator(".tr .label").first()).toHaveText("World English Bible");
});

test("Matthew 1 shows today's text with a note for each verse", async ({ page }) => {
  await page.goto("read/?c=MATT.1");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Matthew 1");
  await expect(page.locator(".row")).toHaveCount(25);
  await expect(page.locator(".row .gap-note")).toHaveCount(25);
  await expect(page.locator(".row .today")).toHaveCount(25);
  await expect(page.locator(".row .old")).toHaveCount(0);
  await expect(page.locator(".row .gap-note").first())
    .toHaveText("No old text survives for this verse in the data. Today's text is shown instead.");
});

test("Psalm 50 shows both numbers and keeps its title verses together", async ({ page }) => {
  await page.goto("read/?c=PS.50");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Psalm 50 (51)");
  await expect(page.locator(".row .vn").first()).toHaveText("1–2");
  await expect(page.locator(".row .vn").nth(1)).toHaveText("3");
  await expect(page.locator(".row")).toHaveCount(20);
  await expect(row(page, "Psalm 50:1–2")).toBeVisible();
  // one manuscript, so nothing to choose
  await expect(page.getByRole("combobox", { name: "Read from" })).toHaveCount(0);
});

test("Psalm 118 shows all 176 verses and a note opens in the last", async ({ page }) => {
  await page.goto("read/?c=PS.118");
  await expect(page.locator(".row")).toHaveCount(176);
  const word = words(page, "Psalm 118:176").first();
  await word.click();
  await expect(word).toHaveClass(/\bsel\b/);
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("dialog")).toBeInViewport();
});

test("the edition's brackets print as they are", async ({ page }) => {
  await page.goto("read/?c=JOHN.1&v=11");
  await expect(words(page, "John 1:11").last()).toHaveText("п[риѧ]шѧ");
  await page.getByRole("button", { name: "Manuscript" }).click();
  await expect(words(page, "John 1:11").last()).toHaveText("п[риѧ]шѧ");
});

test("an unknown chapter in the address says so", async ({ page }) => {
  for (const address of ["read/?c=MATT.99", "read/", "read/?c=matthew"]) {
    await page.goto(address);
    await expect(page.getByRole("heading", { level: 1 }), address).toHaveText("No such chapter");
    await expect(page.getByRole("link", { name: "Choose one on the home page" })).toHaveAttribute("href", BASE);
  }
});

test("the passage is one tab stop and the arrow keys move word by word", async ({ page }) => {
  await page.goto("read/?c=MATT.6");
  const first = words(page, "Matthew 6:1").first();
  // the control just before the passage
  await page.getByRole("link", { name: "Make a handout" }).focus();
  await page.keyboard.press("Tab");
  await expect(first).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(words(page, "Matthew 6:1").nth(1)).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(first).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(words(page, "Matthew 6:2").first()).toBeFocused();
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => document.activeElement?.closest(".passage") === null)).toBe(true);
  // coming back lands on the word left
  await page.keyboard.press("Shift+Tab");
  await expect(words(page, "Matthew 6:2").first()).toBeFocused();
  // the end of a verse leads on to its translation, then to the next verse
  await page.keyboard.press("ArrowUp");
  await expect(first).toBeFocused();
  const count = await words(page, "Matthew 6:1").count();
  for (let i = 1; i < count; i++) await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(row(page, "Matthew 6:1").getByRole("button", { name: "Show translation" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(row(page, "Matthew 6:1").locator(".tr")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(words(page, "Matthew 6:2").first()).toBeFocused();
});

test("a word you open joins your review, once, unless the setting is off", async ({ page }) => {
  await page.goto("settings/");
  await page.getByRole("checkbox", { name: "Add words I tap to my review" }).uncheck();
  await page.goto("read/?c=MATT.6&v=9");
  await words(page, "Matthew 6:9").nth(6).click(); // нашь, with the setting off
  // a card waits for the dictionary, as the note does: once the note has it, a card would follow at once
  await expect(page.getByRole("dialog").getByRole("button", { name: "More" })).toBeVisible();
  await page.waitForTimeout(500);
  expect(await cards(page)).toEqual({});
  await page.goto("settings/");
  await page.getByRole("checkbox", { name: "Add words I tap to my review" }).check();
  await page.goto("read/?c=MATT.6&v=9");
  const otche = words(page, "Matthew 6:9").nth(5);
  await otche.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect.poll(async () => Object.keys(await cards(page))).toEqual(["w:L18ab257755"]);
  const card = (await cards(page))["w:L18ab257755"];
  expect(card).toMatchObject({ kind: "w", lemma: "L18ab257755", from: "tap", reps: 0,
    ctx: { c: "MATT 6", t: "zogr:3523813", ms: "zogr" } });
  // opening it again, on this visit or the next, adds nothing and changes nothing
  await page.keyboard.press("Escape");
  await otche.click();
  await page.reload();
  await otche.click();
  await expect(page.getByRole("dialog").getByRole("button", { name: "More" })).toBeVisible();
  await page.waitForTimeout(500);
  expect(await cards(page)).toEqual({ "w:L18ab257755": card });
  // the word looks as it did: a card never reviewed is still new
  await expect(otche).toHaveClass("w sel");
});

test("the dots fade as you learn a word, and are gone once you know it", async ({ page }) => {
  await page.goto("read/?c=MATT.6&v=9");
  const v9 = words(page, "Matthew 6:9");
  await expect(v9.nth(5)).toHaveText("Отьче");
  const now = Date.now();
  const reviewed = { kind: "w", from: "tap", added: now - 864e5 * 60, due: now + 864e5 * 30, elapsed_days: 0, scheduled_days: 30,
    learning_steps: 0, reps: 4, lapses: 0, last_review: now - 864e5, difficulty: 5 };
  const learning = { ...reviewed, id: "w:L18ab257755", lemma: "L18ab257755", state: 2, stability: 6 }; // Отьче
  const known = { ...reviewed, id: "w:Ld9ea5f9060", lemma: "Ld9ea5f9060", state: 2, stability: 40 }; // нашь
  await expect.poll(() => putCards(page, [learning, known])).toBe(true);
  await page.reload();
  await expect(v9.nth(5)).toHaveClass("w lrn");
  await expect(v9.nth(6)).toHaveClass("w kn");
  await expect(v9.nth(4)).toHaveClass("w"); // вꙑ, new to you
  const dots = (i: number) => v9.nth(i).evaluate((el) => getComputedStyle(el).backgroundImage);
  expect(await dots(4)).toContain("rgb(189, 182, 168)");
  expect(await dots(5)).toContain("rgb(213, 208, 200)"); // half the contrast
  expect(await dots(6)).toBe("none");
});

test.describe("at 320 pixels wide", () => {
  test.use({ viewport: { width: 320, height: 640 } });

  test("the page fits 320 pixels without sideways scrolling", async ({ page }) => {
    const fits = async (what: string) => {
      const [scroll, inner] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
      expect(scroll, what).toBeLessThanOrEqual(inner);
    };
    for (const c of ["MATT.6", "PS.118"]) {
      await page.goto(`read/?c=${c}`);
      await expect(page.locator(".row").first()).toBeVisible();
      await fits(c);
    }
    // with every switch on and a translation open
    await page.evaluate(() => localStorage.setItem("iskoni.settings", JSON.stringify({ v: 1, today: true, interlinear: true })));
    for (const c of ["MATT.6", "PS.118"]) {
      await page.goto(`read/?c=${c}`);
      await expect(page.locator(".row .gk").first()).toBeVisible();
      await page.locator(".row .reveal").first().click();
      await expect(page.locator(".row .tr").first()).toBeVisible();
      await fits(`${c}, every switch on`);
    }
  });
});

test("a verse the chosen manuscript lacks says so, with a link to the other", async ({ page }) => {
  await page.goto("read/?c=MATT.5");
  await page.getByRole("combobox", { name: "Read from" }).selectOption("marianus");
  await expect(page).toHaveURL(/[?&]ms=marianus(&|$)/);
  const v1 = row(page, "Matthew 5:1");
  await expect(v1.locator(".lacks")).toContainText("Codex Marianus lacks this verse.");
  await expect(v1.getByRole("link", { name: "Read it in Codex Zographensis" }))
    .toHaveAttribute("href", `${BASE}read/?c=MATT.5&v=1&ms=zogr`);
  await expect(row(page, "Matthew 5:24").locator(".lacks")).toHaveCount(0);
  await expect(row(page, "Matthew 5:24").locator(".source")).toHaveText("Codex Marianus, about 1000");
  // the choice is in the address, so a reload keeps it
  await page.reload();
  await expect(page.getByRole("combobox", { name: "Read from" })).toHaveValue("marianus");
});

test("a line with no canonical number keeps its place, labeled softly", async ({ page }) => {
  await page.goto("read/?c=PS.71");
  const last = page.locator(".row").last();
  await expect(last.locator(".vn")).toHaveText("20");
  await expect(last.locator(".vn")).toHaveCSS("color", "rgb(107, 102, 94)");
  await expect(last.locator(".gap-note")).toHaveCount(0);
  await last.getByRole("button", { name: "Show translation" }).click();
  await expect(last.locator(".tr")).toContainText("The hymns of David the son of Jessæ are ended.");
  // a line only today's text has shows only with it
  await page.goto("read/?c=PS.115");
  await expect(page.locator(".row .vn").first()).toHaveText("1");
  await page.getByRole("button", { name: "Today's text" }).click();
  await expect(page.locator(".row .vn").first()).toHaveText("Title");
  await expect(page.locator(".row").first().locator(".today")).toContainText("А҆ллилꙋ́їа");
});

test("a file that fails to load says which, and Try again loads it", async ({ page }) => {
  let fail = true;
  await page.route("**/data/treebank/old/MATT/6.json", (route) =>
    fail ? route.fulfill({ status: 500, body: "" }) : route.continue());
  await page.goto("read/?c=MATT.6");
  const alert = page.getByRole("alert");
  await expect(alert).toContainText("treebank/old/MATT/6.json");
  fail = false;
  await alert.getByRole("button", { name: "Try again" }).click();
  await expect(words(page, "Matthew 6:9").nth(5)).toHaveText("Отьче");
});

test("choosing a manuscript or switching Today's text off keeps the address in step", async ({ page }) => {
  await page.goto("read/?c=MATT.6&v=9&today=1");
  await page.getByRole("button", { name: "Today's text" }).click();
  await expect(page).not.toHaveURL(/today=/);
  await expect(page.getByRole("button", { name: "Today's text" })).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("combobox", { name: "Read from" }).selectOption("zogr");
  await expect(page).toHaveURL(/[?&]ms=zogr(&|$)/);
  await page.getByRole("combobox", { name: "Read from" }).selectOption("");
  await expect(page).not.toHaveURL(/ms=/);
  await expect(page.getByRole("link", { name: /Matthew 7/ })).toHaveAttribute("href", `${BASE}read/?c=MATT.7`);
  await expect(page.getByRole("link", { name: /Matthew 5/ })).toHaveAttribute("href", `${BASE}read/?c=MATT.5`);
});
