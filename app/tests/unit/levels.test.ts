import { expect, test } from "vitest";
import { wordClass } from "../../src/lib/levels";

test("a word's class follows its level", () => {
  expect(wordClass("new", false)).toBe("w");
  expect(wordClass("learning", false)).toBe("w lrn");
  expect(wordClass("known", false)).toBe("w kn");
  expect(wordClass("new", true)).toBe("w sel");
  expect(wordClass("learning", true)).toBe("w lrn sel");
  expect(wordClass("known", true)).toBe("w kn sel");
});
