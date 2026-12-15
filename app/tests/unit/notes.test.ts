import { expect, test } from "vitest";
import {
  editionOf, greekFact, greekKey, greekText, headword, interlinearGreek, meaningParts, otherManuscript, ownNumbers, readingSource, type Part,
} from "../../src/lib/notes";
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

test("a second Greek homograph gets its own meaning, or none, never its namesake's", () => {
  const DEO = "δέω"; // δέω
  const PRAY = "L2222222222";
  const greek = { ...ch.greek, "greek-nt:4": { f: "ἐδεήθη", l: `${DEO}#2`, p: "V-", m: "3saio----i" } };
  const deo = { ...ch, greek };
  const lex2: Lexicon = { schema: 1, entries: { [PRAY]: { lemma: "молити", hw: "молити", p: "V-", freq: 9, rank: 135, greek: [[`${DEO}#2`, 9]], usually: `${DEO}#2` } } };
  const bind = { brief: "I bind", strongs: "1210" };
  const both: GreekLexicon = { schema: 1, entries: { [DEO]: bind, [`${DEO}#2`]: { brief: "I request, beg", strongs: "1189" } } };
  expect(greekFact(word("zogr:11", "greek-nt:4", PRAY), deo, lex2, both, wd)).toMatchObject({ lemma: DEO, brief: "I request, beg", strongs: "1189" });
  expect(greekFact(word("zogr:12", undefined, PRAY), deo, lex2, both, wd)).toEqual({ lemma: DEO, brief: "I request, beg", strongs: "1189", how: "usually" });
  // where the Greek lexicon has no meaning for the second homograph, the Greek shows alone
  const onlyBind: GreekLexicon = { schema: 1, entries: { [DEO]: bind } };
  expect(greekFact(word("zogr:11", "greek-nt:4", PRAY), deo, lex2, onlyBind, wd)!.brief).toBeUndefined();
  expect(interlinearGreek(word("zogr:12", undefined, PRAY), deo, lex2)).toEqual({ text: DEO, how: "usually" });
  expect(greekKey(`${DEO}#2`)).toBe(`${DEO}#2`);
  expect(greekKey(`${EIMI}#1`)).toBe(EIMI);
  expect(greekText(`${DEO}#2`)).toBe(DEO);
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

const ELEEO = "\u1f10\u03bb\u03b5\u03ad\u03c9"; // ἐλεέω
const text = (parts: Part[]) => parts.map((p) => p.text).join("");

test("the meaning line names the lemma only where it differs from the form", () => {
  const brief = "father, Father, ancestor";
  expect(text(meaningParts({ form: PATER, lemma: PATER_LEMMA, brief, how: "linked" }))).toBe(`Greek ${PATER} (${PATER_LEMMA}): ${brief}`);
  expect(text(meaningParts({ form: PATER_LEMMA, lemma: PATER_LEMMA, brief, how: "linked" }))).toBe(`Greek ${PATER_LEMMA}: ${brief}`);
  expect(text(meaningParts({ lemma: ELEEO, brief: "I pity, have mercy on", how: "usually" }))).toBe(
    `Usually translates Greek ${ELEEO}: I pity, have mercy on`,
  );
  // without a meaning, the Greek alone; with no Greek at all, says so
  expect(text(meaningParts({ form: BOANERGES, lemma: BOANERGES, how: "linked" }))).toBe(`Greek ${BOANERGES}`);
  expect(text(meaningParts(undefined))).toBe("No meaning yet.");
  // the Greek is marked as Greek, and only the Greek
  const parts = meaningParts({ form: PATER, lemma: PATER_LEMMA, brief, how: "linked" });
  expect(parts.filter((p) => p.lang === "grc").map((p) => p.text)).toEqual([PATER, PATER_LEMMA]);
});

test("a manuscript's edition is named from the catalog's credits", () => {
  const jagic = { "printed-text-editor": "Vatroslav Jagi\u0107", "printed-text-place": "Berlin", "printed-text-date": "1883" };
  expect(editionOf(jagic)).toBe("Vatroslav Jagi\u0107 (Berlin, 1883)");
  expect(editionOf({ "printed-text-editor": "S.N. Sever\u2019janov" })).toBe("S.N. Sever\u2019janov");
  expect(editionOf({ annotator: "Andrea Di Manno (253 sentences)" })).toBeUndefined();
  expect(editionOf(undefined)).toBeUndefined();
});

test("a manuscript's own verse numbers show only where they differ", () => {
  const w = [word("marianus:1")];
  expect(ownNumbers({ refs: ["MATT 10.30", "MATT 10.31"], src: ["MATT 10.30"], w })).toBe("10:30");
  expect(ownNumbers({ refs: [], src: ["PS 71.20"], w })).toBe("71:20");
  expect(ownNumbers({ refs: ["MATT 6.9"], src: ["MATT 6.9"], w })).toBeUndefined();
});

test("a note says where the reading spelling comes from and whether it is checked", () => {
  const titleOf = (id: string) => (id === "supr" ? "Codex Suprasliensis" : id);
  const w = (ms: string, rd: string, rs?: OldWord["rs"], rsrc?: OldWord["rsrc"]) =>
    ({ ms, rd, ...(rs ? { rs } : {}), ...(rsrc ? { rsrc } : {}) });
  const reading = (x: ReturnType<typeof w>) => readingSource(x, "reading", titleOf);
  expect(reading(w("\u0460\u0483\u0447\u0435", "\u041e\u0442\u044c\u0447\u0435", "corpus"))).toBe(
    "the abbreviation written out as the manuscripts spell the word in full",
  );
  expect(reading(w("\u0433\u0483\u044c", "\u0433\u043e\u0441\u043f\u043e\u0434\u044c", "corpus", "supr"))).toBe(
    "the abbreviation written out as Codex Suprasliensis spells the word in full",
  );
  expect(reading(w("x\u0483", "xx", "checked"))).toBe("the abbreviation written out by hand and checked");
  expect(reading(w("x\u0483", "xx", "exception"))).toBe("the abbreviation written out by hand and checked");
  for (const rs of ["rule", "draft"] as const) {
    expect(reading(w("x\u0483", "xx", rs))).toBe("the manuscript's spelling, since the abbreviation's written-out form hasn't been checked yet");
  }
  expect(reading(w("\ua646\u0485", "\u0418"))).toBe("the manuscript's word in standard letters, without its marks");
  expect(reading(w("\u0440\u0483", "\u0440\u0483", "numeral"))).toBe("a number, written with letters");
  expect(reading(w("\u0434\u0483\u0441\u0445\u044c", "\u0434\u0483\u0441\u0445\u044c", "none"))).toBe(
    "an abbreviation left as the manuscript writes it",
  );
  // nothing to say for a plain word, or where the manuscript's spelling was asked for
  expect(reading(w("\u043d\u0430", "\u043d\u0430"))).toBeUndefined();
  expect(readingSource(w("\u0460\u0483\u0447\u0435", "\u041e\u0442\u044c\u0447\u0435", "corpus"), "manuscript", titleOf)).toBeUndefined();
});
