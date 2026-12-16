import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { missingData } from "../../scripts/check-course.mjs";
import { tmpDir } from "./helpers";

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
