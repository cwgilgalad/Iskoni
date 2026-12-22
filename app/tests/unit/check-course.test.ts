import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { gateValue, USAGE, missingData, parseGate, testRun } from "../../scripts/check-course.mjs";
import { readContent } from "./check-data";
import { tmpDir } from "./helpers";

/** The chapters open to learners, which a bare --gate covers. */
const OPEN = `1-${readContent<{ open: number }>("course/outline.json").open}`;

test("without the data, the build's course check refuses, since its checks against the data would be skipped", () => {
  const empty = tmpDir({});
  expect(missingData(empty)).toBe(`No data to check the course against in ${empty}: run npm run data first.`);
  expect(missingData(tmpDir({ "catalog.json": "{}" }))).toBe("");
});

test("the site and the copy are built only once the course passes its checks against the data", () => {
  const { scripts } = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8"));
  expect(scripts.build).toMatch(/^node scripts\/zips\.mjs && node scripts\/check-course\.mjs && astro build && /);
  expect(scripts.standalone).toBe("node scripts/zips.mjs && node scripts/check-course.mjs && node scripts/standalone.mjs");
});

test("the gate takes a range of chapters, or the story alone", () => {
  expect(gateValue(["--gate"])).toBe(OPEN);
  expect(gateValue(["--gate", "1-3"])).toBe("1-3");
  expect(gateValue(["--gate", "story"])).toBe("story");
  expect(gateValue([])).toBeUndefined();
  expect(parseGate("1-12")).toEqual({ from: 1, to: 12 });
  expect(parseGate("4")).toEqual({ from: 4, to: 4 });
  expect(parseGate("story")).toBeNull();
  for (const bad of ["0-3", "3-1", "1-31", "31", "all", "1-"]) expect(() => gateValue(["--gate", bad]), bad).toThrow(`--gate takes chapters 1 to 30 as 1-3, a chapter as 4, or story, not "${bad}"`);
});

test("the gate takes any range the outline has", () => {
  expect(parseGate("1-22")).toEqual({ from: 1, to: 22 });
  expect(parseGate("30")).toEqual({ from: 30, to: 30 });
  expect(() => parseGate("1-31")).toThrow();
});

test("the build's course check runs the content and gate tests, and the gate test reports and gates as asked", () => {
  const files = ["tests/unit/course-content.test.ts", "tests/unit/course-gate.test.ts"];
  expect(testRun([])).toEqual({ files, env: { ISKONI_REPORT: "1" } });
  expect(testRun(["--gate", "1-3"])).toEqual({ files, env: { ISKONI_REPORT: "1", ISKONI_GATE: "1-3" } });
});

test("only no arguments, --gate, or --gate with a range or story are accepted", () => {
  for (const bad of [["--gate=1-3"], ["--gates"], ["--gates", "1-3"], ["story"], ["1-3"], ["--gate", "1-3", "story"], ["--gate", "1-3", "--gate"], ["--gate", "--gate"], ["--other"], ["--gate", "1-3", "x"]]) {
    expect(() => testRun(bad), bad.join(" ")).toThrow(USAGE);
  }
});

test("the run built from each accepted form carries the gate it names", () => {
  const gate = (argv: string[]) => testRun(argv).env.ISKONI_GATE;
  expect(gate([])).toBeUndefined();
  expect(gate(["--gate"])).toBe(OPEN);
  expect(gate(["--gate", "1-3"])).toBe("1-3");
  expect(gate(["--gate", "story"])).toBe("story");
  expect(() => testRun(["--gate", "31"])).toThrow('not "31"');
});
