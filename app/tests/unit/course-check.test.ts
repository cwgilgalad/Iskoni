// The build's check of our course content against the data: every token and word id, every form an exercise calls
// right or wrong, and every grammar label. Synthetic chapters against the real data (Matthew 6:9–10 in Zographensis).
import { expect, test } from "vitest";
import { fingerprint } from "../../scripts/fingerprint.mjs";
import { checkChapter, checkCommon, checkDifferences, checkDifferencesIndex, checkMeanings, checkStory, fitsGrammar, slavonicWords, STORY_IDS, unaccounted, type CheckData } from "../../src/lib/course-check";
import type { CourseChapter, DifferencesChapter, DifferencesCommon, Meanings, Story } from "../../src/lib/types";
import { checkData } from "./check-data";
import { hasData, wording } from "./helpers";

const FATHER = "L18ab257755"; // отьць
const LORD = "Lab8811847c"; // господь
const OUR = "Ld9ea5f9060"; // нашь
const VOCATIVE = { case: "vocative", number: "singular" };
const ai = { by: "ai", refs: ["a published grammar"], date: "2026-12-15", hash: "0000000000000000" };
const verse9 = (mark?: string[]) => ({ c: "MATT 6", from: 9, ms: "zogr", ...(mark ? { mark } : {}) });

/** Chapter 3 with one item of each kind, every one of them right. */
const clean = (): any => ({
  schema: 1,
  n: 3,
  cited: [{ text: "господе", why: "the o-stem vocative, a mistake the exercise teaches against" }],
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

/** Every record's hash set to its item's fingerprint, as `mark-checked` leaves them. */
function stamp(ch: any): any {
  for (const it of [ch.lesson, ...(ch.guide ?? []), ...ch.exercises, ...ch.check]) if (it.checked) it.checked = { ...it.checked, hash: fingerprint(it) };
  return ch;
}

const item = (ch: any, id: string) => [...ch.exercises, ...ch.check].find((e: { id: string }) => e.id === id);
/** The problems with a chapter whose records, whatever was edited, match their items. */
const problems = (ch: any) => checkChapter(stamp(ch) as CourseChapter, checkData());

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

test.skipIf(!hasData)("an item puts into review a word its passage marks", () => {
  const ch = clean();
  item(ch, "check-form").review = { l: LORD };
  expect(problems(ch)).toEqual([`chapter 3, check-form: господь (${LORD}) joins review, but the passage marks Отьче (zogr:3523813)`]);
  item(ch, "check-form").review = { c: "MATT 6", t: "zogr:3523814" };
  expect(problems(ch)).toEqual([`chapter 3, check-form: нашь (${OUR}) joins review, but the passage marks Отьче (zogr:3523813)`]);
  item(ch, "check-form").review = { l: FATHER };
  expect(problems(ch)).toEqual([]);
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

test.skipIf(!hasData)("an item changed after its check is reported", () => {
  const ch = stamp(clean());
  expect(checkChapter(ch, checkData())).toEqual([]);
  item(ch, "vocative-of-lord").prompt = "The vocative of господь, please?";
  ch.lesson.blocks[0].h = "Calling on the Father";
  expect(checkChapter(ch, checkData())).toEqual([
    "chapter 3, lesson: changed since it was checked: check it again, or mark it draft",
    "chapter 3, vocative-of-lord: changed since it was checked: check it again, or mark it draft",
  ]);
  item(ch, "vocative-of-lord").status = "draft";
  delete item(ch, "vocative-of-lord").checked;
  ch.lesson.status = "draft";
  delete ch.lesson.checked;
  expect(checkChapter(ch, checkData())).toEqual([]);
});

test("the Slavonic words of a text are told from its letters, endings, stems and reconstructions", () => {
  const kinds = (t: string) => slavonicWords(t).map((w) => `${w.kind}:${w.text}`);
  expect(kinds("Отьче нашь, ст҃и́тсѧ, the ending -е, the stem ст҃-, the letter ѫ, *дѹша")).toEqual([
    "word:Отьче", "word:нашь", "word:ст҃и́тсѧ", "ending:е", "stem:ст҃", "letter:ѫ", "reconstruction:дѹша",
  ]);
  expect(kinds("the letters оу and ѡ̑ and the **bold** [отьць](word:L18ab257755)")).toEqual(["letter:оу", "letter:ѡ̑", "word:отьць"]);
  expect(kinds("Greek πάτερ and English only")).toEqual([]);
});

test.skipIf(!hasData)("words the data lacks are listed once, in order, unless cited", () => {
  const d = checkData();
  const none = new Set<string>();
  expect(unaccounted(["Отьче кракозѧбра", "ѫ -е *дѹша ст҃-", "а кракозѧбра ѿ҄ѣзъ"], d.attested, none)).toEqual(["кракозѧбра", "ѿ҄ѣзъ"]);
  expect(unaccounted(["Отьче кракозѧбра ѿ҄ѣзъ"], d.attested, new Set(["кракозѧбра"]))).toEqual(["ѿ҄ѣзъ"]);
});

test.skipIf(!hasData)("a lesson's Slavonic words are found in the data's texts, cited, or marked", () => {
  const ch = clean();
  ch.lesson.blocks.push({ p: "Отьче нашь, ст҃и́тсѧ, the ending -е, the stem ст҃-, the letter ѫ, *дѹша" });
  expect(problems(ch)).toEqual([]);
  ch.lesson.blocks.push({ p: "кракозѧбра" });
  expect(problems(ch)).toEqual([
    "chapter 3, lesson: the Slavonic word кракозѧбра is in none of the data's texts: cite it, or mark it as an ending, a stem or a reconstruction",
  ]);
  ch.cited.push({ text: "кракозѧбра", why: "an invented word, for the example" });
  expect(problems(ch)).toEqual([]);
});

test.skipIf(!hasData)("every inline text, option and answer is read for Slavonic words", () => {
  const ch = clean();
  item(ch, "vocative-of-lord").prompt = "The vocative of кракозѧбра?";
  item(ch, "type-father").wrong[0].text = "дрѹгозѧбра";
  item(ch, "type-father").answers.push("отьчѣ"); // another spelling, which learners may type: not checked
  ch.lesson.blocks.push({ table: { caption: "съвѧзъ", head: ["a"], rows: [["б"]] } });
  expect(problems(ch)).toEqual([
    "chapter 3, lesson: the Slavonic word съвѧзъ is in none of the data's texts: cite it, or mark it as an ending, a stem or a reconstruction",
    "chapter 3, vocative-of-lord: the Slavonic word кракозѧбра is in none of the data's texts: cite it, or mark it as an ending, a stem or a reconstruction",
    "chapter 3, type-father: the Slavonic word дрѹгозѧбра is in none of the data's texts: cite it, or mark it as an ending, a stem or a reconstruction",
  ]);
});

test.skipIf(!hasData)("a cited word the data's texts have, or one the file never uses, is reported", () => {
  const ch = clean();
  ch.cited.push({ text: "Отьче", why: "no need" }, { text: "фрьтъ", why: "the name of the letter ф" });
  expect(problems(ch)).toEqual([
    "chapter 3, file: the cited word Отьче is in the data's texts",
    "chapter 3, file: the cited word фрьтъ is used nowhere in this file",
  ]);
});

/** Chapter 3's lesson with a table of the forms of отьць. */
function withTable(): any {
  const ch = clean();
  ch.lesson.blocks.push({
    table: {
      head: ["", "Singular"],
      rows: [["Nominative", "отьць"], ["Vocative", "отьче"]],
      forms: {
        l: FATHER,
        rows: [{ grammar: { case: "nominative" } }, { grammar: { case: "vocative" } }],
        cols: [null, { grammar: { number: "singular" } }],
      },
    },
  });
  return ch;
}

test.skipIf(!hasData)("a table of forms is checked cell by cell against the attested forms", () => {
  expect(problems(withTable())).toEqual([]);

  const swapped = withTable();
  swapped.lesson.blocks[3].table.rows[1][1] = "отьць";
  expect(problems(swapped)).toEqual([
    "chapter 3, lesson: the table's cell отьць (row 2, column 2) isn't an attested form of отьць that is vocative singular",
  ]);

  const ending = withTable();
  ending.lesson.blocks[3].table.rows[1][1] = "-е, -а";
  expect(problems(ending)).toEqual([
    "chapter 3, lesson: the table's cell -а (row 2, column 2) ends no attested form of отьць that is vocative singular",
  ]);

  const many = withTable();
  many.lesson.blocks[3].table.rows[1][1] = "отьче / *отьчь";
  expect(problems(many)).toEqual([]);
});

test.skipIf(!hasData)("a table's forms need a dictionary word and grammar, and as many columns as the head", () => {
  const lost = withTable();
  const forms = lost.lesson.blocks[3].table.forms;
  delete forms.l;
  forms.rows[0] = { l: FATHER, grammar: { case: "nominative" } };
  expect(problems(lost)).toEqual(["chapter 3, lesson: the table's cell (row 2, column 2) has no dictionary word or no grammar"]);

  const bare = withTable();
  bare.lesson.blocks[3].table.forms = { l: FATHER, rows: [{}, {}], cols: [null, {}] };
  expect(problems(bare)).toEqual([
    "chapter 3, lesson: the table's cell (row 1, column 2) has no dictionary word or no grammar",
    "chapter 3, lesson: the table's cell (row 2, column 2) has no dictionary word or no grammar",
  ]);

  const wide = withTable();
  wide.lesson.blocks[3].table.forms.cols.push(null);
  expect(problems(wide)).toEqual(["chapter 3, lesson: the table's forms give 3 columns for 2"]);
});

test.skipIf(!hasData)("Slavonic options and answers are checked even with no dictionary word to ask about", () => {
  const ch = clean();
  ch.check.push({ id: "check-unasked", kind: "choose", status: "draft", prompt: "Which?", review: { l: FATHER },
                  options: [{ text: "кракозѧбра", right: true, why: "invented" }, { text: "Отьче", why: "real" }] });
  expect(problems(ch)).toEqual([
    "chapter 3, check-unasked: the Slavonic word кракозѧбра is in none of the data's texts: cite it, or mark it as an ending, a stem or a reconstruction",
  ]);
});

test("a hyphen inside a word joins its parts, and one at a word's edge makes an ending or a stem", () => {
  const kinds = (t: string) => slavonicWords(t).map((w) => `${w.kind}:${w.text}`);
  expect(kinds("Отьч-е and Отьче-нашь, -е, ст҃-, (-а) and съ-отьць-")).toEqual([
    "word:Отьч-е", "word:Отьче-нашь", "ending:е", "stem:ст҃", "ending:а", "stem:съ-отьць",
  ]);
});

test.skipIf(!hasData)("a hyphen inside a word doesn't hide it from the data check", () => {
  const ch = clean();
  ch.lesson.blocks.push({ p: "Отьч-е is Отьче with a hyphen, and the ending -е and the stem ст҃- are no words." });
  expect(problems(ch)).toEqual([]);
  ch.lesson.blocks.push({ p: "Отьче-нашь" });
  expect(problems(ch)).toEqual([
    "chapter 3, lesson: the Slavonic word Отьче-нашь is in none of the data's texts: cite it, or mark it as an ending, a stem or a reconstruction",
  ]);
});

test.skipIf(!hasData)("a table whose row and column grammars disagree is reported", () => {
  const ch = withTable();
  const forms = ch.lesson.blocks[3].table.forms;
  forms.cols[1] = { grammar: { number: "singular", case: "nominative" } };
  expect(problems(ch)).toEqual([
    "chapter 3, lesson: the table's row 2 and column 2 disagree on case",
  ]);
});

const NASH = "zogr:3523814";
const guideNote = (): any => ({
  c: "MATT 6", from: 9, to: 10, ms: "zogr", status: "ai-checked", checked: ai,
  text: "Who is called on in these verses? Tap the words that call.",
  answers: ["zogr:3523813", NASH], grammar: { case: "vocative" }, why: "Both call on the Father: *Отьче нашь*.",
});

test.skipIf(!hasData)("a guide note is one of the chapter's readings, and its answers are exactly the words with its grammar", () => {
  const ch = clean();
  ch.guide = [guideNote()];
  expect(problems(ch)).toEqual([]);

  const other = clean();
  other.guide = [{ ...guideNote(), to: 9 }];
  expect(problems(other)).toContain("chapter 3, guide:1: the guide note for MATT 6:9 isn't one of this chapter's readings");

  const missing = clean();
  missing.guide = [{ ...guideNote(), answers: ["zogr:3523813"] }];
  expect(problems(missing)).toEqual([`chapter 3, guide:1: нашь (${NASH}) is vocative too, but isn't an answer`]);

  const wrong = clean();
  wrong.guide = [{ ...guideNote(), answers: ["zogr:3523813", NASH, "zogr:3523815"] }];
  expect(problems(wrong)).toEqual(["chapter 3, guide:1: the answer иже (zogr:3523815) isn't vocative"]);

  const outside = clean();
  outside.guide = [{ ...guideNote(), answers: ["zogr:3523813", NASH, "zogr:3523838"] }];
  expect(problems(outside)).toContain("chapter 3, guide:1: zogr:3523838 is outside MATT 6:9–10");
});

test.skipIf(!hasData)("two guide notes for one passage, and a guide note's record, links and Slavonic are reported", () => {
  const ch = clean();
  ch.guide = [guideNote(), { ...guideNote(), answers: undefined, grammar: undefined, why: undefined }];
  expect(problems(ch)).toEqual(["chapter 3, guide:2: two guide notes for MATT 6:9–10"]);

  const bad = clean();
  bad.guide = [{ ...guideNote(), text: "See [it](word:L0000000000): господе and фрьтъ.", status: "checked" }];
  expect(problems(bad)).toEqual([
    `chapter 3, guide:1: says "checked" but has no specialist's record`,
    "chapter 3, guide:1: L0000000000 isn't in the lexicon",
    "chapter 3, guide:1: the Slavonic word фрьтъ is in none of the data's texts: cite it, or mark it as an ending, a stem or a reconstruction",
  ]);

  const stale = clean();
  stale.guide = [guideNote()];
  const text = stamp(stale);
  text.guide[0].why = "Changed afterwards: *Отьче нашь*.";
  expect(checkChapter(text as CourseChapter, checkData())).toEqual(["chapter 3, guide:1: changed since it was checked: check it again, or mark it draft"]);
});

/** A file of meanings with one right entry, its record matching it. */
const meaningsFile = (): any => {
  const entry: any = { short: "father", more: "Of a human father, and of God: *Отьче нашь*. See [отьць](word:L18ab257755).", status: "draft" };
  entry.status = "ai-checked";
  entry.checked = { ...ai, hash: fingerprint(entry) };
  return { schema: 1, words: { [FATHER]: entry } };
};
/** The problems with a file of meanings whose records, whatever was edited, match their entries. */
const meaningProblems = (m: any) => {
  for (const e of Object.values<any>(m.words)) if (e.checked) e.checked = { ...e.checked, hash: fingerprint(e) };
  return checkMeanings(m as Meanings, checkData());
};

test.skipIf(!hasData)("a meaning names a word of the lexicon, and its record matches it", () => {
  expect(meaningProblems(meaningsFile())).toEqual([]);

  // an unknown lemma, a short meaning over 40 characters, links that go nowhere
  const bad = meaningsFile();
  bad.words.L0000000000 = { short: "x", status: "draft" };
  bad.words[FATHER].short = "a very long meaning, more than forty characters";
  bad.words[FATHER].more = "See [a](word:L0000000000) and [b](read:MATT.99) and [c](chapter:31).";
  expect(meaningProblems(bad)).toEqual([
    `meanings, ${FATHER}: the short meaning is 47 characters, over 40`,
    `meanings, ${FATHER}: L0000000000 isn't in the lexicon`,
    `meanings, ${FATHER}: the link read:MATT.99 names a passage that isn't in the data`,
    `meanings, ${FATHER}: the link chapter:31 names no chapter of the course`,
    "meanings, L0000000000: L0000000000 isn't in the lexicon",
  ]);

  // an entry edited after it was checked, and records that claim more than they show
  const edited = meaningsFile();
  edited.words[FATHER].short = "dad";
  expect(checkMeanings(edited, checkData())).toEqual([`meanings, ${FATHER}: changed since it was checked: check it again, or mark it draft`]);
  const claims = meaningsFile();
  claims.words[FATHER].status = "checked";
  expect(meaningProblems(claims)).toEqual([`meanings, ${FATHER}: says "checked" but has no specialist's record`]);
});

test.skipIf(!hasData)("a meaning's Slavonic is in the data's texts or cited", () => {
  const m = meaningsFile();
  m.words[FATHER].more = "Not *отьчьникъ*, nor the ending -ъ, nor *отьцьскъ*.";
  expect(meaningProblems(m)).toEqual([
    `meanings, ${FATHER}: the Slavonic word отьчьникъ is in none of the data's texts: cite it, or mark it as an ending, a stem or a reconstruction`,
    `meanings, ${FATHER}: the Slavonic word отьцьскъ is in none of the data's texts: cite it, or mark it as an ending, a stem or a reconstruction`,
  ]);
  m.cited = [{ text: "отьчьникъ", why: "an abstract noun a learner may expect" }, { text: "отьцьскъ", why: "the adjective" }];
  expect(meaningProblems(m)).toEqual([]);
  // a citation the file doesn't use, or one the data's texts have, is reported
  m.cited.push({ text: "отьчьскꙑи", why: "unused" }, { text: "Отьче", why: "already in the data" });
  expect(meaningProblems(m)).toEqual([
    "meanings, file: the cited word отьчьскꙑи is used nowhere in this file",
    "meanings, file: the cited word Отьче is in the data's texts",
  ]);
});

/** The check's data with every section of the story shown, as when the story has been checked. */
const storyShown = (): CheckData => {
  const d = checkData();
  return { ...d, story: { ...d.story, sections: d.story.sections.map((x) => ({ ...x, status: "ai-checked" as const })) } };
};

/** The check's data with every section of the story a draft and its record gone, whatever the file's statuses. */
const storyDrafts = (): CheckData => {
  const d = checkData();
  const sections = d.story.sections.map((x) => {
    const draft = { ...x, status: "draft" as const };
    delete draft.checked;
    return draft;
  });
  return { ...d, story: { ...d.story, sections } };
};

test.skipIf(!hasData)("a story link names one of the story's sections", () => {
  const ch = clean();
  ch.lesson.blocks.push({ ul: ["[the sounds](story:sounds)", "[nothing](story:nowhere)", "[bad](story:Sounds)"] });
  item(ch, "vocative-of-lord").options[1].why = "See [the marks](story:marks) and [the rest](story:later).";
  expect(checkChapter(stamp(ch) as CourseChapter, storyShown())).toEqual([
    "chapter 3, lesson: the link story:nowhere names no section of the story",
    "chapter 3, lesson: the link story:Sounds goes nowhere",
    "chapter 3, vocative-of-lord: the link story:later names no section of the story",
  ]);
});

test.skipIf(!hasData)("an item that isn't a draft doesn't link to a story section that is still a draft", () => {
  // the story made all drafts: the public build hides drafts, so the link would lead nowhere
  const drafts = storyDrafts();
  const ch = clean();
  ch.lesson.blocks.push({ p: "See [the sounds](story:sounds)." });
  item(ch, "vocative-of-lord").options[1].why = "See [the marks](story:marks).";
  expect(checkChapter(stamp(ch) as CourseChapter, drafts)).toEqual([
    "chapter 3, lesson: links to the story's section sounds, which is still a draft",
    "chapter 3, vocative-of-lord: links to the story's section marks, which is still a draft",
  ]);
  // a draft item may link to one; so may any item once the section is shown
  ch.lesson.status = "draft";
  delete ch.lesson.checked;
  item(ch, "vocative-of-lord").status = "draft";
  delete item(ch, "vocative-of-lord").checked;
  expect(checkChapter(stamp(ch) as CourseChapter, drafts)).toEqual([]);
  const shown = clean();
  shown.lesson.blocks.push({ p: "See [the sounds](story:sounds)." });
  expect(checkChapter(stamp(shown) as CourseChapter, storyShown())).toEqual([]);
  // a story section, once it isn't a draft, can't link to one either
  const story = storyFile();
  story.sections[1].blocks.push({ p: "Back to [the mission](story:mission)." });
  story.sections[1].status = "ai-checked";
  story.sections[1].checked = { ...ai, hash: fingerprint(story.sections[1]) };
  expect(checkStory(story, checkData())).toEqual(["story, alphabets: links to the story's section mission, which is still a draft"]);
});

/** A story with its ten sections in order, each a draft. */
const storyFile = (): any => ({
  schema: 1,
  title: "The story of the language",
  sections: STORY_IDS.map((id) => ({ id, h: `Section ${id}`, blocks: [{ p: `What ${id} will cover.` }], status: "draft" })),
});
/** The problems with a story whose records, whatever was edited, match their sections. */
const storyProblems = (s: any) => {
  for (const sec of s.sections) if (sec.checked) sec.checked = { ...sec.checked, hash: fingerprint(sec) };
  return checkStory(s as Story, checkData());
};

test.skipIf(!hasData)("the story has its ten sections in order", () => {
  expect(STORY_IDS).toEqual(["mission", "alphabets", "manuscripts", "sounds", "recensions", "marks", "revisions", "old-believers", "elizabeth", "today"]);
  expect(storyProblems(storyFile())).toEqual([]);

  const missing = storyFile();
  missing.sections.splice(3, 1);
  expect(storyProblems(missing)).toEqual(["story, file: the section sounds is missing"]);

  const extra = storyFile();
  extra.sections.push({ id: "epilogue", h: "Epilogue", blocks: [{ p: "More." }], status: "draft" });
  expect(storyProblems(extra)).toEqual(["story, file: epilogue isn't one of the story's sections"]);

  const twice = storyFile();
  twice.sections[2] = { ...twice.sections[1] };
  expect(storyProblems(twice)).toEqual(["story, alphabets: this id is used more than once", "story, file: the section manuscripts is missing"]);

  const order = storyFile();
  [order.sections[0], order.sections[1]] = [order.sections[1], order.sections[0]];
  expect(storyProblems(order)).toEqual([`story, file: the sections are out of order: they must run ${STORY_IDS.join(", ")}`]);
});

test.skipIf(!hasData)("a story section's record, links, examples and Slavonic are checked", () => {
  const s = storyFile();
  s.sections[0].blocks.push({ p: "See [a](word:L0000000000), [b](story:nowhere) and [c](chapter:31)." }, { example: { c: "MATT 99", from: 1, ms: "zogr" } });
  expect(storyProblems(s)).toEqual([
    "story, mission: L0000000000 isn't in the lexicon",
    "story, mission: the link story:nowhere names no section of the story",
    "story, mission: the link chapter:31 names no chapter of the course",
    "story, mission: MATT 99 isn't in the data",
  ]);

  // a section edited after its check, and one that claims more than its record shows
  const checked = storyFile();
  checked.sections[1].status = "ai-checked";
  checked.sections[1].checked = { ...ai, hash: fingerprint(checked.sections[1]) };
  expect(checkStory(checked, checkData())).toEqual([]);
  checked.sections[1].h = "Changed afterwards";
  expect(checkStory(checked, checkData())).toEqual(["story, alphabets: changed since it was checked: check it again, or mark it draft"]);
  const claims = storyFile();
  claims.sections[2].status = "checked";
  expect(storyProblems(claims)).toEqual(['story, manuscripts: says "checked" but has no specialist\'s record']);

  // Slavonic the data's texts lack must be cited, and a citation must be needed
  const slavonic = storyFile();
  slavonic.sections[3].blocks.push({ p: "The word *отьчьникъ* is not in the data." });
  expect(storyProblems(slavonic)).toEqual([
    "story, sounds: the Slavonic word отьчьникъ is in none of the data's texts: cite it, or mark it as an ending, a stem or a reconstruction",
  ]);
  slavonic.cited = [{ text: "отьчьникъ", why: "a made-up example" }, { text: "Отьче", why: "already attested" }, { text: "фрьтъ", why: "unused" }];
  expect(storyProblems(slavonic)).toEqual([
    "story, file: the cited word Отьче is in the data's texts",
    "story, file: the cited word фрьтъ is used nowhere in this file",
  ]);
});

test.skipIf(!hasData)("a story table's forms are checked against the data", () => {
  const lesson = withTable().lesson.blocks[3];
  const s = storyFile();
  s.sections[3].blocks.push(structuredClone(lesson));
  expect(storyProblems(s)).toEqual([]);
  s.sections[3].blocks[1].table.rows[1][1] = "отьць";
  s.sections[3].blocks[1].table.forms.l = "L0000000000";
  expect(storyProblems(s)).toEqual(["story, sounds: L0000000000 isn't in the lexicon", "story, sounds: L0000000000 isn't in the lexicon"]); // once per row's grammar, as for a lesson
  s.sections[3].blocks[1].table.forms.l = FATHER;
  const swapped = withTable();
  swapped.lesson.blocks[3].table.rows[1][1] = "отьць";
  const [lessonSays] = problems(swapped);
  expect(storyProblems(s)).toEqual([lessonSays.replace("chapter 3, lesson:", "story, sounds:")]);
});

// Differences, against Matthew 6:9's real links: its pairs are today's words 1 to 14, and the ones that differ are word 1
// (words), 5, 6, 10 and 12 (sound) and 2, 3, 4, 7, 8, 13 and 14 (marks).
const UNIT = (): any => checkData().links("MATT 6")!.units.find((u) => u.refs[0] === "MATT 6.9");
const W = (...ns: number[]) => ns.map((n) => `MATT.6.9:${n}`);
/** The old words the pairs of today's words `ns` hold, so that a difference of them holds every word of its pairs. */
const oldOf = (...ns: number[]) => UNIT().pairs.filter((p: any) => p.n.some((id: string) => W(...ns).includes(id))).flatMap((p: any) => p.o);
const diff = (t: string, ns: number[], more: object = {}): any => ({ n: W(...ns), o: oldOf(...ns), t, text: `The ${t} changed.`, story: "sounds", status: "draft", ...more });
const SOUND = [5, 6, 10, 12];
const MARKS = [2, 3, 4, 7, 8, 13, 14];

/** Matthew 6:9's differences, each pair that differs in one of three differences, all drafts. */
const diffFile = (): any => ({
  schema: 1,
  chapter: "MATT 6",
  verses: { "MATT 6.9": [diff("words", [1]), diff("sound", SOUND), diff("marks", MARKS)] },
});
const commonFile = (): any => ({ schema: 1, notes: { accents: { t: "marks", text: "Accents came later.", story: "marks", status: "draft" } } });
/** The problems with differences whose records, whatever was edited, match their items. */
const diffProblems = (f: any, c: any = commonFile(), d: CheckData = checkData()) => {
  for (const items of Object.values<any[]>(f.verses)) for (const it of items) if (it.checked) it.checked = { ...it.checked, hash: fingerprint(it) };
  for (const note of Object.values<any>(c?.notes ?? {})) if (note.checked) note.checked = { ...note.checked, hash: fingerprint(note) };
  return checkDifferences(f as DifferencesChapter, c as DifferencesCommon, d);
};

test.skipIf(!hasData)("every pair that differs is in exactly one difference", () => {
  expect(diffProblems(diffFile())).toEqual([]);

  // a pair in no difference, named by its old and today's words
  const missing = diffFile();
  missing.verses["MATT 6.9"].splice(0, 1);
  expect(diffProblems(missing)).toEqual(["differences MATT 6, MATT 6.9: the pair тако → Си́це is in no difference"]);

  // a pair in two differences, which are named by their places in the file
  const twice = diffFile();
  twice.verses["MATT 6.9"].push(diff("sound", [6]));
  expect(diffProblems(twice)).toEqual(["differences MATT 6, MATT 6.9: the pair нашь → на́шъ is in differences 2 and 4"]);

  // a difference that holds part of a pair, a word of another verse, a pair that doesn't differ, and nothing
  const bad = diffFile();
  bad.verses["MATT 6.9"][1].o.pop(); // the second old word of the pair ст҃итъ сѧ
  bad.verses["MATT 6.9"][0].n.push("MATT.6.10:1");
  bad.verses["MATT 6.9"][0].o.push("zogr:1");
  bad.verses["MATT 6.9"][2].n.push(...W(9));
  bad.verses["MATT 6.9"][2].o.push(...oldOf(9));
  bad.verses["MATT 6.9"].push({ n: [], o: [], t: "text", text: "Nothing.", story: "sounds", status: "draft" });
  expect(diffProblems(bad)).toEqual([
    "differences MATT 6, MATT 6.9 #1: MATT.6.10:1 isn't a word of this unit",
    "differences MATT 6, MATT 6.9 #1: zogr:1 isn't a word of this unit",
    "differences MATT 6, MATT 6.9 #2: holds only part of the pair свѧтитъ сѧ → ст҃и́тсѧ",
    "differences MATT 6, MATT 6.9 #3: holds the pair на → на, the same word in both texts, which has no difference",
    "differences MATT 6, MATT 6.9 #4: holds no words",
  ]);

  // a verse that isn't the first of a unit of the links
  const lost = diffFile();
  lost.verses["MATT 6.99"] = [diff("words", [1])];
  expect(diffProblems(lost)).toEqual(["differences MATT 6, MATT 6.99: isn't the first verse of a unit of the chapter's links"]);
});

test.skipIf(!hasData)("a difference keeps the type its pairs have by rule", () => {
  // the verse's links, with every pair's type given by rule or by hand, whichever the data has now
  const typed = (by: "rule" | "hand") => {
    const links = structuredClone(checkData().links("MATT 6")!);
    for (const p of links.units.flatMap((u) => u.pairs)) p.by = by;
    return { ...checkData(), links: () => links };
  };
  // pairs 5, 6, 10 and 12 are sound changes, and 2, 3, 4, 7, 8, 13 and 14 are marks
  const wrong = diffFile();
  wrong.verses["MATT 6.9"][1].t = "forms";
  wrong.verses["MATT 6.9"][2] = { n: W(...MARKS), o: oldOf(...MARKS), is: "accents", status: "draft" };
  const common = commonFile();
  common.notes.accents.t = "sound";
  const out = diffProblems(wrong, common, typed("rule"));
  expect(out).toHaveLength(4 + 7);
  expect(out[0]).toBe("differences MATT 6, MATT 6.9 #2: is typed forms, but covers the pair Отьче → ѻ҆́ч҃е, which is sound by rule");
  expect(out.at(-1)).toMatch(/^differences MATT 6, MATT 6.9 #3: is typed sound, but covers the pair .*, which is marks by rule$/);
  // the type a common note gives is the one that counts, and it is right here
  expect(diffProblems(diffFile(), commonFile(), typed("rule"))).toEqual([]);
  const through = diffFile();
  through.verses["MATT 6.9"][2] = { n: W(...MARKS), o: oldOf(...MARKS), is: "accents", status: "draft" };
  expect(diffProblems(through, commonFile(), typed("rule"))).toEqual([]);
  // of several notes, the first gives the type
  const several = { schema: 1, notes: { ...commonFile().notes, jers: { t: "sound", text: "The weak vowels changed.", story: "sounds", status: "draft" } } };
  through.verses["MATT 6.9"][2].is = ["accents", "jers"];
  expect(diffProblems(through, several, typed("rule"))).toEqual([]);
  through.verses["MATT 6.9"][2].is = ["jers", "accents"];
  expect(diffProblems(through, several, typed("rule"))).toHaveLength(7);
  expect(diffProblems(through, several, typed("rule"))[0]).toMatch(/^differences MATT 6, MATT 6.9 #3: is typed sound, but covers the pair .*, which is marks by rule$/);
  // a pair a hand typed isn't held to its type by this rule: it is the writer's to type
  expect(diffProblems(wrong, common, typed("hand"))).toEqual([]);
});

test.skipIf(!hasData)("a difference links to a section of the story", () => {
  const bad = diffFile();
  bad.verses["MATT 6.9"][0].story = "nowhere";
  bad.verses["MATT 6.9"][1].text = "See [the marks](story:later) and [chapter 31](chapter:31).";
  expect(diffProblems(bad)).toEqual([
    "differences MATT 6, MATT 6.9 #1: its story section nowhere isn't one of the story's sections",
    "differences MATT 6, MATT 6.9 #2: the link story:later names no section of the story",
    "differences MATT 6, MATT 6.9 #2: the link chapter:31 names no chapter of the course",
  ]);

  // a difference that isn't a draft can't name a section that is (here, with the story made all drafts): the public
  // build hides it
  const checked = diffFile();
  checked.verses["MATT 6.9"][0].status = "ai-checked";
  checked.verses["MATT 6.9"][0].checked = ai;
  checked.verses["MATT 6.9"][1].more = "See [the marks](story:marks).";
  expect(diffProblems(checked, commonFile(), storyDrafts())).toEqual(["differences MATT 6, MATT 6.9 #1: links to the story's section sounds, which is still a draft"]);
  // but may once the section is shown
  expect(diffProblems(checked, commonFile(), storyShown())).toEqual([]);
  // and a common note is held to the same
  const common = commonFile();
  common.notes.accents.status = "ai-checked";
  common.notes.accents.checked = { ...ai, hash: fingerprint(common.notes.accents) };
  expect(checkCommon(common, storyDrafts(), [])).toEqual(["differences common, accents: links to the story's section marks, which is still a draft", "differences common, accents: no difference uses this note"]);
});

test.skipIf(!hasData)("a difference's record, Slavonic and common note are checked", () => {
  const edited = diffFile();
  edited.verses["MATT 6.9"][0].status = "ai-checked";
  edited.verses["MATT 6.9"][0].checked = ai;
  expect(checkDifferences(edited, commonFile(), storyShown())).toEqual(["differences MATT 6, MATT 6.9 #1: changed since it was checked: check it again, or mark it draft"]);
  const claims = diffFile();
  claims.verses["MATT 6.9"][2].status = "checked";
  expect(diffProblems(claims, commonFile(), storyShown())).toEqual(["differences MATT 6, MATT 6.9 #3: says \"checked\" but has no specialist's record"]);

  // a common note that doesn't exist, and words nowhere in the data's texts
  const slavonic = diffFile();
  slavonic.verses["MATT 6.9"][0].text = "The word *отьчьникъ* is not in the data.";
  slavonic.verses["MATT 6.9"][2] = { n: W(...MARKS), o: oldOf(...MARKS), is: "nowhere", status: "draft" };
  expect(diffProblems(slavonic)).toEqual([
    "differences MATT 6, MATT 6.9 #3: the common note nowhere doesn't exist",
    "differences MATT 6, MATT 6.9 #1: the Slavonic word отьчьникъ is in none of the data's texts: cite it, or mark it as an ending, a stem or a reconstruction",
  ]);
  slavonic.cited = [{ text: "отьчьникъ", why: "a made-up example" }, { text: "Отьче", why: "already attested" }, { text: "фрьтъ", why: "unused" }];
  expect(diffProblems(slavonic)).toEqual([
    "differences MATT 6, MATT 6.9 #3: the common note nowhere doesn't exist",
    "differences MATT 6, file: the cited word Отьче is in the data's texts",
    "differences MATT 6, file: the cited word фрьтъ is used nowhere in this file",
  ]);

  // each note of several that doesn't exist is named
  const several = diffFile();
  several.verses["MATT 6.9"][2] = { n: W(...MARKS), o: oldOf(...MARKS), is: ["nowhere", "accents", "neither"], status: "draft" };
  expect(diffProblems(several)).toEqual([
    "differences MATT 6, MATT 6.9 #3: the common note nowhere doesn't exist",
    "differences MATT 6, MATT 6.9 #3: the common note neither doesn't exist",
  ]);

  // a chapter whose links aren't in the data can't be checked
  const none = diffFile();
  none.chapter = "MATT 1";
  expect(diffProblems(none)).toEqual(["differences MATT 1, file: MATT 1 has no links to give the differences their words"]);
});

test.skipIf(!hasData)("the common notes' records, links and Slavonic are checked, and each is used", () => {
  const files = [diffFile()];
  files[0].verses["MATT 6.9"][2] = { n: W(...MARKS), o: oldOf(...MARKS), is: "accents", status: "draft" };
  expect(checkCommon(commonFile(), checkData(), files)).toEqual([]);
  expect(checkCommon(commonFile(), checkData(), [diffFile()])).toEqual(["differences common, accents: no difference uses this note"]);
  // a note named only with others is used
  const several = structuredClone(files);
  several[0].verses["MATT 6.9"][2].is = ["jers", "accents"];
  expect(checkCommon(commonFile(), checkData(), several)).toEqual([]);
  const bad = commonFile();
  bad.notes.accents.story = "nowhere";
  bad.notes.accents.more = "See [x](word:L0000000000) and *отьчьникъ*.";
  bad.notes.other = { t: "forms", text: "Fine.", story: "marks", status: "checked" };
  expect(checkCommon(bad, storyShown(), files)).toEqual([
    "differences common, accents: L0000000000 isn't in the lexicon",
    "differences common, accents: its story section nowhere isn't one of the story's sections",
    "differences common, other: says \"checked\" but has no specialist's record",
    "differences common, accents: the Slavonic word отьчьникъ is in none of the data's texts: cite it, or mark it as an ending, a stem or a reconstruction",
    "differences common, other: no difference uses this note",
  ]);
});

test("the index lists exactly the chapters with differences", () => {
  expect(checkDifferencesIndex({ schema: 1, chapters: [] }, [])).toEqual([]);
  expect(checkDifferencesIndex({ schema: 1, chapters: ["MATT 6", "JOHN 1"] }, ["MATT 6", "JOHN 1"])).toEqual([]);
  expect(checkDifferencesIndex({ schema: 1, chapters: ["MATT 6", "JOHN 1"] }, ["MATT 6", "MARK 1"])).toEqual([
    "differences index, JOHN 1: is listed, but has no file",
    "differences index, MARK 1: has a file, but isn't listed",
  ]);
});
