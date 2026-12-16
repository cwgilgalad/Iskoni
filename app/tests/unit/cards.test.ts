import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { cardFace, cardForTap, contextLine, courseWordCard, findWord, formCard, lemmaMeaning, unshownNote, wordCard } from "../../src/lib/cards";
import { describe } from "../../src/lib/grammar";
import type { CourseOutline, GreekLexicon, Lexicon, Meanings, OldChapter, OldWord } from "../../src/lib/types";
import { hasData, readData, wording } from "./helpers";

const NOW = new Date(2026, 11, 15, 10).getTime();
const DODSON = "Dodson's Greek–English lexicon, not yet checked";
const OUTLINE: CourseOutline = JSON.parse(readFileSync(new URL("../../../content/course/outline.json", import.meta.url), "utf8"));
const FATHER = "L18ab257755";                                          // отьць
const VOCATIVE = { c: "MATT 6", t: "zogr:3523813", ms: "zogr" } as const;   // Отьче, MATT 6:9

const data = () => ({
  ch: readData<OldChapter>("treebank/old/MATT/6.json")!,
  lex: readData<Lexicon>("treebank/lexicon.json")!,
  glex: readData<GreekLexicon>("treebank/greek-lexicon.json")!,
});

const word = (n: number, extra: Partial<OldWord> = {}): OldWord =>
  ({ id: `zogr:${n}`, ms: `w${n}`, rd: `w${n}`, k: `w${n}`, l: "L0000000001", p: "Nb", m: "-s---mn--i", ...extra });

const tiny: Lexicon = { schema: 1, entries: {
  L0000000001: { lemma: "а", hw: "а", p: "Nb", freq: 2, rank: 1 },
  L0000000002: { lemma: "Иисоусъ", hw: "Иисоусъ", p: "Ne", freq: 1, rank: 2 },
} };

test("cards are named by their word, and start new", () => {
  const w = wordCard(FATHER, { from: "words", chapter: 2 }, NOW);
  expect(w).toMatchObject({ id: `w:${FATHER}`, kind: "w", lemma: FATHER, from: "words", chapter: 2, added: NOW, due: NOW,
    state: 0, reps: 0 });
  expect(w).not.toHaveProperty("ctx");
  const f = formCard(VOCATIVE, FATHER, { from: "check", chapter: 3 }, NOW);
  expect(f).toMatchObject({ id: "f:zogr:3523813", kind: "f", lemma: FATHER, ctx: VOCATIVE, from: "check", chapter: 3 });
});

test("a chapter's word card remembers the line where the word first comes, and how it was added", () => {
  expect(courseWordCard({ l: FATHER, c: "MATT 6", t: "zogr:3523813" }, 3, "test", NOW)).toMatchObject({
    id: `w:${FATHER}`, kind: "w", from: "test", chapter: 3, ctx: VOCATIVE, added: NOW, state: 0 });
  expect(courseWordCard({ l: FATHER }, 1, "words", NOW)).not.toHaveProperty("ctx");
});

test.skipIf(!hasData)("a word card asks what Отьче's dictionary word means, and marks Отьче in its line", () => {
  const { ch, lex, glex } = data();
  const card = wordCard(FATHER, { ctx: VOCATIVE, from: "words", chapter: 2 }, NOW);
  const face = cardFace(card, { lex, glex, wd: wording(), outline: OUTLINE, chapter: ch, spelling: "reading" })!;
  expect(face.ask).toBe("What does it mean?");
  expect(face.headword).toEqual({ text: "отьць", settled: true });
  expect(face.line!.filter((p) => p.marked).map((p) => p.text)).toEqual(["Отьче"]);
  expect(face.line!.map((p) => p.text).join(" ")).toBe("… молите сѧ вꙑ Отьче нашь иже еси …");
  expect(face.grammar).toBeUndefined();
  // in the manuscript's spelling, the manuscript's word is marked
  const ms = cardFace(card, { lex, glex, wd: wording(), outline: OUTLINE, chapter: ch, spelling: "manuscript" })!;
  expect(ms.line!.find((p) => p.marked)!.text).toBe("Ѡ҃че");
});

test.skipIf(!hasData)("a form card gives the grammar in plain words", () => {
  const { ch, lex, glex } = data();
  const face = cardFace(formCard(VOCATIVE, FATHER, { from: "check", chapter: 3 }, NOW),
    { lex, glex, wd: wording(), outline: OUTLINE, chapter: ch, spelling: "reading" })!;
  expect(face.ask).toBe("What form is this?");
  expect(face.grammar).toBe(describe("Nb", "-s---mv--i", wording()));
  expect(face.label).toBe(DODSON);
  expect(face.line!.find((p) => p.marked)!.text).toBe("Отьче");
});

test("the line is cut to three words each side, within its verse", () => {
  const words = Array.from({ length: 10 }, (_, i) => word(i));
  const show = (w: OldWord) => w.rd;
  const text = (at: number) => contextLine(words, at, show).map((p) => (p.marked ? `[${p.text}]` : p.text)).join(" ");
  expect(text(5)).toBe("… w2 w3 w4 [w5] w6 w7 w8 …");
  expect(text(1)).toBe("w0 [w1] w2 w3 w4 …");
  expect(text(9)).toBe("… w6 w7 w8 [w9]");
  expect(contextLine(words.slice(0, 3), 1, show, 1).map((p) => p.text)).toEqual(["w0", "w1", "w2"]);
});

test("a word is found in its manuscript's verse group", () => {
  const ch = { schema: 1, chapter: "MATT 6", primary: {}, manuscripts: {
    marianus: [{ refs: ["MATT 6.9"], src: ["MATT 6.9"], w: [word(1, { id: "marianus:1" })] }],
    zogr: [{ refs: ["MATT 6.8"], src: ["MATT 6.8"], w: [word(1)] },
      { refs: ["MATT 6.9", "MATT 6.10"], src: ["MATT 6.9"], w: [word(2), word(3)] }],
  } } as unknown as OldChapter;
  expect(findWord(ch, "zogr", "zogr:3")).toEqual({ words: [word(2), word(3)], at: 1, ref: "MATT 6.9" });
  expect(findWord(ch, "zogr", "marianus:1")).toBeUndefined();
  expect(findWord(ch, "psal-sin", "zogr:3")).toBeUndefined();
});

test.skipIf(!hasData)("the source says which chapter's reading it came from", () => {
  const { ch, lex, glex } = data();
  const d = { lex, glex, wd: wording(), outline: OUTLINE, chapter: ch, spelling: "reading" as const };
  const verse10 = ch.manuscripts.zogr.find((g) => g.refs[0] === "MATT 6.10")!.w[0];
  const ctx = { c: "MATT 6", t: verse10.id, ms: "zogr" } as const;
  // chapter 3 reads MATT 6:9–10; chapter 2 reads only verse 9
  expect(cardFace(wordCard(verse10.l, { ctx, from: "words", chapter: 3 }, NOW), d)!.source)
    .toBe("From Matthew 6:10, which you read in chapter 3");
  expect(cardFace(wordCard(verse10.l, { ctx, from: "check", chapter: 2 }, NOW), d)!.source).toBe("From Matthew 6:10");
});

test.skipIf(!hasData)("a tapped card says where you tapped it", () => {
  const { ch, lex, glex } = data();
  const verse10 = ch.manuscripts.zogr.find((g) => g.refs[0] === "MATT 6.10")!.w[0];
  const card = cardForTap(verse10, "MATT 6", "zogr", lex, () => false, NOW)!;
  expect(card).toMatchObject({ id: `w:${verse10.l}`, from: "tap", ctx: { c: "MATT 6", t: verse10.id, ms: "zogr" } });
  expect(card).not.toHaveProperty("chapter");
  const face = cardFace(card, { lex, glex, wd: wording(), outline: OUTLINE, chapter: ch, spelling: "reading" })!;
  expect(face.source).toBe("From Matthew 6:10, where you tapped it");
});

test.skipIf(!hasData)("a word with no line says which chapter taught it", () => {
  const { lex, glex } = data();
  const face = cardFace(wordCard(FATHER, { from: "words", chapter: 5 }, NOW), { lex, glex, wd: wording(), outline: OUTLINE,
    spelling: "reading" })!;
  expect(face.line).toBeUndefined();
  expect(face.source).toBe("Taught in chapter 5");
});

test.skipIf(!hasData)("a word card's meaning is the Greek its word usually translates", () => {
  const { lex, glex } = data();
  const fact = lemmaMeaning(FATHER, lex, glex)!;
  expect(fact).toMatchObject({ lemma: "πατήρ", how: "usually" });
  expect(fact.brief).toBeTruthy();
  const face = cardFace(wordCard(FATHER, { from: "words", chapter: 2 }, NOW), { lex, glex, wd: wording(), outline: OUTLINE,
    spelling: "reading" })!;
  expect(face.meaning.slice(0, 2)).toEqual([{ text: "Usually translates Greek " }, { text: "πατήρ", lang: "grc" }]);
  expect(face.label).toBe(DODSON);
  expect(lemmaMeaning("L0000000000", lex, glex)).toBeUndefined();
});

test("a meaning without Dodson's lexicon has no label", () => {
  const d = { lex: tiny, glex: { schema: 1, entries: {} } as GreekLexicon, wd: wording(), outline: OUTLINE, spelling: "reading" as const };
  const face = cardFace(wordCard("L0000000001", { from: "words", chapter: 2 }, NOW), d)!;
  expect(face.meaning).toEqual([{ text: "No meaning yet." }]);
  expect(face).not.toHaveProperty("label");
});

test("a tap on a name adds nothing, and a word is carded once", () => {
  expect(cardForTap(word(1, { l: "L0000000002", p: "Ne" }), "MATT 6", "zogr", tiny, () => false, NOW)).toBeUndefined();
  expect(cardForTap(word(1), "MATT 6", "zogr", tiny, (id) => id === "w:L0000000001", NOW)).toBeUndefined();
  expect(cardForTap(word(1), "MATT 6", "zogr", tiny, () => false, NOW)?.id).toBe("w:L0000000001");
  expect(cardForTap(word(1, { l: "L0000000009" }), "MATT 6", "zogr", tiny, () => false, NOW)).toBeUndefined();   // not in the dictionary
});

test.skipIf(!hasData)("a card whose word is gone from the data has no face", () => {
  const { ch, lex, glex } = data();
  const d = { lex, glex, wd: wording(), outline: OUTLINE, chapter: ch, spelling: "reading" as const };
  expect(cardFace(wordCard("L0000000000", { from: "words", chapter: 2 }, NOW), d)).toBeUndefined();
  expect(cardFace(formCard({ c: "MATT 6", t: "zogr:1", ms: "zogr" }, FATHER, { from: "check" }, NOW), d)).toBeUndefined();
  // a word card whose old word is gone keeps its face, without a line
  const gone = cardFace(wordCard(FATHER, { ctx: { c: "MATT 6", t: "zogr:1", ms: "zogr" }, from: "tap" }, NOW), d)!;
  expect(gone.line).toBeUndefined();
});

test.skipIf(!hasData)("a card whose line can't be fetched shows its word alone", () => {
  const { lex, glex } = data();
  const d = { lex, glex, wd: wording(), outline: OUTLINE, spelling: "reading" as const };
  const face = cardFace(wordCard(FATHER, { ctx: VOCATIVE, from: "words", chapter: 2 }, NOW), d)!;
  expect(face.line).toBeUndefined();
  expect(face.headword.text).toBe("отьць");
  expect(face.source).toBe("Taught in chapter 2");
  expect(cardFace(wordCard(FATHER, { ctx: VOCATIVE, from: "tap" }, NOW), d)!.source).toBe("From Matthew 6, where you tapped it");
  // a form card can't be answered without its word's grammar: it waits until its chapter can be fetched
  expect(cardFace(formCard(VOCATIVE, FATHER, { from: "check", chapter: 3 }, NOW), d)).toBeUndefined();
});

test("the review's end says how many cards couldn't be shown, and why", () => {
  expect(unshownNote(1, true)).toBe(
    "1 card couldn't be shown, as the verse it comes from isn't saved on this device yet. Connect to the internet to review it.");
  expect(unshownNote(3, true)).toBe(
    "3 cards couldn't be shown, as the verses they come from aren't saved on this device yet. Connect to the internet to review them.");
  expect(unshownNote(2, false)).toBe("2 cards couldn't be shown, as the verses they come from couldn't be loaded. Try again later.");
  expect(unshownNote(1, false)).toBe("1 card couldn't be shown, as the verse it comes from couldn't be loaded. Try again later.");
});

test.skipIf(!hasData)("a word card shows our meaning once it is shown", () => {
  const { ch, lex, glex } = data();
  const ai = { by: "ai" as const, refs: ["a published grammar"], date: "2026-12-16", hash: "0123456789abcdef" };
  const meanings: Meanings = { schema: 1, words: { [FATHER]: { short: "father", status: "ai-checked", checked: ai } } };
  const card = wordCard(FATHER, { ctx: VOCATIVE, from: "words", chapter: 2 }, NOW);
  const face = (m?: Meanings) =>
    cardFace(card, { lex, glex, wd: wording(), outline: OUTLINE, chapter: ch, spelling: "reading", meanings: m })!;
  const ours = face(meanings);
  expect(ours.meaning).toEqual([{ text: "father" }]);
  expect(ours.label).toBe("Not yet checked by a specialist");
  expect(ours.ours).toBe(meanings.words[FATHER]);
  // a form card shows it too, with the grammar of its own word
  const form = cardFace(formCard(VOCATIVE, FATHER, { from: "check" }, NOW), { lex, glex, wd: wording(), outline: OUTLINE, chapter: ch,
    spelling: "reading", meanings });
  expect(form!.meaning).toEqual([{ text: "father" }]);
  expect(form!.grammar).toBe("noun · vocative singular");
  // without our meaning, or while it is a draft in the public build, the Greek one shows with its label
  for (const plain of [face(), face({ schema: 1, words: { [FATHER]: { short: "father", status: "draft" } } })]) {
    expect(plain.meaning.map((p) => p.text).join("")).toBe("Usually translates Greek πατήρ: father, Father, ancestor");
    expect(plain.label).toBe(DODSON);
    expect(plain.ours).toBeUndefined();
  }
});
