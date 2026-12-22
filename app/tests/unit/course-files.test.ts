// The course's own files: the outline of the 30 chapters, and the format of a chapter file.
import { expect, test } from "vitest";
import { readFileSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020";
import type { Catalog } from "../../src/lib/types";
import { hasData, readData } from "./helpers";

const SCHEMAS = new URL("../../../pipeline/schemas/", import.meta.url);
const read = (url: URL) => JSON.parse(readFileSync(url, "utf8"));
const outline = () => read(new URL("../../../content/course/outline.json", import.meta.url));

function validator(name: string) {
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  const validate = ajv.compile(read(new URL(`${name}.schema.json`, SCHEMAS)));
  return (body: unknown) => (validate(body) ? "" : ajv.errorsText(validate.errors));
}

test("the outline has the spec's 30 chapters in four parts", () => {
  const o = outline();
  expect(o.chapters.map((c: { n: number }) => c.n)).toEqual(Array.from({ length: 30 }, (_, i) => i + 1));
  expect(o.parts.map((p: { title: string }) => p.title))
    .toEqual(["Letters and sounds", "Nouns and prayer", "Verbs and the Gospel story", "Psalms and longer sentences"]);
  // chapters 1 to `open` are open to learners: those of the first release at least, and never more than there are
  expect(o.open).toBeGreaterThanOrEqual(12);
  expect(o.open).toBeLessThanOrEqual(o.chapters.length);
  expect(o.chapters.map((c: { part: number }) => c.part))
    .toEqual([1, 1, ...Array(10).fill(2), ...Array(10).fill(3), ...Array(8).fill(4)]);
  expect(o.chapters[0]).toMatchObject({
    title: "The alphabet: letters, names and sounds, both the old and the church pronunciation",
    readings: [{ chapter: "LUKE 18", from: 13, to: 13, ms: "marianus" }],
    church: "Root of the Jesus Prayer",
  });
  expect(o.chapters[2]).toMatchObject({
    n: 3, part: 2, title: "The vocative: calling on God",
    readings: [{ chapter: "MATT 6", from: 9, to: 10, ms: "zogr" }],
    church: "The Lord's Prayer, at every service",
  });
  expect(o.chapters[5].readings).toEqual([
    { chapter: "MATT 6", from: 9, to: 13, ms: "zogr" },
    { chapter: "LUKE 11", from: 2, to: 4, ms: "marianus" },
  ]);
  expect(o.chapters[7].readings).toEqual([{ chapter: "MATT 5", from: 3, to: 12, ms: "zogr", name: "the Beatitudes" }]);
  expect(o.chapters[21].readings.map((r: { chapter: string }) => r.chapter)).toEqual(["MARK 16", "JOHN 20"]);
  expect(o.chapters[22].readings).toEqual([{ chapter: "PS 50", from: 3, to: 11, ms: "psal-sin" }]);
  expect(o.chapters[26].readings).toEqual([{ chapter: "PS 140", ms: "psal-sin", name: "\"Lord, I have cried\"" }]);
  expect(o.chapters[29]).toMatchObject({ title: "Final reading and course check", note: "and a Gospel passage of your choice" });
});

test("the outline matches its schema", () => {
  expect(validator("course-outline")(outline())).toBe("");
  const { open: _, ...without } = outline();
  expect(validator("course-outline")(without)).toContain("must have required property 'open'");
});

test.skipIf(!hasData)("every reading names a chapter in the catalog, within its verses", () => {
  const catalog = readData<Catalog>("catalog.json")!;
  const verses = new Map(catalog.chapters.map((c) => [c.key, c.verses]));
  for (const c of outline().chapters) {
    for (const r of c.readings) {
      expect(verses.has(r.chapter), `chapter ${c.n}: ${r.chapter}`).toBe(true);
      if (r.to !== undefined) expect(r.to, `chapter ${c.n}: ${r.chapter}`).toBeLessThanOrEqual(verses.get(r.chapter)!);
      if (r.from !== undefined) expect(r.from).toBeLessThanOrEqual(r.to);
    }
  }
});

// A chapter file with one of each block and each kind of exercise, as Plan 4 will write them.
const passage = { c: "MATT 6", from: 9, ms: "zogr", mark: ["zogr:3523813"] };
const chapter = (): any => ({
  schema: 1,
  n: 3,
  lesson: {
    status: "ai-checked",
    checked: { by: "ai", refs: ["Lunt 2001, §4.2"], date: "2026-12-20", hash: "0123456789abcdef" },
    blocks: [
      { h: "Calling on God" },
      { p: "The *vocative* calls: Отьче." },
      { ul: ["one", "two"] },
      { table: { caption: "The vocative", head: ["", "Vocative"], rows: [["o-stems", "рабе"]] } },
      { example: passage, note: "Отьче calls on the Father." },
    ],
  },
  forms: [{ c: "MATT 6", t: "zogr:3523813" }],
  exercises: [
    { id: "e1", kind: "choose", status: "ai-checked", prompt: "Make the vocative of господь.",
      about: { l: "L18ab257755", grammar: { case: "vocative", number: "singular" } },
      options: [{ text: "господи", right: true, why: "u-stem" }, { text: "господе", why: "o-stem" }] },
    { id: "e2", kind: "type", status: "draft", prompt: "Type the vocative of отьць.",
      answers: ["отьче", "отче"], why: "-е after a soft stem", wrong: [{ text: "отьць", why: "nominative" }], other: "Look again." },
    { id: "e3", kind: "grammar", status: "checked", prompt: "What form is it?", show: passage,
      options: [{ text: "vocative singular", grammar: { case: "vocative", number: "singular" }, right: true, why: "calls" },
                { text: "nominative singular", grammar: { case: "nominative", number: "singular" }, why: "would be отьць" }] },
    { id: "e4", kind: "find", status: "ai-checked", prompt: "Find the vocative.", show: { c: "MATT 6", from: 9, to: 10, ms: "zogr" },
      answers: ["zogr:3523813"], grammar: { case: "vocative" }, why: "Отьче", wrong: [{ t: "zogr:3523814", why: "a pronoun" }], other: "Not that one." },
    { id: "e5", kind: "greek", status: "ai-checked", prompt: "Which Greek word?", show: passage,
      options: [{ text: "πάτερ", right: true, why: "vocative of πατήρ" }, { text: "πατρός", why: "genitive" }] },
    { id: "e6", kind: "translate", status: "ai-checked", prompt: "Translate.", show: { c: "MATT 6", from: 9, ms: "zogr" },
      model: "Our Father, who art in heaven", why: "иже еси: who art" },
  ],
  check: [
    { id: "c1", kind: "choose", status: "ai-checked", prompt: "Which calls?",
      options: [{ text: "Отьче", right: true, why: "vocative" }, { text: "Отьць", why: "nominative" }],
      review: { l: "L18ab257755" } },
    { id: "c2", kind: "grammar", status: "ai-checked", prompt: "What form?", show: passage,
      options: [{ text: "vocative singular", grammar: { case: "vocative" }, right: true, why: "calls" },
                { text: "dative singular", grammar: { case: "dative" }, why: "no" }],
      review: { c: "MATT 6", t: "zogr:3523813" } },
  ],
});

test("the chapter format takes every block and every kind of exercise", () => {
  expect(validator("course-chapter")(chapter())).toBe("");
});

test("every option explains itself, one option is right, and every check item says what to review", () => {
  const check = validator("course-chapter");
  const noWhy = chapter();
  delete noWhy.exercises[0].options[1].why;
  expect(check(noWhy)).not.toBe("");
  const twoRight = chapter();
  twoRight.exercises[0].options[1].right = true;
  expect(check(twoRight)).not.toBe("");
  const noneRight = chapter();
  delete noneRight.exercises[0].options[0].right;
  expect(check(noneRight)).not.toBe("");
  const noReview = chapter();
  delete noReview.check[0].review;
  expect(check(noReview)).not.toBe("");
  const typedWithoutOther = chapter();
  delete typedWithoutOther.exercises[1].other;
  expect(check(typedWithoutOther)).not.toBe("");
  const unknownStatus = chapter();
  unknownStatus.exercises[0].status = "approved";
  expect(check(unknownStatus)).not.toBe("");
});

test("a guide note's answers need their explanation, and its grammar needs answers", () => {
  const check = validator("course-chapter");
  const note = () => ({ c: "MATT 6", from: 9, to: 10, ms: "zogr", text: "Which words call?", status: "draft" });
  const withGuide = (g: object) => ({ ...chapter(), guide: [g] });
  expect(check(withGuide(note()))).toBe("");
  const full = { ...note(), answers: ["zogr:3523813"], grammar: { case: "vocative" }, why: "It calls." };
  expect(check(withGuide(full))).toBe("");
  const { why: _why, ...noWhy } = full;
  expect(check(withGuide(noWhy))).not.toBe("");
  expect(check(withGuide({ ...note(), grammar: { case: "vocative" } }))).not.toBe("");
  expect(check(withGuide({ ...note(), status: "approved" }))).not.toBe("");
  expect(check(withGuide({ ...note(), extra: 1 }))).not.toBe("");
});
