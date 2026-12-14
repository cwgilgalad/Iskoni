import { expect, test } from "vitest";
import { oldShown, PUBLIC, todayWrittenOut } from "../../src/lib/shown";
import { vectors } from "./helpers";

test("shown forms follow the statuses", () => {
  for (const c of vectors("shown.json").old) expect(oldShown(c.word, c.spelling), JSON.stringify(c)).toBe(c.shown);
  for (const c of vectors("shown.json").today) expect(todayWrittenOut(c.word), JSON.stringify(c)).toBe(c.shown);
});

test("only corpus, checked and exception count as public", () => {
  expect([...PUBLIC].sort()).toEqual(["checked", "corpus", "exception"]);
});
