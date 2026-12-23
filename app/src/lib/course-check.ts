// The build's check of our course content against the data. A course file names data only by id, so this makes sure
// every id is real, every passage holds the words it marks, and every form, Greek word or grammar label an exercise
// calls right is right in the data, and every one it calls wrong is wrong. It also keeps each item's status honest:
// an item says no more about its checking than its record shows. tests/unit/course-content.test.ts runs it on every
// course file, on every `npm test`.
import { fingerprint } from "../../scripts/fingerprint.mjs";
import { findWord } from "./cards";
import { CU, groupsInRange, linkTargets, parseLink, plainText, type Link } from "./course";
import { commonIds } from "./differences";
import { fold, markKey } from "./fold";
import { describe, FIELDS, type Wording } from "./grammar";
import { greekText } from "./notes";
import type {
  Catalog,
  Cited,
  CourseChapter,
  DifferenceItem,
  DifferenceNote,
  DifferencesChapter,
  DifferencesCommon,
  DifferencesIndex,
  ElisChapter,
  CourseOutline,
  Exercise,
  Grammar,
  GuideNote,
  LessonBlock,
  Lexicon,
  LinksChapter,
  Manuscript,
  Meanings,
  OldChapter,
  OldWord,
  Passage,
  Status,
  Story,
  Checked,
  TableCell,
  TableForms,
} from "./types";

/** What the check reads: the dictionary, our grammar wording, the catalog, the outline, old chapters and forms. */
export type CheckData = {
  lexicon: Lexicon;
  wording: Wording;
  catalog: Catalog;
  outline: CourseOutline;
  /** The story of the language, whose sections `story:` links name. */
  story: Story;
  chapter(c: string): OldChapter | undefined;
  /** The links between a chapter's old and today's words, which a difference names its words in. */
  links(c: string): LinksChapter | undefined;
  /** A chapter of today's text, whose words a message prints. */
  elis(c: string): ElisChapter | undefined;
  forms(lemma: string): [string, string, number][] | undefined;
  /** Whether a mark key (`markKey`) is that of any old word's `rd` or `ms`, or of any today's word's `f`. */
  attested(key: string): boolean;
};

type Field = (typeof FIELDS)[number];
type Say = (what: string) => void;

/** Whether a word's morphology has every grammar word named: {"case": "vocative"} fits "-s---mv--i". */
export function fitsGrammar(morph: string, g: Grammar, wd: Wording): boolean {
  return Object.entries(g).every(([field, word]) => {
    const at = FIELDS.indexOf(field as Field);
    return at >= 0 && wd.values[field]?.[morph[at]] === word;
  });
}

const msOf = (t: string) => t.slice(0, t.indexOf(":")) as Manuscript;
const span = (p: Pick<Passage, "c" | "from" | "to">) => (p.to === undefined || p.to === p.from ? `${p.c}:${p.from}` : `${p.c}:${p.from}–${p.to}`);
const said = (g: Grammar) => Object.values(g).join(" ");
const named = (w: OldWord) => `${w.rd} (${w.id})`;
const isEnding = (text: string) => text.trimStart().startsWith("-");

/** A piece of Slavonic in a text: a word, or a letter, an ending, a stem or a reconstruction, which are no words. */
export type SlavonicWord = { text: string; kind: "word" | "letter" | "ending" | "stem" | "reconstruction" };

// A run of Slavonic letters with its marks, and the * or - just before it and the - just after it.
// A hyphen between two runs joins them into one word; a hyphen with no letter before it makes an ending, and one with
// no letter after it makes a stem.
const RUN = `[${CU}][${CU}\\p{M}]*`;
const SLAVONIC = new RegExp(`(\\*|-)?(${RUN}(?:-${RUN})*)(-)?`, "gu");
const MARK = /\p{M}/u;

/** The Slavonic of a text read as plain text, run by run, each told from the others by what is written around it. */
export function slavonicWords(text: string): SlavonicWord[] {
  const out: SlavonicWord[] = [];
  for (const [, before, run, after] of plainText(text).matchAll(SLAVONIC)) {
    const letters = Array.from(run).filter((c) => c !== "-" && !MARK.test(c));
    if (!letters.length) continue;
    const one = letters.length === 1 || letters.join("").toLowerCase() === "оу";
    const kind = before === "*" ? "reconstruction" : before === "-" ? "ending" : after ? "stem" : one ? "letter" : "word";
    out.push({ text: run, kind });
  }
  return out;
}

/**
 * The words among these texts that are in none of the data's texts and not cited, as written, each once, in order.
 * `cited` holds the mark keys of the cited texts.
 */
export function unaccounted(texts: readonly string[], attested: (key: string) => boolean, cited: ReadonlySet<string>): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const w of texts.flatMap(slavonicWords)) {
    const key = markKey(w.text);
    if (w.kind !== "word" || !key || seen.has(key) || attested(key) || cited.has(key)) continue;
    seen.add(key);
    out.push(w.text);
  }
  return out;
}

/**
 * An exercise's texts in which Slavonic must be accounted for: every inline text, every option, the first typed
 * answer and every wrong answer. The other spellings of an answer are what learners may type, and aren't checked.
 */
function slavonicTexts(e: Exercise): string[] {
  const texts = exerciseTexts(e);
  if ("options" in e) texts.push(...e.options.map((o) => o.text));
  if (e.kind === "type") texts.push(e.answers[0], ...(e.wrong ?? []).map((w) => w.text));
  return texts;
}

/** A lesson block's texts that may hold links: its heading, paragraph, list items, table or example note. */
function blockTexts(b: LessonBlock): string[] {
  if ("h" in b) return [b.h];
  if ("p" in b) return [b.p];
  if ("ul" in b) return b.ul;
  if ("table" in b) return [...(b.table.caption ? [b.table.caption] : []), ...b.table.head, ...b.table.rows.flat()];
  return b.note ? [b.note] : [];
}

/** An exercise's texts that may hold links: its prompt and every explanation. */
function exerciseTexts(e: Exercise): string[] {
  const texts = [e.prompt];
  if ("why" in e) texts.push(e.why);
  if ("other" in e) texts.push(e.other);
  if ("options" in e) texts.push(...e.options.map((o) => o.why));
  if ("wrong" in e && e.wrong) texts.push(...e.wrong.map((w) => w.why));
  return texts;
}

/** Whether a reading link's chapter, verse and manuscript are in the data. */
function readable(link: Extract<Link, { kind: "read" }>, d: CheckData): boolean {
  const entry = d.catalog.chapters.find((c) => c.key === link.chapter);
  if (!entry || (link.verse !== undefined && link.verse > entry.verses)) return false;
  if (!link.ms) return true;
  if (!entry.old.includes(link.ms)) return false;
  const old = d.chapter(link.chapter);
  return link.verse === undefined || (!!old && groupsInRange(old, link.ms, link.verse).length > 0);
}

/**
 * A story section that an item names must be one the public build shows: "Drafts never appear in the public app", so an
 * item that isn't a draft (a lesson block, a story section, a difference, a common note) can't lead to a draft section.
 */
function storyDraftProblem(id: string, status: Status, d: CheckData, say: Say) {
  if (status !== "draft" && d.story.sections.some((s) => s.id === id && s.status === "draft")) {
    say(`links to the story's section ${id}, which is still a draft`);
  }
}

/**
 * The links in these texts that go nowhere: a word the lexicon lacks, a chapter outside the course, or a passage outside
 * the data; and, from an item that isn't a draft, a link to a story section that is.
 */
function linkProblems(texts: string[], d: CheckData, say: Say, status: Status) {
  for (const to of texts.flatMap(linkTargets)) {
    const link = parseLink(to);
    if (!link) say(`the link ${to} goes nowhere`);
    else if (link.kind === "word") {
      if (!Object.hasOwn(d.lexicon.entries, link.l)) say(`${link.l} isn't in the lexicon`);
    } else if (link.kind === "chapter") {
      if (!d.outline.chapters.some((c) => c.n === link.n)) say(`the link ${to} names no chapter of the course`);
    } else if (link.kind === "story") {
      if (!d.story.sections.some((s) => s.id === link.id)) say(`the link ${to} names no section of the story`);
      else storyDraftProblem(link.id, status, d, say);
    } else if (!readable(link, d)) say(`the link ${to} names a passage that isn't in the data`);
  }
}

/**
 * "A note never claims more checking than its record shows", and an item that was checked is the item that was
 * checked: its record's hash is its fingerprint.
 */
function recordProblems(it: { status: Status; checked?: Checked }, say: Say) {
  if (it.status === "checked" && it.checked?.by !== "specialist") say(`says "checked" but has no specialist's record`);
  if (it.status === "ai-checked" && it.checked?.by !== "ai") say(`says "ai-checked" but has no record of the AI check`);
  if (it.status !== "draft" && it.checked && it.checked.hash !== fingerprint(it)) {
    say("changed since it was checked: check it again, or mark it draft");
  }
}

// The checks of a lesson's blocks, which a chapter's lesson and a section of the story share.
/** Whether a dictionary word is in the lexicon; reported when it is not. */
const lemmaKnown = (d: CheckData, l: string, say: Say) => {
  const known = Object.hasOwn(d.lexicon.entries, l);
  if (!known) say(`${l} isn't in the lexicon`);
  return known;
};

/** A word of a passage, by its token id: reported when it isn't one. */
const within = (t: string, p: Pick<Passage, "c" | "from" | "to" | "ms">, old: OldChapter, words: OldWord[], say: Say): OldWord | undefined => {
  const w = words.find((x) => x.id === t);
  if (!w) say(findWord(old, p.ms, t) ? `${t} is outside ${span(p)}` : `${t} isn't a word of ${p.c} in ${p.ms}`);
  return w;
};

/** A passage's words, its marks checked; undefined when the passage isn't in the data. */
const passageOf = (d: CheckData, p: Passage, say: Say): { old: OldChapter; words: OldWord[] } | undefined => {
  const old = d.chapter(p.c);
  if (!old) return void say(`${p.c} isn't in the data`);
  const words = groupsInRange(old, p.ms, p.from, p.to).flatMap((g) => g.w);
  if (!words.length) return void say(`${span(p)} has no verses in ${p.ms}`);
  for (const t of p.mark ?? []) within(t, p, old, words, say);
  return { old, words };
};

/** Grammar words that are ours: content/grammar/wording.json's words for each position. */
const oursProblems = (d: CheckData, g: Grammar, say: Say) => {
  for (const [field, word] of Object.entries(g)) {
    if (!Object.values(d.wording.values[field] ?? {}).includes(word)) say(`"${word}" isn't one of our words for ${field}`);
  }
};

/**
 * Forms and endings a text calls right or wrong, against the attested forms of its word with its grammar: a right
 * form is one of them and a right ending ends one; a wrong form is none of them and a wrong ending ends none.
 * `where` follows the form in what is said, as a table's cell says which one it is.
 */
const attestedForms = (d: CheckData, about: { l: string; grammar?: Grammar } | undefined, say: Say) => {
  if (!about || !lemmaKnown(d, about.l, say) || !about.grammar) return undefined;
  const g = about.grammar;
  oursProblems(d, g, say);
  const forms = (d.forms(about.l) ?? []).filter(([, m]) => fitsGrammar(m, g, d.wording)).map(([s]) => ({ s, key: markKey(s) }));
  const of = `of ${d.lexicon.entries[about.l].lemma} that is ${said(g)}`;
  const match = (text: string) => {
    const key = markKey(text);
    if (!key) return undefined;
    return (isEnding(text) ? forms.find((f) => f.key.endsWith(key)) : forms.find((f) => f.key === key))?.s;
  };
  return {
    right(text: string, noun: string, where = "") {
      if (match(text) === undefined) {
        say(isEnding(text) ? `the ${noun} ${text}${where} ends no attested form ${of}` : `the ${noun} ${text}${where} isn't an attested form ${of}`);
      }
    },
    wrong(text: string, noun: string) {
      const m = match(text);
      if (m !== undefined) {
        say(isEnding(text) ? `the ${noun} ${text} ends ${m}, an attested form ${of}` : `the ${noun} ${text} is an attested form ${of}`);
      }
    },
  };
};

/**
 * A table's forms against the data. A cell's dictionary word is its column's, else its row's, else the table's; its
 * grammar is its row's and its column's together. A null row or column holds labels, not forms.
 */
const tableProblems = (d: CheckData, t: { head: string[]; rows: string[][]; forms?: TableForms }, say: Say) => {
  const spec = t.forms;
  if (!spec) return;
  if (spec.cols && spec.cols.length !== t.head.length) say(`the table's forms give ${spec.cols.length} columns for ${t.head.length}`);
  if (spec.rows && spec.rows.length !== t.rows.length) say(`the table's forms give ${spec.rows.length} rows for ${t.rows.length}`);
  const matchers = new Map<string, ReturnType<typeof attestedForms>>();
  t.rows.forEach((cells, r) => {
    const row: TableCell | null | undefined = spec.rows?.[r];
    if (row === null) return;
    cells.forEach((cell, c) => {
      const col: TableCell | null | undefined = spec.cols?.[c];
      if (col === null) return;
      const l = col?.l ?? row?.l ?? spec.l;
      const grammar = { ...row?.grammar, ...col?.grammar };
      const where = ` (row ${r + 1}, column ${c + 1})`;
      const clash = Object.keys(row?.grammar ?? {}).filter((f) => col?.grammar && f in col.grammar && row?.grammar?.[f] !== col.grammar[f]);
      if (clash.length) return say(`the table's row ${r + 1} and column ${c + 1} disagree on ${clash.join(", ")}`);
      const parts = cell.split(/, | \/ /).map((p) => p.trim()).filter((p) => markKey(p) && !p.startsWith("*"));
      if (!l || !Object.keys(grammar).length) {
        if (parts.length) say(`the table's cell${where} has no dictionary word or no grammar`);
        return;
      }
      const id = `${l} ${JSON.stringify(grammar)}`;
      if (!matchers.has(id)) matchers.set(id, attestedForms(d, { l, grammar }, say));
      for (const p of parts) matchers.get(id)?.right(p, "table's cell", where);
    });
  });
};

/** What a lesson's or a story section's blocks must be: their links go somewhere, their examples are in the data, and their tables' forms are attested. */
function blockProblems(d: CheckData, blocks: LessonBlock[], say: Say, status: Status) {
  linkProblems(blocks.flatMap(blockTexts), d, say, status);
  for (const b of blocks) {
    if ("example" in b) passageOf(d, b.example, say);
    if ("table" in b) tableProblems(d, b.table, say);
  }
}

/**
 * Every problem with a chapter file, each as "chapter 3, <item>: <what is wrong>", where the item is "file", "lesson",
 * "forms" or an exercise's id. None means the file is right as far as the data can tell.
 */
export function checkChapter(ch: CourseChapter, d: CheckData): string[] {
  const out: string[] = [];
  const at = (item: string): Say => (what) => void out.push(`chapter ${ch.n}, ${item}: ${what}`);
  const wd = d.wording;
  const items = [...ch.exercises, ...ch.check];

  const lemma = (l: string, say: Say) => lemmaKnown(d, l, say);
  const passage = (p: Passage, say: Say) => passageOf(d, p, say);
  const ours = (g: Grammar, say: Say) => oursProblems(d, g, say);
  const attested = (about: { l: string; grammar?: Grammar } | undefined, say: Say) => attestedForms(d, about, say);

  /** A word of a chapter, found by its token id in the manuscript the id names. */
  const token = (c: string, t: string, say: Say): OldWord | undefined => {
    const old = d.chapter(c);
    if (!old) return void say(`${c} isn't in the data`);
    const found = findWord(old, msOf(t), t);
    if (!found) return void say(`${t} isn't a word of ${c} in ${msOf(t)}`);
    return found.words[found.at];
  };

  const links = (texts: string[], say: Say, status: Status) => linkProblems(texts, d, say, status);
  const record = recordProblems;

  const oneRight = (options: { right?: true }[], say: Say) => {
    const right = options.filter((o) => o.right).length;
    if (right !== 1) say(`needs exactly one right option, not ${right}`);
  };

  /** The one word a passage marks, if it marks exactly one and it is one of the passage's words. */
  const marked = (p: Passage, words: OldWord[] | undefined, say: Say): OldWord | undefined => {
    const marks = p.mark ?? [];
    if (marks.length !== 1) return void say(`needs one word marked, not ${marks.length}`);
    return words?.find((w) => w.id === marks[0]);
  };

  /** The answers of a task are exactly the passage's words with its grammar: each answer has it, and no other word does. */
  const exactly = (g: Grammar, found: (OldWord | undefined)[], ids: string[], words: OldWord[], say: Say) => {
    ours(g, say);
    for (const w of found) if (w && !fitsGrammar(w.m, g, wd)) say(`the answer ${named(w)} isn't ${said(g)}`);
    for (const w of words) {
      if (!ids.includes(w.id) && fitsGrammar(w.m, g, wd)) say(`${named(w)} is ${said(g)} too, but isn't an answer`);
    }
  };

  /** A guide note: one of the chapter's readings, the only note for it, and answers that are exactly right. */
  const guide = (g: GuideNote, say: Say, first: GuideNote | undefined) => {
    record(g, say);
    links([g.text, ...(g.why ? [g.why] : [])], say, g.status);
    const same = (a: { from?: number; to?: number }) => a.from === g.from && (a.to ?? a.from) === (g.to ?? g.from);
    if (!own?.readings.some((r) => r.chapter === g.c && r.ms === g.ms && same(r))) {
      say(`the guide note for ${span(g)} isn't one of this chapter's readings`);
    }
    if (first) say(`two guide notes for ${span(g)}`);
    const shown = passage(g, say);
    if (!g.answers || !shown) return;
    const found = g.answers.map((t) => within(t, g, shown.old, shown.words, say));
    if (g.grammar) exactly(g.grammar, found, g.answers, shown.words, say);
  };

  const exercise = (e: Exercise, say: Say) => {
    record(e, say);
    links(exerciseTexts(e), say, e.status);
    const shown = e.show ? passage(e.show, say) : undefined;

    if (e.kind === "choose") {
      oneRight(e.options, say);
      const forms = attested(e.about, say);
      for (const o of e.options) {
        if (o.right) forms?.right(o.text, "right option");
        else forms?.wrong(o.text, "wrong option");
      }
    } else if (e.kind === "type") {
      const forms = attested(e.about, say);
      const [first, ...others] = e.answers;
      forms?.right(first, "answer");
      for (const a of others) if (fold(a) !== fold(first)) say(`the answer ${a} isn't another spelling of ${first}`);
      for (const w of e.wrong ?? []) forms?.wrong(w.text, "wrong answer");
    } else if (e.kind === "grammar") {
      for (const o of e.options) {
        ours(o.grammar, say);
        for (const word of Object.values(o.grammar)) {
          if (!o.text.toLowerCase().includes(word.toLowerCase())) say(`the option "${o.text}" doesn't say "${word}", which its grammar names`);
        }
      }
      const w = marked(e.show, shown?.words, say);
      oneRight(e.options, say);
      if (w) {
        for (const o of e.options) {
          const fits = fitsGrammar(w.m, o.grammar, wd);
          if (o.right && !fits) say(`the right option "${o.text}" doesn't fit ${named(w)}: ${describe(w.p, w.m, wd)}`);
          if (!o.right && fits) say(`the wrong option "${o.text}" fits ${named(w)}`);
        }
      }
    } else if (e.kind === "find") {
      const answers = shown ? e.answers.map((t) => within(t, e.show, shown.old, shown.words, say)) : [];
      for (const { t } of e.wrong ?? []) {
        if (shown) within(t, e.show, shown.old, shown.words, say);
        if (e.answers.includes(t)) say(`${t} is an answer and also listed as wrong`);
      }
      if (e.grammar && shown) exactly(e.grammar, answers, e.answers, shown.words, say);
    } else if (e.kind === "greek") {
      const w = marked(e.show, shown?.words, say);
      oneRight(e.options, say);
      const linked = w?.g ? d.chapter(e.show.c)?.greek?.[w.g] : undefined;
      if (w && !linked) say(`${named(w)} isn't linked to a Greek word`);
      if (w && linked) {
        const greek = [...new Set([linked.f.normalize("NFC"), greekText(linked.l)])];
        const is = greek.length === 1 ? `isn't ${greek[0]}` : `is neither ${greek.join(" nor ")}`;
        for (const o of e.options) {
          const right = greek.includes(o.text.normalize("NFC"));
          if (o.right && !right) say(`the right option ${o.text} ${is}, the Greek of ${named(w)}`);
          if (!o.right && right) say(`the wrong option ${o.text} is the Greek of ${named(w)}`);
        }
      }
    }

    const review = e.review;
    let joins: string | undefined; // the dictionary word a miss puts into review
    if (review && "l" in review) {
      lemma(review.l, say);
      joins = review.l;
    } else if (review) {
      const w = token(review.c, review.t, say);
      if (w && !Object.hasOwn(d.lexicon.entries, w.l)) say(`the dictionary word of ${review.t} isn't in the lexicon`);
      joins = w?.l;
    }
    // a question about a marked word reviews that word, not one that looks like it in the data
    const marks = shown?.words.filter((w) => e.show?.mark?.includes(w.id)) ?? [];
    if (joins && Object.hasOwn(d.lexicon.entries, joins) && marks.length && !marks.some((w) => w.l === joins)) {
      say(`${d.lexicon.entries[joins].lemma} (${joins}) joins review, but the passage marks ${marks.map(named).join(", ")}`);
    }
  };

  // The file: its chapter is one of the outline's, and its ids are used once.
  const own = d.outline.chapters.find((c) => c.n === ch.n);
  if (!own) at("file")(`the outline has no chapter ${ch.n}`);
  const seen = new Set<string>();
  const twice = new Set<string>();
  for (const e of items) (seen.has(e.id) ? twice : seen).add(e.id);
  for (const id of twice) at(id)("this id is used more than once");

  // The lesson: its record, its links and its examples.
  const lesson = at("lesson");
  record(ch.lesson, lesson);
  blockProblems(d, ch.lesson.blocks, lesson, ch.lesson.status);

  // The guide notes, each named by its number, as the verdicts name them
  const guides = ch.guide ?? [];
  guides.forEach((g, i) => guide(g, at(`guide:${i + 1}`), guides.slice(0, i).find((o) => o.c === g.c && o.ms === g.ms && o.from === g.from && o.to === g.to)));

  // The forms the reading adds to review: words of the chapter's reading.
  const forms = at("forms");
  for (const f of ch.forms ?? []) {
    const w = token(f.c, f.t, forms);
    const old = d.chapter(f.c);
    const read = (r: { chapter: string; from?: number; to?: number; ms: Manuscript }) =>
      r.chapter === f.c && r.ms === msOf(f.t) && !!old && groupsInRange(old, r.ms, r.from, r.to).some((g) => g.w.some((x) => x.id === f.t));
    if (w && own && !own.readings.some(read)) forms(`${f.t} is outside this chapter's reading`);
  }

  for (const e of items) exercise(e, at(e.id));

  // The Slavonic: every word is in the data's texts or cited, and every citation is needed.
  const cited: Cited[] = ch.cited ?? [];
  const citedKeys = new Set(cited.map((c) => markKey(c.text)));
  const unknown = (item: string, texts: string[]) => {
    for (const word of unaccounted(texts, d.attested, citedKeys)) {
      at(item)(`the Slavonic word ${word} is in none of the data's texts: cite it, or mark it as an ending, a stem or a reconstruction`);
    }
  };
  const lessonTexts = ch.lesson.blocks.flatMap(blockTexts);
  unknown("lesson", lessonTexts);
  const guideTexts = (g: GuideNote) => [g.text, ...(g.why ? [g.why] : [])];
  guides.forEach((g, i) => unknown(`guide:${i + 1}`, guideTexts(g)));
  for (const e of items) unknown(e.id, slavonicTexts(e));
  const used = new Set([...lessonTexts, ...guides.flatMap(guideTexts), ...items.flatMap(slavonicTexts)].flatMap(slavonicWords).filter((w) => w.kind === "word").map((w) => markKey(w.text)));
  for (const c of cited) {
    if (d.attested(markKey(c.text))) at("file")(`the cited word ${c.text} is in the data's texts`);
    else if (!used.has(markKey(c.text))) at("file")(`the cited word ${c.text} is used nowhere in this file`);
  }
  return out;
}

/** The longest a meaning's `short` may be. */
export const SHORT_MAX = 40;

/**
 * Every problem with our meanings, each as "meanings, <lemma id>: <what is wrong>" ("meanings, file" for the file's
 * citations). Each entry names a word of the lexicon, keeps its `short` short, has a record that matches it, links
 * that go somewhere, and Slavonic that the data's texts have or the file cites.
 */
export function checkMeanings(m: Meanings, d: CheckData): string[] {
  const out: string[] = [];
  const at = (item: string): Say => (what) => void out.push(`meanings, ${item}: ${what}`);
  const entries = Object.entries(m.words);
  for (const [l, e] of entries) {
    const say = at(l);
    const length = Array.from(e.short).length;
    if (length > SHORT_MAX) say(`the short meaning is ${length} characters, over ${SHORT_MAX}`);
    recordProblems(e, say);
    linkProblems(e.more ? [e.more] : [], d, say, e.status);
    if (!Object.hasOwn(d.lexicon.entries, l)) say(`${l} isn't in the lexicon`);
  }
  const cited: Cited[] = m.cited ?? [];
  const citedKeys = new Set(cited.map((c) => markKey(c.text)));
  const texts = (e: { short: string; more?: string }) => [e.short, ...(e.more ? [e.more] : [])];
  for (const [l, e] of entries) {
    for (const word of unaccounted(texts(e), d.attested, citedKeys)) {
      at(l)(`the Slavonic word ${word} is in none of the data's texts: cite it, or mark it as an ending, a stem or a reconstruction`);
    }
  }
  const used = new Set(entries.flatMap(([, e]) => texts(e).flatMap(slavonicWords)).filter((w) => w.kind === "word").map((w) => markKey(w.text)));
  for (const c of cited) {
    if (d.attested(markKey(c.text))) at("file")(`the cited word ${c.text} is in the data's texts`);
    else if (!used.has(markKey(c.text))) at("file")(`the cited word ${c.text} is used nowhere in this file`);
  }
  return out;
}

/** The ids of the story's sections, in the order the story runs. */
export const STORY_IDS = ["mission", "alphabets", "manuscripts", "sounds", "recensions", "marks", "revisions", "old-believers", "elizabeth", "today"];

/**
 * Every problem with the story of the language, each as "story, <section id>: <what is wrong>" ("story, file" for the
 * sections as a whole and the file's citations). The sections are the ten of STORY_IDS, each once and in order; each
 * has a record that matches it, links that go somewhere, examples that are in the data, and Slavonic that the data's
 * texts have or the file cites.
 */
export function checkStory(s: Story, d: CheckData): string[] {
  const out: string[] = [];
  const at = (item: string): Say => (what) => void out.push(`story, ${item}: ${what}`);
  const file = at("file");
  const ids = s.sections.map((x) => x.id);
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) at(id)("this id is used more than once");
    seen.add(id);
  }
  for (const id of STORY_IDS) if (!seen.has(id)) file(`the section ${id} is missing`);
  for (const id of seen) if (!STORY_IDS.includes(id)) file(`${id} isn't one of the story's sections`);
  const known = ids.filter((id) => STORY_IDS.includes(id));
  if (new Set(known).size === known.length && known.length === STORY_IDS.length && known.some((id, i) => id !== STORY_IDS[i])) {
    file(`the sections are out of order: they must run ${STORY_IDS.join(", ")}`);
  }

  const texts = (x: { h: string; blocks: LessonBlock[] }) => [x.h, ...x.blocks.flatMap(blockTexts)];
  // a section's links name sections of this story, which is the one `d` holds when the build checks content/story.json
  const here: CheckData = { ...d, story: s };
  for (const x of s.sections) {
    const say = at(x.id);
    recordProblems(x, say);
    linkProblems([x.h], here, say, x.status);
    blockProblems(here, x.blocks, say, x.status);
  }
  const cited: Cited[] = s.cited ?? [];
  const citedKeys = new Set(cited.map((c) => markKey(c.text)));
  for (const x of s.sections) {
    for (const word of unaccounted(texts(x), d.attested, citedKeys)) {
      at(x.id)(`the Slavonic word ${word} is in none of the data's texts: cite it, or mark it as an ending, a stem or a reconstruction`);
    }
  }
  const used = new Set(s.sections.flatMap(texts).flatMap(slavonicWords).filter((w) => w.kind === "word").map((w) => markKey(w.text)));
  for (const c of cited) {
    if (d.attested(markKey(c.text))) file(`the cited word ${c.text} is in the data's texts`);
    else if (!used.has(markKey(c.text))) file(`the cited word ${c.text} is used nowhere in this file`);
  }
  return out;
}

export type Pair = LinksChapter["units"][number]["pairs"][number];

/** Whether a pair is a difference between the old word and today's: any type but `same`. */
export const pairDiffers = (p: Pair): boolean => p.t !== "same";

/** A pair as a message names it: its old words, then its today's words, as the texts print them. */
function pairLabel(p: Pair, d: CheckData, chapter: string): string {
  const olds = new Map<string, string>();
  for (const groups of Object.values(d.chapter(chapter)?.manuscripts ?? {})) for (const g of groups) for (const w of g.w) olds.set(w.id, w.rd);
  const todays = new Map<string, string>();
  for (const u of d.elis(chapter)?.units ?? []) for (const w of u.w) todays.set(w.id, w.f);
  const words = (ids: string[], by: Map<string, string>) => ids.map((id) => by.get(id) ?? id).join(" ");
  return `${words(p.o, olds)} → ${words(p.n, todays)}`;
}

/** A story section a difference or a common note names exists, and isn't a draft unless the item is. */
function storyFieldProblems(id: string, status: Status, d: CheckData, say: Say) {
  if (!d.story.sections.some((s) => s.id === id)) say(`its story section ${id} isn't one of the story's sections`);
  else storyDraftProblem(id, status, d, say);
}

/** "2", "2 and 4" or "1, 2 and 4". */
const listed = (ns: number[]) => (ns.length < 2 ? ns.join("") : `${ns.slice(0, -1).join(", ")} and ${ns[ns.length - 1]}`);

/** The Slavonic of a set of items' texts is in the data's texts or cited, and each citation is needed: the check of the files that cite. */
function citedProblems(cited: Cited[] | undefined, texts: [string, string[]][], d: CheckData, at: (item: string) => Say) {
  const list = cited ?? [];
  const keys = new Set(list.map((c) => markKey(c.text)));
  for (const [item, ts] of texts) {
    for (const word of unaccounted(ts, d.attested, keys)) {
      at(item)(`the Slavonic word ${word} is in none of the data's texts: cite it, or mark it as an ending, a stem or a reconstruction`);
    }
  }
  const used = new Set(texts.flatMap(([, ts]) => ts.flatMap(slavonicWords)).filter((w) => w.kind === "word").map((w) => markKey(w.text)));
  for (const c of list) {
    if (d.attested(markKey(c.text))) at("file")(`the cited word ${c.text} is in the data's texts`);
    else if (!used.has(markKey(c.text))) at("file")(`the cited word ${c.text} is used nowhere in this file`);
  }
}

/** The texts of a difference's own note, or of a common note, that may hold links and Slavonic. */
const noteTexts = (n: { text: string; more?: string }) => [n.text, ...(n.more ? [n.more] : [])];

/**
 * Every problem with a chapter's differences, each as "differences MATT 6, <item>: <what is wrong>", where the item is a
 * verse ("MATT 6.9"), one of its differences ("MATT 6.9 #2") or "file". Each verse is the first verse of a unit of the
 * chapter's links, and every id of an item is a word of that unit. Every pair of the unit that differs is wholly in
 * exactly one difference, and a difference that covers a pair typed by rule has that type, itself or through the first
 * common note it names. Each item has a record that matches it, a section of the story it may link to, links that go somewhere, and
 * Slavonic that the data's texts have or the file cites.
 */
export function checkDifferences(file: DifferencesChapter, common: DifferencesCommon | undefined, d: CheckData): string[] {
  const out: string[] = [];
  const at = (item: string): Say => (what) => void out.push(`differences ${file.chapter}, ${item}: ${what}`);
  const links = d.links(file.chapter);
  if (!links) at("file")(`${file.chapter} has no links to give the differences their words`);
  const noteOf = (id: string): DifferenceNote | undefined => (common && Object.hasOwn(common.notes, id) ? common.notes[id] : undefined);
  const typeOf = (it: DifferenceItem) => ("is" in it ? noteOf(commonIds(it)[0])?.t : it.t);

  for (const [key, items] of Object.entries(file.verses)) {
    const unit = links?.units.find((u) => u.refs[0] === key);
    if (links && !unit) at(key)("isn't the first verse of a unit of the chapter's links");
    const pairs = unit?.pairs ?? [];
    const todays = new Set(pairs.flatMap((p) => p.n));
    const olds = new Set(pairs.flatMap((p) => p.o));
    const covers = (it: DifferenceItem, p: Pair) => p.n.every((id) => it.n.includes(id)) && p.o.every((id) => it.o.includes(id));
    const touches = (it: DifferenceItem, p: Pair) => p.n.some((id) => it.n.includes(id)) || p.o.some((id) => it.o.includes(id));

    items.forEach((it, i) => {
      const say = at(`${key} #${i + 1}`);
      recordProblems(it, say);
      if (!it.n.length && !it.o.length) say("holds no words");
      if ("is" in it) {
        for (const id of commonIds(it)) if (!noteOf(id)) say(`the common note ${id} doesn't exist`);
      } else {
        linkProblems(noteTexts(it), d, say, it.status);
        storyFieldProblems(it.story, it.status, d, say);
      }
      if (!unit) return;
      for (const id of it.n) if (!todays.has(id)) say(`${id} isn't a word of this unit`);
      for (const id of it.o) if (!olds.has(id)) say(`${id} isn't a word of this unit`);
      for (const p of pairs) {
        if (!touches(it, p)) continue;
        const label = pairLabel(p, d, file.chapter);
        if (!pairDiffers(p)) say(`holds the pair ${label}, the same word in both texts, which has no difference`);
        else if (!covers(it, p)) say(`holds only part of the pair ${label}`);
        else {
          const t = typeOf(it);
          if (p.by === "rule" && t && t !== p.t) say(`is typed ${t}, but covers the pair ${label}, which is ${p.t} by rule`);
        }
      }
    });

    for (const p of pairs) {
      if (!pairDiffers(p)) continue;
      const held = items.flatMap((it, i) => (touches(it, p) ? [{ at: i + 1, whole: covers(it, p) }] : []));
      const whole = held.filter((h) => h.whole).map((h) => h.at);
      if (!held.length) at(key)(`the pair ${pairLabel(p, d, file.chapter)} is in no difference`);
      else if (whole.length > 1) at(key)(`the pair ${pairLabel(p, d, file.chapter)} is in differences ${listed(whole)}`);
    }
  }

  const texts: [string, string[]][] = Object.entries(file.verses).flatMap(([key, items]) =>
    items.flatMap((it, i): [string, string[]][] => ("is" in it ? [] : [[`${key} #${i + 1}`, noteTexts(it)]])),
  );
  citedProblems(file.cited, texts, d, at);
  return out;
}

/**
 * Every problem with the common notes, each as "differences common, <id>: <what is wrong>" ("file" for the file's
 * citations). Each has a record that matches it, a section of the story it may link to, links that go somewhere,
 * Slavonic that the data's texts have or the file cites, and is used by an item of `files`.
 */
export function checkCommon(common: DifferencesCommon, d: CheckData, files: readonly DifferencesChapter[]): string[] {
  const out: string[] = [];
  const at = (item: string): Say => (what) => void out.push(`differences common, ${item}: ${what}`);
  const used = new Set(files.flatMap((f) => Object.values(f.verses).flat()).flatMap(commonIds));
  for (const [id, note] of Object.entries(common.notes)) {
    const say = at(id);
    recordProblems(note, say);
    linkProblems(noteTexts(note), d, say, note.status);
    storyFieldProblems(note.story, note.status, d, say);
  }
  citedProblems(common.cited, Object.entries(common.notes).map(([id, n]) => [id, noteTexts(n)]), d, at);
  for (const id of Object.keys(common.notes)) if (!used.has(id)) at(id)("no difference uses this note");
  return out;
}

/** Every problem with the index: each chapter it lists has a file, and each chapter with a file is listed. */
export function checkDifferencesIndex(index: DifferencesIndex, files: readonly string[]): string[] {
  const at = (chapter: string) => (what: string) => `differences index, ${chapter}: ${what}`;
  return [
    ...index.chapters.filter((c) => !files.includes(c)).map((c) => at(c)("is listed, but has no file")),
    ...files.filter((c) => !index.chapters.includes(c)).map((c) => at(c)("has a file, but isn't listed")),
  ];
}
