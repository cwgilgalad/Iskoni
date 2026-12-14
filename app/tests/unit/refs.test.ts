import { expect, test } from "vitest";
import { BOOKS, chapterLabel, fromParam, parseRefQuery, refLabel, toParam } from "../../src/lib/refs";

test("references read and print both ways", () => {
  expect(fromParam(toParam("MATT 6"))).toBe("MATT 6");
  expect(fromParam("XX.1")).toBeNull();
  expect(refLabel("MATT 6.9")).toBe("Matthew 6:9");
  expect(refLabel("PS 71.0")).toBe("Psalm 71, title");
  expect(chapterLabel({ key: "PS 50", hebrew: "51" })).toBe("Psalm 50 (51)");
  expect(parseRefQuery("Mt 6:9")).toEqual({ chapter: "MATT 6", verse: 9 });
  expect(parseRefQuery("john 1")).toEqual({ chapter: "JOHN 1" });
  expect(parseRefQuery("Пс 50")).toEqual({ chapter: "PS 50" });
  expect(parseRefQuery("отче")).toBeNull();
});

test("the books are the four Gospels and the Psalter", () => {
  expect(BOOKS).toEqual(["MATT", "MARK", "LUKE", "JOHN", "PS"]);
  expect(chapterLabel({ key: "JOHN 1" })).toBe("John 1");
  expect(refLabel("LUKE 15.21")).toBe("Luke 15:21");
});

test("an address parameter that names no chapter is refused", () => {
  for (const param of ["", "MATT", "MATT.", "MATT.0", "MATT.6.9", "matt.6", "MATT 6", "MATT.x", "MATT.06"]) {
    expect(fromParam(param), param).toBeNull();
  }
  expect(toParam("PS 118")).toBe("PS.118");
});

test("a typed reference may use any of the books' names and abbreviations", () => {
  const books: [string, string][] = [
    ["Matthew", "MATT"], ["Matt", "MATT"], ["Mt", "MATT"], ["Мф", "MATT"],
    ["Mark", "MARK"], ["Mar", "MARK"], ["Mk", "MARK"], ["Мк", "MARK"],
    ["Luke", "LUKE"], ["Lk", "LUKE"], ["Лк", "LUKE"],
    ["John", "JOHN"], ["Jn", "JOHN"], ["Ин", "JOHN"],
    ["Psalm", "PS"], ["Psalms", "PS"], ["Psa", "PS"], ["Ps", "PS"], ["Пс", "PS"],
  ];
  for (const [name, book] of books) expect(parseRefQuery(`${name} 3`), name).toEqual({ chapter: `${book} 3` });
  expect(parseRefQuery("  mt. 5.3 ")).toEqual({ chapter: "MATT 5", verse: 3 });
  expect(parseRefQuery("Ps 50:0")).toEqual({ chapter: "PS 50", verse: 0 });
  expect(parseRefQuery("Mt 0")).toBeNull();
  expect(parseRefQuery("Mt")).toBeNull();
  expect(parseRefQuery("Ин 1 1")).toBeNull();
});
