// The differences of a verse: which of them a reader sees, in what order they are numbered, what a common note lends an
// item, which of them a today's word belongs to, and how a difference is named when it is reported.
import { expect, test } from "vitest";
import { differencesOf, differencesFile, pairOf, reportIds, TYPE_LABEL, verseDifferences, COMMON_FILE } from "../../src/lib/differences";
import type { DifferencesChapter, DifferencesCommon } from "../../src/lib/types";

const ai = { by: "ai" as const, refs: ["a published grammar"], date: "2026-12-17", hash: "0123456789abcdef" };
const KEY = "MATT 6.9";

const file: DifferencesChapter = {
  schema: 1,
  chapter: "MATT 6",
  verses: {
    [KEY]: [
      { n: ["MATT.6.9:1"], o: ["zogr:1"], t: "words", text: "One word replaced another.", more: "Longer.", story: "recensions", status: "ai-checked", checked: ai },
      { n: ["MATT.6.9:5", "MATT.6.9:6"], o: ["zogr:5", "zogr:6"], is: "sounds", status: "ai-checked", checked: ai },
      { n: ["MATT.6.9:2"], o: ["zogr:2"], t: "marks", text: "A mark was added.", story: "marks", status: "draft" },
      { n: ["MATT.6.9:7"], o: ["zogr:7"], is: "accents", status: "ai-checked", checked: ai },
      { n: ["MATT.6.9:8"], o: ["zogr:8"], is: "sounds", status: "draft" },
    ],
  },
};
const common: DifferencesCommon = {
  schema: 1,
  notes: {
    sounds: { t: "sound", text: "The weak vowels changed.", story: "sounds", status: "ai-checked", checked: ai },
    accents: { t: "marks", text: "Accents came later.", story: "marks", status: "draft" },
  },
};

test("shown differences are numbered in order, a common note lending its text", () => {
  const shown = verseDifferences(file, common, KEY, false);
  // the draft item, the item of a draft common note and the draft item of a checked common note are all hidden
  expect(shown.map((d) => d.n)).toEqual([1, 2]);
  expect(shown.map((d) => d.t)).toEqual(["words", "sound"]);
  expect(shown[0]).toMatchObject({ text: "One word replaced another.", more: "Longer.", story: "recensions", o: ["zogr:1"], today: ["MATT.6.9:1"], at: 1 });
  expect(shown[0].note).toBeUndefined();
  // the second lends its text, type and story from the common note, and says which one
  expect(shown[1]).toMatchObject({ text: "The weak vowels changed.", story: "sounds", today: ["MATT.6.9:5", "MATT.6.9:6"], at: 2, is: "sounds" });
  expect(shown[1].note).toBe(common.notes.sounds);
  expect(shown[1].item).toBe(file.verses[KEY][1]);
  // the review build shows them all, numbered in the same order, each keeping its place in the file
  const all = verseDifferences(file, common, KEY, true);
  expect(all.map((d) => [d.n, d.at])).toEqual([[1, 1], [2, 2], [3, 3], [4, 4], [5, 5]]);
  expect(all[1].text).toBe("The weak vowels changed.");
  expect(all[3].t).toBe("marks");
});

test("an item with a common note that is missing shows nothing, and so does a verse with no file", () => {
  const without = { ...common, notes: { sounds: common.notes.sounds } };
  expect(verseDifferences(file, without, KEY, true).map((d) => d.at)).toEqual([1, 2, 3, 5]);
  expect(verseDifferences(file, undefined, KEY, true).map((d) => d.at)).toEqual([1, 3]);
  expect(verseDifferences(undefined, common, KEY, true)).toEqual([]);
  expect(verseDifferences(file, common, "MATT 6.10", true)).toEqual([]);
});

test("draft differences are hidden in the public build", () => {
  const drafts = { ...file, verses: { [KEY]: file.verses[KEY].map(({ checked: _checked, ...i }) => ({ ...i, status: "draft" as const })) } };
  expect(verseDifferences(drafts, common, KEY, false)).toEqual([]);
  expect(verseDifferences(drafts, common, KEY, true)).toHaveLength(5);
  // a checked item of a draft common note is hidden in the public build, and shown in the review build
  expect(verseDifferences(file, common, KEY, false).some((d) => d.is === "accents")).toBe(false);
  expect(verseDifferences(file, common, KEY, true).some((d) => d.is === "accents")).toBe(true);
});

test("a today's word belongs to the differences that list it", () => {
  const shown = verseDifferences(file, common, KEY, false);
  expect(differencesOf("MATT.6.9:1", shown).map((d) => d.n)).toEqual([1]);
  expect(differencesOf("MATT.6.9:6", shown).map((d) => d.n)).toEqual([2]);
  expect(differencesOf("MATT.6.9:9", shown)).toEqual([]);
  // a word in two differences has both
  const twice = [...shown, { ...shown[0], n: 3 }];
  expect(differencesOf("MATT.6.9:1", twice).map((d) => d.n)).toEqual([1, 3]);
});

test("a difference with one pair says which, and one with several says none", () => {
  const shown = verseDifferences(file, common, KEY, false);
  const pairs = [
    { o: ["zogr:1"], n: ["MATT.6.9:1"], t: "words" as const },
    { o: ["zogr:5"], n: ["MATT.6.9:5"], t: "sound" as const },
    { o: ["zogr:6"], n: ["MATT.6.9:6"], t: "sound" as const },
    { o: ["zogr:9"], n: ["MATT.6.9:9"], t: "same" as const },
  ];
  expect(pairOf(shown[0], pairs)).toBe(pairs[0]);
  expect(pairOf(shown[1], pairs)).toBeUndefined();
});

test("a difference of a pair with one side empty has that pair", () => {
  const item = (o: string[], n: string[]) => verseDifferences({ schema: 1, chapter: "MATT 6", verses: { [KEY]: [{ n, o, t: "text", text: "x", story: "marks", status: "draft" }] } }, undefined, KEY, true)[0];
  const pairs = [{ o: ["zogr:9"], n: [], t: "text" }, { o: [], n: ["MATT.6.9:9"], t: "text" }];
  expect(pairOf(item(["zogr:9"], []), pairs)).toBe(pairs[0]);
  expect(pairOf(item([], ["MATT.6.9:9"]), pairs)).toBe(pairs[1]);
  expect(pairOf(item(["zogr:9"], ["MATT.6.9:9"]), pairs)).toBeUndefined();
});

test("a difference is reported by its file and its key, and a common note's by its own file and id too", () => {
  const shown = verseDifferences(file, common, KEY, false);
  expect(differencesFile("MATT 6")).toBe("content/differences/MATT/6.json");
  expect(reportIds("MATT 6", KEY, shown[0])).toEqual(["content/differences/MATT/6.json", "MATT 6.9 #1"]);
  expect(reportIds("MATT 6", KEY, shown[1])).toEqual(["content/differences/MATT/6.json", "MATT 6.9 #2", COMMON_FILE, "common:sounds"]);
  expect(TYPE_LABEL).toEqual({ sound: "Sound and spelling", marks: "Marks", forms: "Forms", words: "Words", text: "Text" });
});
