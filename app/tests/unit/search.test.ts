import { describe, expect, test } from "vitest";
import { findReference, findVerses, findWords, noSuchChapter, psalmsByHebrew } from "../../src/lib/search";
import type { Lexicon, SearchShard } from "../../src/lib/types";

// Dictionary words for the tests, by id: [headword, rank]. Made up, apart from the placeholder.
const OT = "L00000000a1"; // отъ: folds to "от"
const OT2 = "L00000000a2"; // ѿ: folds to "от" too, rarer
const OTCI = "L00000000a3"; // отьць: a headword that starts with от
const OTVE = "L00000000a4"; // отъвѣщати: a headword that starts with от
const ITI = "L00000000a5"; // ити: its form отидоша starts with от, its headword doesn't
const VEX = "Lfb30db639a"; // the treebank's placeholder for Вѣхъ (PS 24.19)

const words: Record<string, [string, number]> = {
  [OT]: ["отъ", 5],
  [OT2]: ["ѿ", 90],
  [OTCI]: ["отьць", 41],
  [OTVE]: ["отъвѣщати", 30],
  [ITI]: ["ити", 15],
  [VEX]: ["FIXME", 2873],
};
const lex: Lexicon = {
  schema: 1,
  entries: Object.fromEntries(
    Object.entries(words).map(([id, [hw, rank]]) => [id, { lemma: hw, hw, p: "Nb", freq: 3000 - rank, rank }]),
  ),
};
const shard = (keys: Record<string, string[]>): SearchShard => ({ schema: 1, keys });
const o = shard({ от: [OT2, OT, VEX], отче: [OTCI], отвещати: [OTVE], отидоша: [ITI, VEX] });
const today = shard({ оче: ["MATT 6.9", "MATT 11.25"], отче: ["LUKE 15.12"], и: ["MATT 1.2"] });

const ids = (hits: { lemma: string }[]) => hits.map((h) => h.lemma);

describe("findWords", () => {
  test("exact spellings come first, then headwords, then words that start the same", () => {
    const hits = findWords("от", lex, o);
    // each group by rank: the commonest word first
    expect(ids(hits)).toEqual([OT, OT2, OTVE, OTCI, ITI]);
    expect(hits.map((h) => h.exact)).toEqual([true, true, false, false, false]);
    expect(hits[0].entry).toBe(lex.entries[OT]);
  });

  test("search never lists a placeholder", () => {
    expect(ids(findWords("от", lex, o))).not.toContain(VEX);
    expect(findWords("Вѣхъ", lex, shard({ вех: [VEX] }))).toEqual([]);
    expect(findWords("ве", lex, shard({ вех: [VEX] }))).toEqual([]);
    // its headword is the placeholder itself
    expect(findWords("FIXME", lex, shard({ fixme: [VEX] }))).toEqual([]);
    expect(findWords("fix", lex, shard({ fixme: [VEX] }))).toEqual([]);
  });

  test("accents and titlos don't matter", () => {
    expect(findWords("ѻ҆́тче", lex, o)).toEqual(findWords("отче", lex, o));
    expect(ids(findWords("отче", lex, o))).toEqual([OTCI]);
    expect(findVerses("Ѻ҆́ч҃е", today)).toEqual(["MATT 6.9", "MATT 11.25"]);
    expect(findVerses("отьче", today)).toEqual(["LUKE 15.12"]);
  });

  test("an empty or one-letter query finds nothing", () => {
    for (const q of ["", "  ", "о", " о ", "ъ", "҃"]) {
      expect(findWords(q, lex, o)).toEqual([]);
      expect(findVerses(q, today)).toEqual([]);
    }
    expect(findVerses("и", today)).toEqual([]);
  });

  test("at most 50 words are listed", () => {
    const many: Lexicon = { schema: 1, entries: {} };
    const keys: Record<string, string[]> = {};
    for (let i = 0; i < 60; i++) {
      const id = `L${String(i).padStart(10, "0")}`;
      many.entries[id] = { lemma: `от${"а".repeat(i)}`, hw: `от${"а".repeat(i)}`, p: "Nb", freq: 1, rank: 100 + i };
      keys[`от${"а".repeat(i)}`] = [id];
    }
    expect(findWords("от", many, shard(keys))).toHaveLength(50);
  });

  test("a query that is a name inside JavaScript objects finds nothing, without failing", () => {
    expect(findWords("constructor", lex, o)).toEqual([]);
    expect(findVerses("constructor", today)).toEqual([]);
  });
});

describe("references typed in search", () => {
  const chapters = [
    ...Array.from({ length: 28 }, (_, i) => ({ key: `MATT ${i + 1}` })),
    ...Array.from({ length: 151 }, (_, i) => ({ key: `PS ${i + 1}`, hebrew: String(i + 2) })),
  ];

  test("a reference names a chapter that is here, and the verse typed", () => {
    expect(findReference("Mt 6:9", chapters)).toEqual({ chapter: chapters[5], verse: 9 });
    expect(findReference("пс 50", chapters)).toEqual({ chapter: chapters[28 + 49] });
    expect(findReference("отче", chapters)).toBeNull();
  });

  test("a chapter that isn't here says how long its book is", () => {
    expect(findReference("Mt 29", chapters)).toEqual({ missing: "MATT 29" });
    expect(noSuchChapter("MATT 29", chapters)).toBe("There's no Matthew 29 here: Matthew has 28 chapters.");
    expect(noSuchChapter("PS 152", chapters)).toBe("There's no Psalm 152 here: the Psalter has 151 psalms.");
  });

  test("a psalm is found by the number most English Bibles give it", () => {
    const psalms = [
      { key: "MATT 10", hebrew: undefined },
      { key: "PS 9", hebrew: "9–10" },
      { key: "PS 10", hebrew: "11" },
      { key: "PS 50", hebrew: "51" },
      { key: "PS 51", hebrew: "52" },
      { key: "PS 151" },
    ];
    expect(psalmsByHebrew(51, psalms)).toEqual([psalms[3]]);
    expect(psalmsByHebrew(10, psalms)).toEqual([psalms[1]]);
    expect(psalmsByHebrew(151, psalms)).toEqual([]);
  });
});
