import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { chapterFile, groupsInRange, inline, linkTargets, nextChapter, openThrough, parseLink, readingLabel, STEPS, stepsDone } from "../../src/lib/course";
import { chapterUrl, pageUrl } from "../../src/lib/refs";
import type { Catalog, CourseOutline, OldChapter } from "../../src/lib/types";
import { hasData, readData } from "./helpers";

const OUTLINE: CourseOutline = JSON.parse(readFileSync(new URL("../../../content/course/outline.json", import.meta.url), "utf8"));
/** The real outline with chapters 1 to `open` open. */
const outline = (open: number): CourseOutline => ({ ...OUTLINE, open });

/** The catalog's chapters as the labels need them: psalms carry the number most English Bibles give them. */
const CATALOG = {
  chapters: [{ key: "MATT 6" }, { key: "LUKE 18" }, { key: "PS 50", hebrew: "51" }, { key: "PS 140", hebrew: "141" }],
} as unknown as Catalog;

test("reading labels", () => {
  expect(readingLabel({ chapter: "MATT 6", from: 9, to: 10, ms: "zogr" }, CATALOG)).toBe("Matthew 6:9–10");
  expect(readingLabel({ chapter: "LUKE 18", from: 13, to: 13, ms: "marianus" }, CATALOG)).toBe("Luke 18:13");
  expect(readingLabel({ chapter: "PS 50", from: 3, to: 11, ms: "psal-sin" }, CATALOG)).toBe("Psalm 50 (51):3–11");
  expect(readingLabel({ chapter: "PS 140", ms: "psal-sin" }, CATALOG)).toBe("Psalm 140 (141)");
});

test("chapter addresses name the step shown", () => {
  expect(chapterUrl(3)).toBe("/chapter/?n=3");
  expect(chapterUrl(3, "lesson")).toBe("/chapter/?n=3&s=lesson");
});

test("inline markup: emphasis, links, and Slavonic and Greek tagged", () => {
  expect(inline("*Vocative*: Отьче [Matthew 6:9](read:MATT.6.9@zogr) πάτερ")).toEqual([
    { text: "Vocative", em: true },
    { text: ": " },
    { text: "Отьче", lang: "cu" },
    { text: " " },
    { text: "Matthew 6:9", href: "/read/?c=MATT.6&v=9&ms=zogr" },
    { text: " " },
    { text: "πάτερ", lang: "grc" },
  ]);
  // strong; word and chapter links; Slavonic words with the spaces between them, an ending, and a word with its marks
  expect(inline("**Отьче нашь**, from [отьць](word:L18ab257755); see [chapter 3](chapter:3). -е, ѻ҆́ч҃е")).toEqual([
    { text: "Отьче нашь", lang: "cu", strong: true },
    { text: ", from " },
    { text: "отьць", lang: "cu", href: "/word/?l=L18ab257755" },
    { text: "; see " },
    { text: "chapter 3", href: "/chapter/?n=3" },
    { text: ". -" },
    { text: "е", lang: "cu" },
    { text: ", " },
    { text: "ѻ҆́ч҃е", lang: "cu" },
  ]);
  // a whole chapter's reading, in its usual manuscript; a link of an unknown kind is left as its text
  expect(inline("[Psalm 140](read:PS.140)")).toEqual([{ text: "Psalm 140", href: "/read/?c=PS.140" }]);
  expect(inline("[a page](https://example.com)")).toEqual([{ text: "a page" }]);
  expect(inline("plain")).toEqual([{ text: "plain" }]);
});

test("steps done and the next chapter", () => {
  expect(STEPS).toEqual(["lesson", "words", "reading", "exercises", "check"]);
  expect([...stepsDone({ n: 1, lesson: 1, words: 2 })]).toEqual(["lesson", "words"]);
  expect(stepsDone(undefined).size).toBe(0);
  const all = { n: 1, lesson: 1, words: 1, reading: 1, exercises: { at: 1, right: 5, of: 6 }, check: { at: 1, right: 4, of: 10 } };
  expect(stepsDone(all).size).toBe(5);
  expect(nextChapter(OUTLINE, [])).toBe(1);
  expect(nextChapter(OUTLINE, [{ n: 1, lesson: 1 }])).toBe(1);
  expect(nextChapter(OUTLINE, [all])).toBe(2);
  expect(nextChapter(OUTLINE, [{ ...all, n: 2 }])).toBe(1);
});

test("a learner who finished chapter 12 is offered chapter 13 once it opens", () => {
  const all = { lesson: 1, words: 1, reading: 1, exercises: { at: 1, right: 5, of: 6 }, check: { at: 1, right: 4, of: 10 } };
  const done = Array.from({ length: 12 }, (_, i) => ({ n: i + 1, ...all }));
  expect(nextChapter(outline(12), done)).toBeUndefined();
  expect(nextChapter(outline(13), done)).toBe(13);
});

test("the review build opens every chapter", () => {
  expect(openThrough(outline(12), false)).toBe(12);
  expect(openThrough(outline(12), true)).toBe(30);
});

test("a chapter tested out has all its steps done, and the course goes on after it", () => {
  expect(stepsDone({ n: 1, out: 5 }).size).toBe(5);
  expect(stepsDone({ n: 1, lesson: 1, out: 5 }).size).toBe(5);
  expect(nextChapter(OUTLINE, [{ n: 1, out: 5 }, { n: 2, out: 5 }])).toBe(3);
});

test.skipIf(!hasData)("a range's groups", () => {
  const ch = readData<OldChapter>("treebank/old/MATT/6.json")!;
  expect(groupsInRange(ch, "zogr", 9, 10).map((g) => g.refs)).toEqual([["MATT 6.9"], ["MATT 6.10"]]);
  expect(groupsInRange(ch, "zogr", 9).map((g) => g.refs)).toEqual([["MATT 6.9"]]);
  expect(groupsInRange(ch, "zogr")).toHaveLength(ch.manuscripts.zogr.length);
  expect(groupsInRange(ch, "psal-sin", 9, 10)).toEqual([]);
});

test("a chapter's file is content/course/NN.json", () => {
  expect(chapterFile(3)).toBe("content/course/03.json");
  expect(chapterFile(12)).toBe("content/course/12.json");
});

test("a story link goes to its section", () => {
  expect(parseLink("story:sounds")).toEqual({ kind: "story", id: "sounds" });
  expect(parseLink("story:old-believers")).toEqual({ kind: "story", id: "old-believers" });
  for (const bad of ["story:", "story:Sounds", "story:-x", "story:a_b", "story:a b"]) expect(parseLink(bad), bad).toBeUndefined();
  expect(linkTargets("See [the sounds](story:sounds).")).toEqual(["story:sounds"]);
  const pieces = inline("See [the sounds that changed](story:sounds), and [odd](story:Odd).");
  expect(pieces.find((p) => p.text === "the sounds that changed")?.href).toBe(pageUrl("story/#sounds"));
  expect(pieces.find((p) => p.text === "odd")?.href).toBeUndefined();
});
