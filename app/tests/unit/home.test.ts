import { describe, expect, test } from "vitest";
import { books, chapterName, noOldNote } from "../../src/lib/home";
import type { CatalogChapter } from "../../src/lib/types";

const ch = (key: string, old: string[], hebrew?: string): CatalogChapter =>
  ({ key, old, ...(hebrew ? { hebrew } : {}), files: { elis: true, links: false, old: old.length > 0, public: true }, gaps: [], verses: 10 }) as CatalogChapter;

describe("the home page's books", () => {
  test("are the five books, each with its chapters in order", () => {
    const list = books([ch("PS 2", ["psal-sin"], "2"), ch("MATT 10", ["marianus"]), ch("MATT 2", []), ch("PS 1", [], "1"), ch("JOHN 1", ["marianus", "zogr"])]);
    expect(list.map((b) => [b.book, b.name, b.chapters.map((c) => c.key)])).toEqual([
      ["MATT", "Matthew", ["MATT 2", "MATT 10"]],
      ["MARK", "Mark", []],
      ["LUKE", "Luke", []],
      ["JOHN", "John", ["JOHN 1"]],
      ["PS", "Psalms", ["PS 1", "PS 2"]],
    ]);
  });

  test("a chapter's name says where it has no old text", () => {
    expect(chapterName(ch("PS 1", [], "1"))).toBe("Psalm 1, not in the Sinai Psalter");
    expect(chapterName(ch("PS 50", ["psal-sin"], "51"))).toBe("Psalm 50 (51)");
    expect(chapterName(ch("MATT 1", []))).toBe("Matthew 1, not in the old manuscripts");
    expect(chapterName(ch("MARK 3", ["marianus", "zogr"]))).toBe("Mark 3");
  });

  test("the note under a book names its chapters with no old text", () => {
    expect(noOldNote("PS", [ch("PS 1", [], "1"), ch("PS 2", ["psal-sin"], "2")])).toBe(
      "Psalm 1 isn't in the Sinai Psalter: it shows today's text only.",
    );
    expect(noOldNote("MATT", [ch("MATT 1", []), ch("MATT 2", []), ch("MATT 3", ["zogr"])])).toBe(
      "Matthew 1 and 2 aren't in the old manuscripts: they show today's text only.",
    );
    expect(noOldNote("LUKE", [ch("LUKE 1", []), ch("LUKE 2", []), ch("LUKE 3", [])])).toBe(
      "Luke 1, 2 and 3 aren't in the old manuscripts: they show today's text only.",
    );
    expect(noOldNote("MARK", [ch("MARK 1", ["marianus"])])).toBeUndefined();
  });
});
