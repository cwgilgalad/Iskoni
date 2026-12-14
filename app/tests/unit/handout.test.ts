import { describe, expect, test } from "vitest";
import {
  chapterVerses,
  cutRange,
  handoutCredits,
  handoutParams,
  handoutUrl,
  listMeaning,
  passageLabel,
  rowsInRange,
  showsToday,
  wordList,
} from "../../src/lib/handout";
import type { Row } from "../../src/lib/rows";
import type { CatalogText, OldWord } from "../../src/lib/types";

const word = (id: string, rd: string, l: string, m = "-s---mn--i", extra: Partial<OldWord> = {}): OldWord => ({
  id: `zogr:${id}`,
  ms: rd,
  rd,
  k: rd.toLowerCase(),
  l,
  p: "Nb",
  m,
  ...extra,
});
const row = (verses: number[], words: OldWord[] = [], more: Partial<Row> = {}): Row => ({
  refs: verses.map((v) => `MATT 6.${v}`),
  label: verses.length > 1 ? `${verses[0]}–${verses[verses.length - 1]}` : String(verses[0] ?? ""),
  old: words.length ? { ms: "zogr", groups: [{ refs: verses.map((v) => `MATT 6.${v}`), src: [], w: words }] } : null,
  today: [],
  english: [],
  greek: [],
  gap: false,
  ...more,
});
const own = (label: string): Row => ({ ...row([]), refs: [], label });

describe("the handout's address", () => {
  test("names the chapter, the verses, the parts and the manuscript", () => {
    expect(handoutParams("?c=MATT.6&from=9&to=13&parts=old,today,il,tr,notes")).toEqual({
      chapter: "MATT 6",
      from: 9,
      to: 13,
      parts: ["old", "today", "il", "tr", "notes"],
    });
    // the old text alone unless parts are named; parts in their own order, unknown ones left out
    expect(handoutParams("?c=PS.3")).toEqual({ chapter: "PS 3", parts: ["old"] });
    expect(handoutParams("?c=MATT.6&parts=tr,bogus,old")).toEqual({ chapter: "MATT 6", parts: ["old", "tr"] });
    expect(handoutParams("?c=MATT.6&parts=")).toEqual({ chapter: "MATT 6", parts: [] });
    expect(handoutParams("?c=PS.3&from=0&ms=psal-sin")).toEqual({ chapter: "PS 3", from: 0, parts: ["old"], ms: "psal-sin" });
    expect(handoutParams("?c=nowhere&from=x&to=-3&ms=kjv")).toEqual({ chapter: null, parts: ["old"] });
  });

  test("is written back the same way", () => {
    expect(handoutUrl({ chapter: "MATT 6", from: 9, to: 13, parts: ["today", "old"] })).toBe(
      "/handout/?c=MATT.6&from=9&to=13&parts=old,today",
    );
    expect(handoutUrl({ chapter: "PS 50", parts: [], ms: "psal-sin" })).toBe("/handout/?c=PS.50&parts=&ms=psal-sin");
  });
});

describe("the verses of a handout", () => {
  const rows = [own("Alleluia"), row([0]), row([1, 2]), row([3]), own("3"), row([4])];

  test("the chapter's verses run from its title, if it has one, to its last verse", () => {
    expect(chapterVerses(rows)).toEqual({ first: 0, last: 4 });
    expect(chapterVerses([own("1")])).toBeUndefined();
  });

  test("a handout range past the chapter's end is cut to the chapter", () => {
    const matt6 = { first: 1, last: 34 };
    expect(cutRange(matt6, 30, 99)).toEqual({ from: 30, to: 34 });
    expect(cutRange(matt6)).toEqual({ from: 1, to: 34 });
    expect(cutRange(matt6, 9)).toEqual({ from: 9, to: 34 });
    expect(cutRange(matt6, 13, 9)).toBeNull();
    expect(cutRange(matt6, 40, 50)).toBeNull();
  });

  test("rows in a range keep the lines with no number of their own where they stand", () => {
    // a line before the first verse goes with it; a line after a verse goes with that verse
    expect(rowsInRange(rows, 0, 0)).toEqual([rows[0], rows[1]]);
    expect(rowsInRange(rows, 2, 3)).toEqual([rows[2], rows[3], rows[4]]);
    expect(rowsInRange(rows, 4, 4)).toEqual([rows[5]]);
  });

  test("the passage is named as the reader names verses", () => {
    const matt6 = { key: "MATT 6" };
    expect(passageLabel(matt6, { from: 9, to: 13 }, { first: 1, last: 34 })).toBe("Matthew 6:9–13");
    expect(passageLabel(matt6, { from: 9, to: 9 }, { first: 1, last: 34 })).toBe("Matthew 6:9");
    expect(passageLabel(matt6, { from: 1, to: 34 }, { first: 1, last: 34 })).toBe("Matthew 6");
    const ps3 = { key: "PS 3", hebrew: "3" };
    expect(passageLabel(ps3, { from: 0, to: 9 }, { first: 0, last: 9 })).toBe("Psalm 3 (3)");
    expect(passageLabel(ps3, { from: 0, to: 4 }, { first: 0, last: 9 })).toBe("Psalm 3, title and verses 1–4");
    expect(passageLabel(ps3, { from: 0, to: 1 }, { first: 0, last: 9 })).toBe("Psalm 3, title and verse 1");
    expect(passageLabel(ps3, { from: 0, to: 0 }, { first: 0, last: 9 })).toBe("Psalm 3, title");
  });

  test("today's text shows where it is chosen, and where a verse has no old text", () => {
    const today = [{ refs: ["MATT 1.1"], src: ["MATT 1.1"], w: [{ id: "elis:1", f: "Кни́га", k: "книга" }] }];
    const both = row([1], [word("1", "Кънигꙑ", "L1")], { today });
    const gap = { ...row([1]), today, gap: true };
    const unnumbered = { ...own("Alleluia"), today };
    expect(showsToday(both, ["old"])).toBe(false);
    expect(showsToday(both, ["old", "today"])).toBe(true);
    expect(showsToday(gap, ["old"])).toBe(true);
    expect(showsToday(gap, ["tr"])).toBe(false);
    expect(showsToday(unnumbered, ["old"])).toBe(false);
  });
});

describe("the word list", () => {
  test("holds each word once, in the order it first comes", () => {
    const i1 = word("1", "и", "Li", "---------n", { p: "C-" });
    const otche = word("2", "Отьче", "Lo", "-s---mv--i");
    const i2 = word("3", "И", "Li", "---------n", { p: "C-" });
    const otche2 = word("4", "отьче", "Lo", "-s---mv--i");
    const otcu = word("5", "отьче", "Lo", "-s---md--i"); // the same spelling with other grammar is another word
    const list = wordList([row([9], [otche, i1]), row([10], [i2, otche2, otcu])], "reading");
    expect(list.map((x) => x.shown)).toEqual(["Отьче", "и", "отьче"]);
    expect(list.map((x) => x.word)).toEqual([otche, i1, otcu]);
  });

  test("follows the spelling chosen", () => {
    const abbreviated = word("1", "Отьче", "Lo", "-s---mv--i", { ms: "Ѡ҃че", rs: "corpus" });
    const drafted = word("2", "Бога", "Lb", "-s---ma--i", { ms: "Б҃а", rs: "draft" });
    expect(wordList([row([9], [abbreviated, drafted])], "reading").map((x) => x.shown)).toEqual(["Отьче", "Б҃а"]);
    expect(wordList([row([9], [abbreviated, drafted])], "manuscript").map((x) => x.shown)).toEqual(["Ѡ҃че", "Б҃а"]);
  });

  test("a word the editors restored in part shows its brackets closed", () => {
    // Matthew 6:13 in Zographensis: "въ [вѣк] вѣк[омъ.]", where the bracket opens inside the word
    const opened = word("1", "вѣк[омъ", "Lv", "-p---md--i");
    const closed = word("2", "ѣкъ]", "Lv", "-s---ma--i");
    const whole = word("3", "въ[с]ѣхъ", "Lw", "-p---ml--i");
    const list = wordList([row([13], [opened, closed, whole])], "reading");
    expect(list.map((x) => x.shown)).toEqual(["вѣк[омъ]", "[ѣкъ]", "въ[с]ѣхъ"]);
  });

  test("gives the Greek and its meaning in short", () => {
    expect(listMeaning({ form: "πάτερ", lemma: "πατήρ", brief: "father", how: "linked" })).toEqual([
      { text: "πατήρ", lang: "grc" },
      { text: ": father" },
    ]);
    expect(listMeaning({ lemma: "ἐλεέω", how: "usually" })).toEqual([{ text: "≈ " }, { text: "ἐλεέω", lang: "grc" }]);
    expect(listMeaning(undefined)).toEqual([]);
  });
});

describe("the credits", () => {
  const treebank = { license: "CC BY-NC-SA 4.0", role: "", script: "Glagolitic" };
  const texts: Record<string, CatalogText> = {
    zogr: { ...treebank, title: "Codex Zographensis", date: "about 1000" },
    marianus: {
      ...treebank,
      title: "Codex Marianus",
      date: "about 1000",
      credits: { "printed-text-editor": "Vatroslav Jagić", "printed-text-place": "Berlin", "printed-text-date": "1883" },
    },
    supr: { ...treebank, title: "Codex Suprasliensis", date: "11th century", script: "Cyrillic" },
    "greek-nt": { ...treebank, title: "Greek New Testament (Tischendorf, 1869)", date: "1869", script: "Greek" },
    elis: { title: "Elizabeth Bible", date: "1751", license: "GPL-3.0", role: "", script: "Cyrillic" },
    kjv: {
      title: "King James Version",
      date: "1611, in the standardized text of 1769",
      license: "Public domain (under Crown copyright in the UK only)",
      role: "",
      script: "Latin",
    },
  };
  const borrowed = word("1", "Отьче", "Lo", "-s---mv--i", { ms: "Ѡ҃че", rs: "corpus", rsrc: "supr", g: "greek-nt:1" });
  const plain = word("2", "нашь", "Ln");
  const today = [{ refs: ["MATT 6.9"], src: ["MATT 6.9"], w: [{ id: "elis:1", f: "ѻ҆́ч҃е", k: "оче" }] }];
  const english = [{ refs: ["MATT 6.9"], src: ["MATT 6.9"], t: "Our Father which art in heaven," }];
  const nine = row([9], [borrowed, plain], { today, english });
  const ten = { ...row([10], [word("3", "да", "Ld")]), old: { ms: "marianus" as const, groups: [{ refs: ["MATT 6.10"], src: [], w: [word("3", "да", "Ld")] }] } };

  test("name every text the handout uses, with its date and license", () => {
    const credits = handoutCredits({ rows: [nine, ten], parts: ["old", "today", "il", "tr", "notes"], texts, spelling: "reading", english: "kjv" });
    expect(credits).toEqual([
      { what: "Old text", text: "Codex Zographensis, about 1000. PROIEL/TOROT treebank, CC BY-NC-SA 4.0." },
      {
        what: "Old text",
        text: "Codex Marianus, about 1000, edited by Vatroslav Jagić (Berlin, 1883). PROIEL/TOROT treebank, CC BY-NC-SA 4.0.",
      },
      { what: "Full spellings of abbreviated words", text: "Codex Suprasliensis, 11th century. PROIEL/TOROT treebank, CC BY-NC-SA 4.0." },
      { what: "Today's text", text: "Elizabeth Bible, 1751 (Ponomar project, GPL-3.0)." },
      {
        what: "Greek under the words",
        text: "Greek New Testament (Tischendorf, 1869), linked word by word in the PROIEL treebank, CC BY-NC-SA 4.0.",
      },
      {
        what: "Translation",
        text: "King James Version, 1611, in the standardized text of 1769. Public domain (under Crown copyright in the UK only).",
      },
      {
        what: "Word list",
        text: "Dictionary forms and grammar: PROIEL/TOROT treebank, CC BY-NC-SA 4.0. Grammar in plain words: Iskoni, CC BY-SA 4.0. Greek meanings: Dodson's Greek–English lexicon (CC0), not yet checked.",
      },
    ]);
  });

  test("leave out what the handout doesn't show", () => {
    // the manuscript's own spelling borrows nothing; without its parts, no today's text or translation
    expect(handoutCredits({ rows: [nine], parts: ["old"], texts, spelling: "manuscript", english: "kjv" })).toEqual([
      { what: "Old text", text: "Codex Zographensis, about 1000. PROIEL/TOROT treebank, CC BY-NC-SA 4.0." },
    ]);
    // a verse with no old text shows today's text, which is then credited
    const gap = { ...row([1]), today, gap: true };
    expect(handoutCredits({ rows: [gap], parts: ["old"], texts, spelling: "reading", english: "kjv" })).toEqual([
      { what: "Today's text", text: "Elizabeth Bible, 1751 (Ponomar project, GPL-3.0)." },
    ]);
  });
});
