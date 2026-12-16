import { expect, test } from "vitest";
import {
  adjacentChapters,
  BOOKS,
  chapterLabel,
  fromParam,
  parseRefQuery,
  readParams,
  readUrl,
  refLabel,
  rowName,
  toParam,
} from "../../src/lib/refs";

test("references read and print both ways", () => {
  expect(fromParam(toParam("MATT 6"))).toBe("MATT 6");
  expect(fromParam("XX.1")).toBeNull();
  expect(refLabel("MATT 6.9")).toBe("Matthew 6:9");
  expect(refLabel("PS 71.0")).toBe("Psalm 71, title");
  expect(chapterLabel({ key: "PS 50", hebrew: "51" })).toBe("Psalm 50 (51)");
  // the second number only where most English Bibles number the psalm otherwise
  expect(chapterLabel({ key: "PS 3", hebrew: "3" })).toBe("Psalm 3");
  expect(chapterLabel({ key: "PS 9", hebrew: "9–10" })).toBe("Psalm 9 (9–10)");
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

test("the reader's address names the chapter, then the verse, manuscript and today's text when given", () => {
  expect(readUrl({ chapter: "MATT 6" })).toBe("/read/?c=MATT.6");
  expect(readUrl({ chapter: "MATT 6", verse: 9, ms: "marianus", today: true })).toBe("/read/?c=MATT.6&v=9&ms=marianus&today=1");
  expect(readUrl({ chapter: "PS 3", verse: 0 })).toBe("/read/?c=PS.3&v=0");
  expect(readParams("?c=MATT.6&v=9&ms=marianus&today=1")).toEqual({ chapter: "MATT 6", verse: 9, ms: "marianus", today: true });
  expect(readParams("?c=PS.50")).toEqual({ chapter: "PS 50", today: false });
  expect(readParams("?c=PS.3&v=0")).toEqual({ chapter: "PS 3", verse: 0, today: false });
});

test("an address leaves out what it doesn't name properly", () => {
  expect(readParams("")).toEqual({ chapter: null, today: false });
  expect(readParams("?c=matt.6")).toEqual({ chapter: null, today: false });
  // a well-formed chapter the catalog lacks is the reader's to refuse
  expect(readParams("?c=MATT.99")).toEqual({ chapter: "MATT 99", today: false });
  expect(readParams("?c=MATT.6&v=x&ms=sinai&today=yes")).toEqual({ chapter: "MATT 6", today: false });
  expect(readParams("?c=MATT.6&v=09&ms=")).toEqual({ chapter: "MATT 6", today: false });
});

test("a row is named by its chapter and verses, for screen readers", () => {
  expect(rowName("MATT 6", "9")).toBe("Matthew 6:9");
  expect(rowName("PS 50", "1–2")).toBe("Psalm 50:1–2");
  expect(rowName("PS 3", "Title")).toBe("Psalm 3, title");
  expect(rowName("PS 9", "Title, 1")).toBe("Psalm 9, title and verse 1");
});

test("the chapters before and after a chapter run on across books", () => {
  const chapters = [{ key: "MATT 28" }, { key: "MARK 1" }, { key: "MARK 2" }];
  expect(adjacentChapters(chapters, "MARK 1")).toEqual({ prev: chapters[0], next: chapters[2] });
  expect(adjacentChapters(chapters, "MATT 28")).toEqual({ next: chapters[1] });
  expect(adjacentChapters(chapters, "MARK 2")).toEqual({ prev: chapters[1] });
  expect(adjacentChapters(chapters, "LUKE 1")).toEqual({});
});

test("the reading screen's address carries the chapter it was opened from", () => {
  expect(readUrl({ chapter: "MATT 6", verse: 9, ms: "zogr", ch: 3 })).toBe("/read/?c=MATT.6&v=9&ms=zogr&ch=3");
  expect(readParams("?c=MATT.6&v=9&ms=zogr&ch=3")).toEqual({ chapter: "MATT 6", verse: 9, ms: "zogr", ch: 3, today: false });
  expect(readParams("?c=MATT.6&ch=30").ch).toBe(30);
  expect(readParams("?c=MATT.6&ch=1").ch).toBe(1);
  for (const bad of ["0", "31", "03", "3.5", "-1", "x", ""]) expect(readParams(`?c=MATT.6&ch=${bad}`), bad).toEqual({ chapter: "MATT 6", today: false });
});
