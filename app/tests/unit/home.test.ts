import { describe, expect, test } from "vitest";
import { books, chapterName, courseLine, noOldNote } from "../../src/lib/home";
import { courseProgress } from "../../src/lib/home-progress";
import { openProgress, type ChapterProgress, type StoredCard } from "../../src/lib/progress";
import type { CatalogChapter, CourseOutline } from "../../src/lib/types";

const ch = (key: string, old: string[], hebrew?: string): CatalogChapter =>
  ({ key, old, ...(hebrew ? { hebrew } : {}), files: { elis: true, links: false, old: old.length > 0, public: true }, gaps: [], verses: 10 }) as CatalogChapter;

describe("the home page's books", () => {
  test("are the five books, each with its chapters in order", () => {
    const list = books([ch("PS 2", ["psal-sin"], "2"), ch("MATT 10", ["marianus"]), ch("MATT 2", []), ch("PS 1", [], "1"), ch("JOHN 1", ["marianus", "zogr"])]);
    expect(list.map((b) => [b.book, b.name, b.chapters.map((c) => c.key)])).toEqual([
      ["MATT", "Matthew", ["MATT 2", "MATT 10"]],
      ["MARK", "Mark", []],
      ["LUKE", "Luke", []],
      ["JOHN", "John", ["JOHN 1"]],
      ["PS", "Psalms", ["PS 1", "PS 2"]],
    ]);
  });

  test("a chapter's name says where it has no old text", () => {
    expect(chapterName(ch("PS 1", [], "1"))).toBe("Psalm 1, not in the Sinai Psalter");
    expect(chapterName(ch("PS 50", ["psal-sin"], "51"))).toBe("Psalm 50 (51)");
    expect(chapterName(ch("MATT 1", []))).toBe("Matthew 1, not in the old manuscripts");
    expect(chapterName(ch("MARK 3", ["marianus", "zogr"]))).toBe("Mark 3");
  });

  test("the note under a book names its chapters with no old text", () => {
    expect(noOldNote("PS", [ch("PS 1", [], "1"), ch("PS 2", ["psal-sin"], "2")])).toBe(
      "Psalm 1 isn't in the Sinai Psalter: it shows today's text only.",
    );
    expect(noOldNote("MATT", [ch("MATT 1", []), ch("MATT 2", []), ch("MATT 3", ["zogr"])])).toBe(
      "Matthew 1 and 2 aren't in the old manuscripts: they show today's text only.",
    );
    expect(noOldNote("LUKE", [ch("LUKE 1", []), ch("LUKE 2", []), ch("LUKE 3", [])])).toBe(
      "Luke 1, 2 and 3 aren't in the old manuscripts: they show today's text only.",
    );
    expect(noOldNote("MARK", [ch("MARK 1", ["marianus"])])).toBeUndefined();
  });
});

describe("the home page's line about the course", () => {
  const T = 1_765_800_000_000;
  const DAY = 86_400_000;
  const outline = {
    schema: 1,
    parts: [{ n: 1, title: "Part I" }],
    chapters: [1, 2, 3].map((n) => ({ n, part: 1, stage: n < 3 ? 1 : 2, title: `Chapter ${n}`, readings: [] })),
  } as unknown as CourseOutline;
  const every = (n: number): ChapterProgress => ({ n, lesson: T, words: T, reading: T, exercises: { at: T, right: 1, of: 1 }, check: { at: T, right: 1, of: 1 } });

  test("invites a newcomer to the course", () => {
    expect(courseLine(outline, [], 0, 0)).toEqual({ kind: "newcomer" });
  });

  test("once there is progress, says where to go on and how many cards are due", () => {
    // tapped words, with no chapter begun
    expect(courseLine(outline, [], 3, 3)).toEqual({ kind: "going", go: { text: "Start the course", href: "/course/" }, due: 3 });
    expect(courseLine(outline, [{ n: 1, words: T }], 21, 20)).toEqual({
      kind: "going", go: { text: "Continue with chapter 1", href: "/chapter/?n=1" }, due: 20,
    });
    expect(courseLine(outline, [every(1)], 21, 0)).toEqual({ kind: "going", go: { text: "Continue with chapter 2", href: "/chapter/?n=2" }, due: 0 });
    // every chapter written so far is done, or the outline couldn't be loaded
    expect(courseLine(outline, [every(1), every(2)], 33, 4)).toEqual({ kind: "going", go: { text: "The course", href: "/course/" }, due: 4 });
    expect(courseLine(undefined, [{ n: 1, words: T }], 21, 5)).toEqual({ kind: "going", go: { text: "The course", href: "/course/" }, due: 5 });
  });

  test("counts today's cards as the review does: every card due, and new cards up to the day's number", async () => {
    const card = (id: string, extra: Partial<StoredCard> = {}): StoredCard => ({
      id, kind: "w", lemma: id.slice(2), from: "words", added: T - DAY, due: T - DAY, stability: 0, difficulty: 0,
      elapsed_days: 0, scheduled_days: 0, learning_steps: 0, reps: 0, lapses: 0, state: 0, ...extra,
    });
    const p = await openProgress({ indexedDB: null, storage: null });
    const seen = { state: 2 as const, reps: 2, stability: 3, first: T - 9 * DAY, last_review: T - 3 * DAY };
    await p.putCards([card("w:A"), card("w:B"), card("w:C", { ...seen, due: T - DAY }), card("w:D", { ...seen, due: T + DAY })]);
    await p.putChapter({ n: 1, words: T });
    expect(await courseProgress(p, T, 1)).toEqual({ chapters: [{ n: 1, words: T }], cards: 4, due: 2 });
  });
});
