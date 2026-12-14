import { expect, test } from "vitest";
import { greekFact, headword, interlinearGreek, otherManuscript } from "../../src/lib/notes";
import type { GreekLexicon, Lexicon, OldChapter, OldWord } from "../../src/lib/types";
import { wording } from "./helpers";

const wd = wording();

// Greek is written with escapes, in NFC, so the tests don't depend on how an editor composes accents
const PATER = "πάτερ"; // πάτερ
const PATER_LEMMA = "πατήρ"; // πατήρ
const ESTIN = "ἐστίν"; // ἐστίν
const EIMI = "εἰμί"; // εἰμί
const BOANERGES = "Βοανηργές"; // Βοανηργές

const FATHER = "L18ab257755";
const BE = "L1111111111";

function word(id: string, g?: string, l = FATHER): OldWord {
  return { id, ms: "Ѡ҃че", rd: "Отьче", rs: "corpus", k: "отьче", l, p: "Nb", m: "-s---mv--i", ...(g ? { g } : {}) };
}

const ch: OldChapter = {
  schema: 1,
  chapter: "MATT 6",
  manuscripts: {
    marianus: [{ refs: ["MATT 6.9"], src: ["MATT 6.9"], w: [word("marianus:1", "greek-nt:1"), word("marianus:2")] }],
    zogr: [{ refs: ["MATT 6.9"], src: ["MATT 6.9"], w: [word("zogr:7", "greek-nt:2", BE), word("zogr:8", "greek-nt:1")] }],
  },
  primary: { "MATT 6.9": "zogr" },
  greek: {
    "greek-nt:1": { f: PATER, l: PATER_LEMMA, p: "Nb", m: "-s---mv--i" },
    "greek-nt:2": { f: ESTIN, l: `${EIMI}#1`, p: "V-", m: "3spia----i" },
    "greek-nt:3": { f: BOANERGES, l: BOANERGES, p: "Ne", m: "-p---ma--n" },
  },
};
const lex: Lexicon = {
  schema: 1,
  entries: {
    [FATHER]: { lemma: "отьць", hw: "отьць", p: "Nb", freq: 335, rank: 41, greek: [[PATER_LEMMA, 303]], usually: PATER_LEMMA },
    [BE]: { lemma: "быти", hw: "быти", p: "V-", freq: 900, rank: 3, greek: [] },
  },
};
const glex: GreekLexicon = {
  schema: 1,
  entries: {
    [PATER_LEMMA]: { brief: "father, Father, ancestor", strongs: "3962" },
    [EIMI]: { brief: "I am, exist", strongs: "1510" },
  },
};

test("a placeholder dictionary form is not settled", () => {
  expect(headword({ lemma: "FIXME", hw: "FIXME", p: "V-", freq: 1, rank: 2874, greek: [] }))
    .toEqual({ text: "dictionary form not settled yet", settled: false });
  expect(headword({ lemma: "свѣтъ#1", hw: "свѣтъ", p: "Nb", freq: 1, rank: 9, greek: [] }))
    .toEqual({ text: "свѣтъ", homograph: "1", settled: true });
  expect(headword(lex.entries[FATHER])).toEqual({ text: "отьць", settled: true });
  expect(headword(undefined)).toEqual({ text: "dictionary form not settled yet", settled: false });
});

test("a linked word gets its Greek word and meaning", () => {
  expect(greekFact(word("zogr:8", "greek-nt:1"), ch, lex, glex, wd)).toEqual({
    form: PATER,
    lemma: PATER_LEMMA,
    brief: "father, Father, ancestor",
    strongs: "3962",
    grammar: "noun · vocative singular",
    how: "linked",
  });
});

test("a Greek lemma with a homograph number finds its meaning", () => {
  expect(greekFact(word("zogr:7", "greek-nt:2", BE), ch, lex, glex, wd)).toEqual({
    form: ESTIN,
    lemma: EIMI,
    brief: "I am, exist",
    strongs: "1510",
    grammar: "verb · 3rd person singular present",
    how: "linked",
  });
});

test("a Greek word Dodson lacks shows without a meaning", () => {
  const fact = greekFact(word("marianus:9", "greek-nt:3"), ch, lex, glex, wd);
  expect(fact).toEqual({ form: BOANERGES, lemma: BOANERGES, grammar: "proper noun · accusative plural", how: "linked" });
  expect(fact!.brief).toBeUndefined();
});

test("a word with no Greek link gets the Greek it usually translates", () => {
  expect(greekFact(word("marianus:2"), ch, lex, glex, wd))
    .toEqual({ lemma: PATER_LEMMA, brief: "father, Father, ancestor", strongs: "3962", how: "usually" });
  expect(greekFact(word("marianus:3", undefined, BE), ch, lex, glex, wd)).toBeUndefined();
});

test("the other manuscript's word is the one linked to the same Greek word", () => {
  const [linked, unlinked] = ch.manuscripts.marianus[0].w;
  expect(otherManuscript(linked, ch, "marianus")).toEqual({ ms: "zogr", word: ch.manuscripts.zogr[0].w[1] });
  expect(otherManuscript(ch.manuscripts.zogr[0].w[1], ch, "zogr")).toEqual({ ms: "marianus", word: linked });
  expect(otherManuscript(unlinked, ch, "marianus")).toBeUndefined();
  expect(otherManuscript(ch.manuscripts.zogr[0].w[0], ch, "zogr")).toBeUndefined();
});

test("Interlinear gives a word's linked Greek, or the Greek its dictionary word usually translates", () => {
  expect(interlinearGreek(word("zogr:8", "greek-nt:1"), ch, lex)).toEqual({ text: PATER, how: "linked" });
  expect(interlinearGreek(word("marianus:2"), ch, lex)).toEqual({ text: PATER_LEMMA, how: "usually" });
  // a link to a Greek word the chapter doesn't hold falls back to the usual Greek
  expect(interlinearGreek(word("zogr:9", "greek-nt:99"), ch, lex)).toEqual({ text: PATER_LEMMA, how: "usually" });
  // быти has no usual Greek here, and the Psalter has no links at all
  expect(interlinearGreek(word("zogr:10", undefined, BE), ch, lex)).toBeUndefined();
  expect(interlinearGreek(word("psal-sin:1"), { ...ch, greek: undefined }, lex)).toEqual({ text: PATER_LEMMA, how: "usually" });
});
