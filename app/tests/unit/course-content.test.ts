// Every course file we write, checked as the build checks it: against its schema always, and against the data where
// there is data. Also the words each chapter teaches (data/treebank/course.json), and the chapter files the
// end-to-end tests serve, which must pass the same checks.
import { expect, test } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020";
import { checkChapter } from "../../src/lib/course-check";
import type { CourseWords } from "../../src/lib/types";
import { checkData } from "./check-data";
import { hasData, readData } from "./helpers";

const SCHEMAS = new URL("../../../pipeline/schemas/", import.meta.url);
const COURSE = new URL("../../../content/course/", import.meta.url);
const FIXTURES = new URL("../e2e/fixtures/course/", import.meta.url);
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

test("the end-to-end fixtures pass the same checks", () => {
  const names = jsonFiles(FIXTURES);
  expect(names.length).toBeGreaterThan(0);
  checkFiles(FIXTURES, names);
});
