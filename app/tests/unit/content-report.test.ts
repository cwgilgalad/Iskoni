import { expect, test } from "vitest";
import { courseNeed, formatReport, gateProblems, shareChecked, tally, type ContentFiles, type Need } from "../../src/lib/content-report";
import type { Catalog, CourseChapter, CourseOutline, CourseWords, DifferencesChapter, DifferencesCommon, LinksChapter, Lexicon, Meanings, Story } from "../../src/lib/types";

const done = (status: "draft" | "ai-checked" | "checked") => ({ status });

/** Two chapters: 1 reads Luke 18:13 and teaches one word; 2 reads Matthew 6:9–10, teaches two words, and has two units. */
const need: Need = {
  chapters: [
    { n: 1, readings: [{ label: "Luke 18:13", chapter: "LUKE 18", from: 13, to: 13, ms: "marianus" }], words: [{ l: "L1", name: "господи" }], units: [{ chapter: "LUKE 18", key: "LUKE 18.13" }] },
    {
      n: 2,
      readings: [{ label: "Matthew 6:9–10", chapter: "MATT 6", from: 9, to: 10, ms: "zogr" }],
      words: [{ l: "L2", name: "отьць" }, { l: "L3", name: "нбсъ" }],
      units: [{ chapter: "MATT 6", key: "MATT 6.9" }, { chapter: "MATT 6", key: "MATT 6.10" }],
    },
  ],
  story: ["mission", "sounds"],
};

const chapter = (n: number, over: Partial<CourseChapter> = {}, c = "MATT 6", from = 9, to = 10, ms = "zogr"): CourseChapter =>
  ({
    schema: 1,
    n,
    lesson: { ...done("ai-checked"), blocks: [{ p: "x" }] },
    guide: [{ c, from, to, ms, text: "x", ...done("ai-checked") }],
    exercises: [{ id: "e1", ...done("ai-checked") }, { id: "e2", ...done("draft") }],
    check: [{ id: "k1", ...done("checked") }],
    ...over,
  }) as unknown as CourseChapter;

const unit = (key: string, pairTypes: string[], status?: "draft" | "ai-checked" | "checked") =>
  ({ refs: [key], old: "zogr", pairs: pairTypes.map((t, i) => ({ by: "rule", n: [`${key}:${i}`], o: [`o${i}`], t })), ...(status ? { status } : {}) }) as unknown as LinksChapter["units"][number];

const links = (c: string, ...units: LinksChapter["units"]): LinksChapter => ({ chapter: c, schema: 1, units }) as unknown as LinksChapter;

const meanings = (words: Record<string, "draft" | "ai-checked" | "checked">): Meanings =>
  ({ schema: 1, words: Object.fromEntries(Object.entries(words).map(([l, status]) => [l, { short: "x", status }])) }) as Meanings;

const story = (sections: Record<string, "draft" | "ai-checked" | "checked">): Story =>
  ({ schema: 1, title: "t", sections: Object.entries(sections).map(([id, status]) => ({ id, h: "h", blocks: [{ p: "x" }], status })) }) as unknown as Story;

const nothing: ContentFiles = { chapters: {}, meanings: undefined, story: undefined, common: undefined, differences: {}, links: {} };

/** Everything passed. */
const finished: ContentFiles = {
  chapters: {
    1: chapter(1, { guide: [{ c: "LUKE 18", from: 13, to: 13, ms: "marianus", text: "x", ...done("checked") }] as CourseChapter["guide"], exercises: [{ id: "e1", ...done("checked") }] as CourseChapter["exercises"] }),
    2: chapter(2, { exercises: [{ id: "e1", ...done("ai-checked") }] as CourseChapter["exercises"] }),
  },
  meanings: meanings({ L1: "checked", L2: "ai-checked", L3: "ai-checked" }),
  story: story({ mission: "checked", sounds: "ai-checked" }),
  common: { schema: 1, notes: { accents: { t: "marks", text: "x", story: "marks", ...done("ai-checked") } } } as unknown as DifferencesCommon,
  differences: {
    "LUKE 18": { schema: 1, chapter: "LUKE 18", verses: { "LUKE 18.13": [{ n: ["a"], o: ["b"], t: "forms", text: "x", story: "sounds", ...done("ai-checked") }] } } as unknown as DifferencesChapter,
    "MATT 6": { schema: 1, chapter: "MATT 6", verses: { "MATT 6.9": [{ n: ["a"], o: ["b"], is: "accents", ...done("ai-checked") }] } } as unknown as DifferencesChapter,
  },
  links: {
    "LUKE 18": links("LUKE 18", unit("LUKE 18.13", ["forms"], "checked")),
    "MATT 6": links("MATT 6", unit("MATT 6.9", ["marks"], "ai-checked"), unit("MATT 6.10", ["same"], "ai-checked")),
  },
};

const zero = { draft: 0, "ai-checked": 0, checked: 0, missing: 0 };

test("what the course needs covers the open chapters, or as many as are asked for", () => {
  const readings = [{ chapter: "LUKE 18", from: 13, to: 13, ms: "marianus" }];
  const outline = { schema: 1, open: 1, parts: [], chapters: [1, 2, 3].map((n) => ({ n, part: 1, title: "t", readings })) } as unknown as CourseOutline;
  const course = { schema: 1, chapters: { "1": [{ l: "L1" }], "2": [{ l: "L2" }], "3": [] } } as unknown as CourseWords;
  const of = (through?: number) =>
    courseNeed(outline, course, { chapters: [] } as unknown as Catalog, { entries: {} } as unknown as Lexicon, () => links("LUKE 18", unit("LUKE 18.13", ["same"])), through).chapters;
  expect(of().map((c) => c.n)).toEqual([1]);
  expect(of(2).map((c) => [c.n, c.words.map((w) => w.l), c.units.length])).toEqual([[1, ["L1"], 1], [2, ["L2"], 0]]);
});

test("the report counts each kind of item by status, and the missing ones", () => {
  expect(tally(nothing, need)).toEqual({
    lessons: { ...zero, missing: 2 },
    "guide notes": { ...zero, missing: 2 },
    exercises: { ...zero, missing: 2 },
    "check items": { ...zero, missing: 2 },
    meanings: { ...zero, missing: 3 },
    "story sections": { ...zero, missing: 2 },
    "today's verses": { ...zero, missing: 3 },
    differences: { ...zero, missing: 3 },
  });
  const t = tally(
    {
      ...finished,
      chapters: { 1: finished.chapters[1], 2: chapter(2, { guide: [{ c: "MATT 6", from: 9, to: 10, ms: "zogr", text: "x", ...done("draft") }] as CourseChapter["guide"] }) },
      meanings: meanings({ L1: "checked", L2: "draft" }),
      story: story({ mission: "draft" }),
      links: { ...finished.links, "MATT 6": links("MATT 6", unit("MATT 6.9", ["marks"], "draft"), unit("MATT 6.10", ["marks"])) },
    },
    need,
  );
  expect(t.lessons).toEqual({ ...zero, "ai-checked": 2 });
  expect(t["guide notes"]).toEqual({ ...zero, checked: 1, draft: 1 });
  expect(t.exercises).toEqual({ ...zero, checked: 1, "ai-checked": 1, draft: 1 });
  expect(t["check items"]).toEqual({ ...zero, checked: 2 });
  expect(t.meanings).toEqual({ ...zero, checked: 1, draft: 1, missing: 1 });
  expect(t["story sections"]).toEqual({ ...zero, draft: 1, missing: 1 });
  // a unit with no hand work is missing, and one with hand work still a draft is a draft
  expect(t["today's verses"]).toEqual({ ...zero, checked: 1, draft: 1, missing: 1 });
  // MATT 6.10 now has a pair that differs and no entry: one missing difference
  expect(t.differences).toEqual({ ...zero, "ai-checked": 2, missing: 1 });
});

test("the share checked counts drafts and missing items as not passed", () => {
  const t = tally(nothing, need);
  expect(shareChecked(t)).toBe(0);
  const some = { ...t, lessons: { ...zero, checked: 1, "ai-checked": 1, draft: 1, missing: 1 } };
  expect(shareChecked({ ...some, "guide notes": zero, exercises: zero, "check items": zero, meanings: zero, "story sections": zero, "today's verses": zero, differences: zero })).toBe(50);
  expect(shareChecked(tally(finished, need))).toBe(100);
});

test("the report names its chapters, then has one line per kind, then the share", () => {
  const t = tally(finished, need);
  expect(formatReport(t, 2).split("\n")).toEqual([
    "Chapters 1 to 2 and the story:",
    "lessons  ai-checked 2  checked 0  draft 0  missing 0",
    "guide notes  ai-checked 1  checked 1  draft 0  missing 0",
    "exercises  ai-checked 1  checked 1  draft 0  missing 0",
    "check items  ai-checked 0  checked 2  draft 0  missing 0",
    "meanings  ai-checked 2  checked 1  draft 0  missing 0",
    "story sections  ai-checked 1  checked 1  draft 0  missing 0",
    "today's verses  ai-checked 2  checked 1  draft 0  missing 0",
    "differences  ai-checked 2  checked 0  draft 0  missing 0",
    "Notes checked: 100.0%",
  ]);
  expect(formatReport(tally(nothing, need), 2).split("\n").pop()).toBe("Notes checked: 0.0%");
});

test("the gate lists each gap in the chapters it is given", () => {
  const files: ContentFiles = {
    ...nothing,
    chapters: { 2: chapter(2, { guide: [], exercises: [{ id: "e2", ...done("draft") }] as CourseChapter["exercises"] }) },
    meanings: meanings({ L2: "draft" }),
    story: story({ mission: "draft" }),
    common: { schema: 1, notes: { accents: { t: "marks", text: "x", story: "marks", ...done("draft") } } } as unknown as DifferencesCommon,
    differences: {
      "MATT 6": { schema: 1, chapter: "MATT 6", verses: { "MATT 6.9": [{ n: ["a"], o: ["b"], is: "accents", ...done("ai-checked") }, { n: ["c"], o: ["d"], t: "forms", text: "x", story: "sounds", ...done("draft") }] } } as unknown as DifferencesChapter,
    },
    links: { "MATT 6": links("MATT 6", unit("MATT 6.9", ["marks", "forms"], "draft"), unit("MATT 6.10", ["sound"])) },
  };
  expect(gateProblems(files, need, { from: 1, to: 2 })).toEqual([
    "chapter 1 has no file",
    "the meaning of господи (L1) is missing",
    "LUKE 18.13: today's words aren't checked",
    "LUKE 18.13 has no differences",
    "chapter 2: the guide note for Matthew 6:9–10 is missing",
    "chapter 2, e2 is a draft",
    "the meaning of отьць (L2) is a draft",
    "the meaning of нбсъ (L3) is missing",
    "MATT 6.9: today's words aren't checked",
    "the common note accents, used in MATT 6.9, is a draft",
    "a difference in MATT 6.9 is a draft",
    "MATT 6.10: today's words aren't checked",
    "MATT 6.10 has no differences",
    "the story section mission is a draft",
    "the story section sounds is missing",
  ]);
  // a range names only its chapters, and the story always counts
  expect(gateProblems(files, need, { from: 2, to: 2 }).filter((p) => p.includes("LUKE") || p.startsWith("chapter 1"))).toEqual([]);
});

test("a difference that names a draft note among several is a draft, and each draft note is named", () => {
  const note = (status: "draft" | "ai-checked") => ({ t: "marks", text: "x", story: "marks", ...done(status) });
  const files: ContentFiles = {
    ...finished,
    common: { schema: 1, notes: { accents: note("ai-checked"), jers: note("draft"), titlo: note("draft") } } as unknown as DifferencesCommon,
    differences: {
      ...finished.differences,
      "MATT 6": { schema: 1, chapter: "MATT 6", verses: { ...finished.differences["MATT 6"]?.verses, "MATT 6.9": [{ n: ["a"], o: ["b"], is: ["accents", "jers", "titlo"], ...done("ai-checked") }] } } as unknown as DifferencesChapter,
    },
  };
  expect(gateProblems(files, need, { from: 1, to: 2 })).toEqual(["the common note jers, used in MATT 6.9, is a draft", "the common note titlo, used in MATT 6.9, is a draft"]);
  expect(tally(files, need).differences.draft).toBe(1);
});

test("a guide note for one verse may leave out where it ends", () => {
  const guide = [{ c: "LUKE 18", from: 13, ms: "marianus", text: "x", ...done("checked") }] as CourseChapter["guide"];
  const files = { ...finished, chapters: { ...finished.chapters, 1: { ...finished.chapters[1]!, guide } } };
  expect(gateProblems(files, need, { from: 1, to: 2 })).toEqual([]);
});

test("a lesson that is a draft, and a draft guide note, are named", () => {
  const files: ContentFiles = {
    ...finished,
    chapters: { ...finished.chapters, 2: chapter(2, { lesson: { ...done("draft"), blocks: [{ p: "x" }] } as CourseChapter["lesson"], exercises: [{ id: "e1", ...done("checked") }] as CourseChapter["exercises"], guide: [{ c: "MATT 6", from: 9, to: 10, ms: "zogr", text: "x", ...done("draft") }] as CourseChapter["guide"] }) },
  };
  expect(gateProblems(files, need, { from: 1, to: 2 })).toEqual(["chapter 2, the lesson is a draft", "chapter 2, the guide note for Matthew 6:9–10 is a draft"]);
});

test("the gate passes when every item those chapters need has passed", () => {
  expect(gateProblems(finished, need, { from: 1, to: 2 })).toEqual([]);
  expect(gateProblems(finished, need, { from: 1, to: 1 })).toEqual([]);
});

test("the gate with no chapters lists only the story's gaps", () => {
  expect(gateProblems(finished, need, null)).toEqual([]);
  expect(gateProblems({ ...nothing, story: story({ mission: "ai-checked", sounds: "draft" }) }, need, null)).toEqual(["the story section sounds is a draft"]);
  expect(gateProblems(nothing, need, null)).toEqual(["the story section mission is missing", "the story section sounds is missing"]);
});

test("a chapter file with no exercises, or no check items, has a gap for each", () => {
  const files: ContentFiles = { ...finished, chapters: { ...finished.chapters, 2: chapter(2, { exercises: [], check: [] }) } };
  expect(gateProblems(files, need, { from: 1, to: 2 })).toEqual(["chapter 2 has no exercises", "chapter 2 has no check items"]);
  const t = tally(files, need);
  expect(t.exercises).toEqual({ ...zero, checked: 1, missing: 1 });
  expect(t["check items"]).toEqual({ ...zero, checked: 1, missing: 1 });
  expect(gateProblems(files, need, { from: 1, to: 1 })).toEqual([]);
});
