// The build's check of our course content against the data: every token and word id, every form an exercise calls
// right or wrong, and every grammar label. Synthetic chapters against the real data (Matthew 6:9–10 in Zographensis).
import { expect, test } from "vitest";
import { checkChapter, fitsGrammar } from "../../src/lib/course-check";
import type { CourseChapter } from "../../src/lib/types";
import { checkData } from "./check-data";
import { hasData, wording } from "./helpers";

const FATHER = "L18ab257755"; // отьць
const LORD = "Lab8811847c"; // господь
const VOCATIVE = { case: "vocative", number: "singular" };
const ai = { by: "ai", refs: ["a published grammar"], date: "2026-12-15" };
const verse9 = (mark?: string[]) => ({ c: "MATT 6", from: 9, ms: "zogr", ...(mark ? { mark } : {}) });

/** Chapter 3 with one item of each kind, every one of them right. */
const clean = (): any => ({
  schema: 1,
  n: 3,
  lesson: {
    status: "ai-checked",
    checked: ai,
    blocks: [
      { h: "Calling on God" },
      { p: "Отьче calls on the Father: see [отьць](word:L18ab257755), [Matthew 6:9](read:MATT.6.9@zogr) and [chapter 4](chapter:4)." },
      { example: verse9(["zogr:3523813", "zogr:3523814"]), note: "**Отьче нашь**" },
    ],
  },
  forms: [{ c: "MATT 6", t: "zogr:3523813" }, { c: "MATT 6", t: "zogr:3523837" }],
  exercises: [
    { id: "vocative-of-lord", kind: "choose", status: "ai-checked", checked: ai, prompt: "The vocative of господь?",
      about: { l: LORD, grammar: VOCATIVE },
      options: [{ text: "господи", right: true, why: "a u-stem" }, { text: "господе", why: "an o-stem's ending" },
                { text: "господь", why: "the nominative" }] },
    { id: "ending-of-lord", kind: "choose", status: "ai-checked", checked: ai, prompt: "Its ending?",
      about: { l: LORD, grammar: VOCATIVE },
      options: [{ text: "-и", right: true, why: "a u-stem" }, { text: "-е", why: "an o-stem's ending" }] },
    { id: "type-father", kind: "type", status: "ai-checked", checked: ai, prompt: "Type the vocative of отьць.",
      about: { l: FATHER, grammar: VOCATIVE },
      answers: ["отьче", "отче"], why: "ц becomes ч before -е", wrong: [{ text: "отьць", why: "the nominative" }], other: "Look again." },
    { id: "form-of-father", kind: "grammar", status: "ai-checked", checked: ai, prompt: "What form is it?", show: verse9(["zogr:3523813"]),
      options: [{ text: "vocative singular", grammar: VOCATIVE, right: true, why: "it calls" },
                { text: "nominative singular", grammar: { case: "nominative", number: "singular" }, why: "that is отьць" }] },
    { id: "find-vocatives", kind: "find", status: "ai-checked", checked: ai, prompt: "Find both vocatives.",
      show: { c: "MATT 6", from: 9, to: 10, ms: "zogr" }, answers: ["zogr:3523813", "zogr:3523814"], grammar: { case: "vocative" },
      why: "Отьче нашь", wrong: [{ t: "zogr:3523815", why: "иже: who" }], other: "Not that one." },
    { id: "greek-of-father", kind: "greek", status: "ai-checked", checked: ai, prompt: "Which Greek word?", show: verse9(["zogr:3523813"]),
      options: [{ text: "πάτερ", right: true, why: "the vocative of πατήρ" }, { text: "πατρός", why: "the genitive" }] },
    { id: "translate-verse", kind: "translate", status: "ai-checked", checked: ai, prompt: "Translate.", show: verse9(),
      model: "Our Father, who art in heaven", why: "иже еси: who art" },
  ],
  check: [
    { id: "check-father", kind: "choose", status: "ai-checked", checked: ai, prompt: "Which calls?",
      options: [{ text: "Отьче", right: true, why: "the vocative" }, { text: "Отьць", why: "the nominative" }], review: { l: FATHER } },
    { id: "check-form", kind: "grammar", status: "ai-checked", checked: ai, prompt: "What form?", show: verse9(["zogr:3523813"]),
      options: [{ text: "vocative", grammar: { case: "vocative" }, right: true, why: "it calls" },
                { text: "dative", grammar: { case: "dative" }, why: "no" }],
      review: { c: "MATT 6", t: "zogr:3523813" } },
  ],
});

const item = (ch: any, id: string) => [...ch.exercises, ...ch.check].find((e: { id: string }) => e.id === id);
const problems = (ch: any) => checkChapter(ch as CourseChapter, checkData());

test.skipIf(!hasData)("a clean chapter has no problems", () => {
  expect(problems(clean())).toEqual([]);
});

test.skipIf(!hasData)("an unknown token or word id is reported", () => {
  const ch = clean();
  ch.lesson.blocks.push({ example: verse9(["zogr:1"]) }, { example: { c: "MATT 99", from: 1, ms: "zogr" } });
  ch.forms.push({ c: "MATT 6", t: "zogr:3523838" }, { c: "MATT 6", t: "marianus:1" });
  item(ch, "vocative-of-lord").about.l = "L0000000000";
  item(ch, "translate-verse").show = { c: "MATT 6", from: 40, ms: "zogr" };
  item(ch, "check-father").review = { l: "L0000000000" };
  item(ch, "check-form").review = { c: "MATT 6", t: "zogr:1" };
  const found = problems(ch);
  expect(found).toContain("chapter 3, lesson: zogr:1 isn't a word of MATT 6 in zogr");
  expect(found).toContain("chapter 3, lesson: MATT 99 isn't in the data");
  expect(found).toContain("chapter 3, forms: zogr:3523838 is outside this chapter's reading");
  expect(found).toContain("chapter 3, forms: marianus:1 isn't a word of MATT 6 in marianus");
  expect(found).toContain("chapter 3, vocative-of-lord: L0000000000 isn't in the lexicon");
  expect(found).toContain("chapter 3, translate-verse: MATT 6:40 has no verses in zogr");
  expect(found).toContain("chapter 3, check-father: L0000000000 isn't in the lexicon");
  expect(found).toContain("chapter 3, check-form: zogr:1 isn't a word of MATT 6 in zogr");
  expect(found).toHaveLength(8);
});

test.skipIf(!hasData)("a lesson link must go somewhere", () => {
  const ch = clean();
  ch.lesson.blocks.push({ ul: ["[a](word:L0000000000)", "[b](read:MATT.99)", "[c](read:MATT.6.99@zogr)", "[d](read:MATT.1.1@zogr)",
                               "[e](chapter:31)", "[f](wrd:L18ab257755)"] });
  item(ch, "vocative-of-lord").options[1].why = "See [here](word:L0000000001).";
  expect(problems(ch)).toEqual([
    "chapter 3, lesson: L0000000000 isn't in the lexicon",
    "chapter 3, lesson: the link read:MATT.99 names a passage that isn't in the data",
    "chapter 3, lesson: the link read:MATT.6.99@zogr names a passage that isn't in the data",
    "chapter 3, lesson: the link read:MATT.1.1@zogr names a passage that isn't in the data",
    "chapter 3, lesson: the link chapter:31 names no chapter of the course",
    "chapter 3, lesson: the link wrd:L18ab257755 goes nowhere",
    "chapter 3, vocative-of-lord: L0000000001 isn't in the lexicon",
  ]);
});

test.skipIf(!hasData)("a grammar label that doesn't fit the word is reported", () => {
  const wd = wording();
  expect(fitsGrammar("-s---mv--i", VOCATIVE, wd)).toBe(true);
  expect(fitsGrammar("-s---mv--i", { gender: "masculine" }, wd)).toBe(true);
  expect(fitsGrammar("-s---mv--i", { case: "nominative" }, wd)).toBe(false);
  expect(fitsGrammar("-s---mv--i", { case: "vocativ" }, wd)).toBe(false);
  expect(fitsGrammar("-s---mv--i", { mood: "vocative" }, wd)).toBe(false);

  const ch = clean();
  const form = item(ch, "form-of-father");
  form.options = [
    { text: "nominative singular", grammar: { case: "nominative", number: "singular" }, right: true, why: "calls" },
    { text: "vocative singular", grammar: VOCATIVE, why: "it doesn't" },
    { text: "vocative", grammar: { case: "vocativ" }, why: "a typo" },
    { text: "the vocative", grammar: { case: "vocative", number: "plural" }, why: "says less than its grammar" },
  ];
  expect(problems(ch)).toEqual([
    "chapter 3, form-of-father: \"vocativ\" isn't one of our words for case",
    "chapter 3, form-of-father: the option \"the vocative\" doesn't say \"plural\", which its grammar names",
    "chapter 3, form-of-father: the right option \"nominative singular\" doesn't fit Отьче (zogr:3523813): noun · vocative singular",
    "chapter 3, form-of-father: the wrong option \"vocative singular\" fits Отьче (zogr:3523813)",
  ]);
});

test.skipIf(!hasData)("a grammar exercise needs one word marked", () => {
  const ch = clean();
  item(ch, "form-of-father").show = verse9(["zogr:3523813", "zogr:3523814"]);
  item(ch, "check-form").show = verse9();
  expect(problems(ch)).toEqual([
    "chapter 3, form-of-father: needs one word marked, not 2",
    "chapter 3, check-form: needs one word marked, not 0",
  ]);
});

test.skipIf(!hasData)("a find exercise that misses a word that fits is reported", () => {
  const ch = clean();
  const find = item(ch, "find-vocatives");
  find.answers = ["zogr:3523813", "zogr:3523815", "zogr:3523838"];
  find.wrong = [{ t: "zogr:3523813", why: "it is an answer" }];
  expect(problems(ch)).toEqual([
    "chapter 3, find-vocatives: zogr:3523838 is outside MATT 6:9–10",
    "chapter 3, find-vocatives: zogr:3523813 is an answer and also listed as wrong",
    "chapter 3, find-vocatives: the answer иже (zogr:3523815) isn't vocative",
    "chapter 3, find-vocatives: нашь (zogr:3523814) is vocative too, but isn't an answer",
  ]);
});

test.skipIf(!hasData)("a choose exercise needs exactly one right option", () => {
  const two = clean();
  item(two, "vocative-of-lord").options[1].right = true;
  expect(problems(two)).toContain("chapter 3, vocative-of-lord: needs exactly one right option, not 2");
  const none = clean();
  delete item(none, "check-father").options[0].right;
  expect(problems(none)).toEqual(["chapter 3, check-father: needs exactly one right option, not 0"]);
});

test.skipIf(!hasData)("a typed form must be attested with the grammar it asks for", () => {
  const ch = clean();
  item(ch, "type-father").answers = ["отьце"];
  item(ch, "vocative-of-lord").options[0].text = "господе";
  item(ch, "vocative-of-lord").options[1].text = "господи";
  item(ch, "vocative-of-lord").options[1].why = "swapped";
  expect(problems(ch)).toContain("chapter 3, type-father: the answer отьце isn't an attested form of отьць that is vocative singular");
  expect(problems(ch)).toContain("chapter 3, vocative-of-lord: the right option господе isn't an attested form of господь that is vocative singular");

  const spelling = clean();
  item(spelling, "type-father").answers = ["отьче", "отьца"];
  expect(problems(spelling)).toEqual(["chapter 3, type-father: the answer отьца isn't another spelling of отьче"]);

  const ending = clean();
  item(ending, "type-father").about = { l: LORD, grammar: VOCATIVE };
  item(ending, "type-father").answers = ["-е"];
  item(ending, "ending-of-lord").options = [{ text: "-е", right: true, why: "swapped" }, { text: "-ъ", why: "no" }];
  expect(problems(ending)).toEqual([
    "chapter 3, ending-of-lord: the right option -е ends no attested form of господь that is vocative singular",
    "chapter 3, type-father: the answer -е ends no attested form of господь that is vocative singular",
  ]);
});

test.skipIf(!hasData)("a wrong option that is in fact a right form is reported", () => {
  const ch = clean();
  item(ch, "vocative-of-lord").options[2].text = "Господи";
  item(ch, "ending-of-lord").options[1].text = "-ди";
  item(ch, "type-father").wrong = [{ text: "Отьче", why: "capitalised" }];
  expect(problems(ch)).toEqual([
    "chapter 3, vocative-of-lord: the wrong option Господи is an attested form of господь that is vocative singular",
    "chapter 3, ending-of-lord: the wrong option -ди ends господи, an attested form of господь that is vocative singular",
    "chapter 3, type-father: the wrong answer Отьче is an attested form of отьць that is vocative singular",
  ]);
});

test.skipIf(!hasData)("a Greek option marked right must be the word's Greek", () => {
  const ch = clean();
  item(ch, "greek-of-father").options = [{ text: "πατρός", right: true, why: "swapped" }, { text: "πάτερ", why: "swapped" },
                                          { text: "πατήρ", why: "the lemma" }];
  expect(problems(ch)).toEqual([
    "chapter 3, greek-of-father: the right option πατρός is neither πάτερ nor πατήρ, the Greek of Отьче (zogr:3523813)",
    "chapter 3, greek-of-father: the wrong option πάτερ is the Greek of Отьче (zogr:3523813)",
    "chapter 3, greek-of-father: the wrong option πατήρ is the Greek of Отьче (zogr:3523813)",
  ]);

  const unlinked = clean();
  item(unlinked, "greek-of-father").show = verse9(["zogr:3523812"]);
  expect(problems(unlinked)).toEqual(["chapter 3, greek-of-father: вꙑ (zogr:3523812) isn't linked to a Greek word"]);
});

test.skipIf(!hasData)("an item says no more about its checking than its record shows", () => {
  const ch = clean();
  delete ch.lesson.checked;
  item(ch, "type-father").status = "checked";
  item(ch, "greek-of-father").status = "checked";
  item(ch, "greek-of-father").checked = { by: "specialist", name: "A. Specialist", refs: ["a grammar"], date: "2026-12-15" };
  item(ch, "translate-verse").status = "draft";
  delete item(ch, "translate-verse").checked;
  expect(problems(ch)).toEqual([
    "chapter 3, lesson: says \"ai-checked\" but has no record of the AI check",
    "chapter 3, type-father: says \"checked\" but has no specialist's record",
  ]);
});

test.skipIf(!hasData)("ids are used once, and the chapter is one of the course's", () => {
  const ch = clean();
  item(ch, "check-father").id = "vocative-of-lord";
  expect(problems(ch)).toEqual(["chapter 3, vocative-of-lord: this id is used more than once"]);
  const lost = clean();
  lost.n = 31;
  lost.forms = [];
  expect(problems(lost)).toEqual(["chapter 31, file: the outline has no chapter 31"]);
});
