// Every course file we write, checked as the build checks it: against its schema always, and against the data where
// there is data. Also the words each chapter teaches (data/treebank/course.json), and the chapter files the
// end-to-end tests serve, which must pass the same checks.
import { expect, test } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020";
import { checkChapter, checkCommon, checkDifferences, checkDifferencesIndex, checkMeanings, checkStory, type CheckData } from "../../src/lib/course-check";
import type { CourseWords, DifferencesChapter, DifferencesCommon, DifferencesIndex, LinksChapter, Meanings, Story } from "../../src/lib/types";
import { checkData } from "./check-data";
import { hasData, readData } from "./helpers";

const SCHEMAS = new URL("../../../pipeline/schemas/", import.meta.url);
const COURSE = new URL("../../../content/course/", import.meta.url);
const CONTENT = new URL("../../../content/", import.meta.url);
const FIXTURES = new URL("../e2e/fixtures/course/", import.meta.url);
const MEANINGS_FIXTURE = new URL("../e2e/fixtures/meanings.json", import.meta.url);
const STORY_FIXTURE = new URL("../e2e/fixtures/story.json", import.meta.url);
const DIFFERENCES = new URL("differences/", CONTENT);
const DIFFERENCES_FIXTURES = new URL("../e2e/fixtures/differences/", import.meta.url);
const LINKS_FIXTURE = new URL("../e2e/fixtures/links/MATT/6.json", import.meta.url);
const read = (url: URL) => JSON.parse(readFileSync(url, "utf8"));
const jsonFiles = (dir: URL) => readdirSync(dir).filter((f) => f.endsWith(".json")).sort();

function validator(name: string) {
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  const validate = ajv.compile(read(new URL(`${name}.schema.json`, SCHEMAS)));
  return (body: unknown) => (validate(body) ? "" : ajv.errorsText(validate.errors));
}

/** Checks chapter files: each is named NN.json for its chapter, matches the schema, and, with data, the data. */
function checkFiles(dir: URL, names: string[]) {
  const schema = validator("course-chapter");
  const d = hasData ? checkData() : undefined;
  for (const name of names) {
    const body = read(new URL(name, dir));
    expect(name, "a chapter file is named for its chapter, NN.json").toMatch(/^\d\d\.json$/);
    expect(schema(body), name).toBe("");
    expect(body.n, name).toBe(Number(name.slice(0, 2)));
    if (d) expect(checkChapter(body, d), name).toEqual([]);
  }
}

test("every course file matches its schema and the data", () => {
  const names = jsonFiles(COURSE);
  expect(names).toContain("outline.json");
  expect(validator("course-outline")(read(new URL("outline.json", COURSE)))).toBe("");
  checkFiles(COURSE, names.filter((n) => n !== "outline.json"));
});

test.skipIf(!hasData)("the course's words cover chapters 1 to 30", () => {
  const words = readData<CourseWords>("treebank/course.json")!;
  expect(validator("course")(words)).toBe("");
  expect(Object.keys(words.chapters).map(Number).sort((a, b) => a - b)).toEqual(Array.from({ length: 30 }, (_, i) => i + 1));
});

test.skipIf(!hasData)("chapter 1 names every letter of today's alphabet that the readings use", () => {
  // Letters without their marks: й is a letter of its own, and ѽ is ѡ with a mark drawn on it.
  const letters = (s: string) => new Set(s.toLowerCase().normalize("NFD").replace(/и\u0306/g, "й").replace(/ѽ/g, "ѡ").replace(/\p{M}/gu, "").match(/\p{L}/gu));
  const lesson = JSON.stringify(read(new URL("01.json", COURSE)).lesson.blocks);
  const taught = letters(lesson);
  const missing = new Map<string, string>();
  for (const chapter of read(new URL("outline.json", COURSE)).chapters) {
    for (const { chapter: ref, from, to } of chapter.readings) {
      const [book, n] = ref.split(" ");
      const today = readData<{ units: { refs: string[]; w: { f: string }[] }[] }>(`ponomar/elis/${book}/${n}.json`);
      for (const unit of today?.units ?? []) {
        if (!unit.refs.some((r) => { const v = Number(r.split(".")[1]); return v >= from && v <= to; })) continue;
        for (const w of unit.w) for (const c of letters(w.f)) if (!taught.has(c) && !missing.has(c)) missing.set(c, `${c} in ${w.f}, ${unit.refs[0]}`);
      }
    }
  }
  expect([...missing.values()]).toEqual([]);
});

test("the end-to-end fixtures pass the same checks", () => {
  const names = jsonFiles(FIXTURES);
  expect(names.length).toBeGreaterThan(0);
  checkFiles(FIXTURES, names);
});

/** Checks a file of meanings against its schema and, with data, the data. */
function checkMeaningsFile(url: URL) {
  const body = read(url);
  expect(validator("meanings")(body), url.pathname).toBe("");
  if (hasData) expect(checkMeanings(body as Meanings, checkData()), url.pathname).toEqual([]);
  return body as Meanings;
}

test("our meanings match their schema and the data", () => {
  checkMeaningsFile(new URL("meanings.json", CONTENT));
});

test("the end-to-end meanings fixture passes the same checks, with a real record", () => {
  const body = checkMeaningsFile(MEANINGS_FIXTURE);
  // a record written by scripts/mark-checked.mjs, so the fixture also shows an item that was checked
  expect(body.words.L18ab257755).toMatchObject({ short: "father", status: "ai-checked", checked: { by: "ai" } });
});

/** Checks the story against its schema and, with data, the data. */
function checkStoryFile(url: URL) {
  const body = read(url);
  expect(validator("story")(body), url.pathname).toBe("");
  if (hasData) expect(checkStory(body as Story, checkData()), url.pathname).toEqual([]);
  return body as Story;
}

test("the story of the language matches its schema and the data", () => {
  const story = checkStoryFile(new URL("story.json", CONTENT));
  expect(story.sections).toHaveLength(10);
});

test("the end-to-end story fixture passes the same checks, with real records", () => {
  const body = checkStoryFile(STORY_FIXTURE);
  // records written by scripts/mark-checked.mjs, so the fixture also shows sections that were checked
  expect(body.sections.some((s) => s.status === "ai-checked" && s.checked?.by === "ai")).toBe(true);
  expect(body.sections.some((s) => s.status === "draft")).toBe(true);
});

/**
 * Checks a folder of differences (index.json, common.json and <BOOK>/<n>.json) against the schemas and, with data, the
 * data: each chapter's file, the common notes, and the index that lists the chapters. Returns the chapters it holds.
 */
function checkDifferencesDir(dir: URL, d?: CheckData): string[] {
  const index = read(new URL("index.json", dir)) as DifferencesIndex;
  const common = read(new URL("common.json", dir)) as DifferencesCommon;
  expect(validator("differences-index")(index), "index.json").toBe("");
  expect(validator("differences-common")(common), "common.json").toBe("");
  const schema = validator("differences");
  const files: DifferencesChapter[] = [];
  for (const book of readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory())) {
    for (const name of jsonFiles(new URL(`${book.name}/`, dir))) {
      const body = read(new URL(`${book.name}/${name}`, dir)) as DifferencesChapter;
      expect(name, "a differences file is named for its chapter, <n>.json").toMatch(/^[1-9][0-9]*\.json$/);
      expect(schema(body), `${book.name}/${name}`).toBe("");
      expect(body.chapter, `${book.name}/${name}`).toBe(`${book.name} ${name.slice(0, -5)}`);
      if (d) expect(checkDifferences(body, common, d), `${book.name}/${name}`).toEqual([]);
      files.push(body);
    }
  }
  if (d) expect(checkCommon(common, d, files), "common.json").toEqual([]);
  expect(checkDifferencesIndex(index, files.map((f) => f.chapter))).toEqual([]);
  return files.map((f) => f.chapter);
}

test("a difference names one shared note, or two or three different ones", () => {
  const schema = validator("differences");
  const file = (is: unknown) => ({ schema: 1, chapter: "JOHN 1", verses: { "JOHN 1.1": [{ n: ["JOHN.1.1:1"], o: [oldId], is, status: "draft" }] } });
  const oldId = Object.values<{ o?: string[] }[]>(read(new URL("JOHN/1.json", DIFFERENCES)).verses).flat().find((it) => it.o?.length)!.o![0];
  for (const is of ["jers", ["jers", "liquid"], ["jers", "liquid", "shta"]]) expect(schema(file(is)), String(is)).toBe("");
  for (const is of [[], ["jers"], ["jers", "jers"], ["a", "b", "c", "d"], 7]) expect(schema(file(is)), JSON.stringify(is)).not.toBe("");
});

test("our differences match their schemas and the data", () => {
  checkDifferencesDir(DIFFERENCES, hasData ? checkData() : undefined);
});

test("the end-to-end differences fixtures pass the same checks, against the links the end-to-end tests serve and against the real ones", () => {
  // a section of the story the fixtures name is shown here, as the check needs of an item that isn't a draft
  const d = hasData ? checkData() : undefined;
  const shown = d && { ...d, story: { ...d.story, sections: d.story.sections.map((x) => ({ ...x, status: "ai-checked" as const })) } };
  expect(checkDifferencesDir(DIFFERENCES_FIXTURES, shown)).toEqual(["MATT 6"]);
  const links = read(LINKS_FIXTURE) as LinksChapter;
  if (shown) checkDifferencesDir(DIFFERENCES_FIXTURES, { ...shown, links: (c) => (c === "MATT 6" ? links : shown.links(c)) });
});
