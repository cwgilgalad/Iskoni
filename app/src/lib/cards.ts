// Review cards. A word card asks what a dictionary word means; a form card asks what form a word in a
// line is. Each shows the line where the learner met the word, with the word marked, when that word's
// chapter can be fetched. Making cards, and what each card shows.
import { describe, type Wording } from "./grammar";
import { glossFor, shownMeaning } from "./meanings";
import { greekFact, greekKey, greekMeaning, greekText, headword, type GreekFact, type Headword, type Part } from "./notes";
import type { CardContext, From, StoredCard } from "./progress";
import { chapterLabel, refLabel } from "./refs";
import { blankState } from "./schedule";
import { oldShown } from "./shown";
import type { CourseOutline, CourseWord, GreekLexicon, Lexicon, Manuscript, MeaningEntry, Meanings, OldChapter, OldWord, OutlineChapter } from "./types";

/** The part of speech of names, which are never carded. */
const NAME = "Ne";

const optional = <K extends string, V>(key: K, value: V | undefined) =>
  (value === undefined ? {} : { [key]: value }) as Partial<Record<K, V>>;

/** A card asking what a dictionary word means: "w:<lemma id>". */
export function wordCard(lemma: string, o: { ctx?: CardContext; from: From; chapter?: number }, now: number): StoredCard {
  return { id: `w:${lemma}`, kind: "w", lemma, ...optional("ctx", o.ctx), from: o.from, ...optional("chapter", o.chapter),
    added: now, ...blankState(now) };
}

/** The card a word a chapter teaches makes: it remembers the line of the chapter's reading where the word first comes. */
export function courseWordCard(w: CourseWord, n: number, from: From, now: number): StoredCard {
  const ctx = w.c && w.t ? { ctx: { c: w.c, t: w.t, ms: w.t.slice(0, w.t.indexOf(":")) as Manuscript } } : {};
  return wordCard(w.l, { ...ctx, from, chapter: n }, now);
}

/** A card asking what form a word in its line is: "f:<token id>". */
export function formCard(ctx: CardContext, lemma: string, o: { from: From; chapter?: number }, now: number): StoredCard {
  return { id: `f:${ctx.t}`, kind: "f", lemma, ctx, from: o.from, ...optional("chapter", o.chapter), added: now,
    ...blankState(now) };
}

/** The card a tapped word adds: its dictionary word, remembering the line. None for a name, a word already
 * carded, or a word the dictionary lacks. */
export function cardForTap(w: OldWord, c: string, ms: Manuscript, lex: Lexicon, has: (id: string) => boolean,
  now: number): StoredCard | undefined {
  const e = lex.entries[w.l];
  if (!e || w.p === NAME || e.p === NAME || has(`w:${w.l}`)) return undefined;
  return wordCard(w.l, { ctx: { c, t: w.id, ms }, from: "tap" }, now);
}

/** The Greek a dictionary word usually translates, with Dodson's meaning. */
export function lemmaMeaning(lemma: string, lex: Lexicon, glex: GreekLexicon): GreekFact | undefined {
  const usually = lex.entries[lemma]?.usually;
  return usually ? { lemma: greekText(usually), ...greekMeaning(glex, greekKey(usually)), how: "usually" } : undefined;
}

/** A word of a manuscript: its verse group's words, its place among them, and the group's first canonical verse. */
export function findWord(ch: OldChapter, ms: Manuscript, t: string): { words: OldWord[]; at: number; ref: string } | undefined {
  for (const g of ch.manuscripts[ms] ?? []) {
    const at = g.w.findIndex((w) => w.id === t);
    if (at >= 0) return { words: g.w, at, ref: g.refs[0] ?? ch.chapter };
  }
  return undefined;
}

/** The words around the one at `at`, up to `span` on each side within its verse group, with "…" where it is cut. */
export function contextLine(words: OldWord[], at: number, show: (w: OldWord) => string, span = 3): { text: string; marked: boolean }[] {
  const from = Math.max(0, at - span);
  const to = Math.min(words.length, at + span + 1);
  const line = words.slice(from, to).map((w, i) => ({ text: show(w), marked: from + i === at }));
  return [...(from > 0 ? [{ text: "…", marked: false }] : []), ...line, ...(to < words.length ? [{ text: "…", marked: false }] : [])];
}

export type Face = {
  ask: string;
  headword: Headword;
  line?: { text: string; marked: boolean }[];
  meaning: Part[];
  /** The meaning's source and status, where it has one: Dodson's lexicon, not yet checked, or what our check says. */
  label?: string;
  /** Our meaning, when it is the one shown. */
  ours?: MeaningEntry;
  grammar?: string;
  source: string;
};

/**
 * What a card shows, or nothing when it can't be shown: its word is gone from the dictionary, or a form card's word
 * is gone from its chapter or its chapter wasn't given (it can't be answered without its word's grammar). A word card
 * whose chapter wasn't given shows its word alone, without a line. Our meaning of the word, once it is shown, replaces
 * the Greek one.
 */
export function cardFace(card: StoredCard, d: { lex: Lexicon; glex: GreekLexicon; wd: Wording; outline: CourseOutline;
  chapter?: OldChapter; spelling: "reading" | "manuscript"; meanings?: Meanings }): Face | undefined {
  const entry = d.lex.entries[card.lemma];
  if (!entry) return undefined;
  const found = card.ctx && d.chapter ? findWord(d.chapter, card.ctx.ms, card.ctx.t) : undefined;
  const at = found && found.words[found.at].l === card.lemma ? found : undefined;   // a rebuild may give it another word
  const w = at?.words[at.at];
  if (card.kind === "f" && !w) return undefined;
  const meaning = card.kind === "f" && w && d.chapter ? greekFact(w, d.chapter, d.lex, d.glex, d.wd)
    : lemmaMeaning(card.lemma, d.lex, d.glex);
  const gloss = glossFor(shownMeaning(d.meanings, card.lemma), meaning);
  const face: Face = {
    ask: card.kind === "f" ? "What form is this?" : "What does it mean?",
    headword: headword(entry),
    meaning: gloss.parts,
    source: sourceOf(card, at?.ref, d.outline),
  };
  if (gloss.label) face.label = gloss.label;
  if (gloss.ours) face.ours = gloss.ours;
  if (at) face.line = contextLine(at.words, at.at, (x) => oldShown(x, d.spelling));
  if (card.kind === "f" && w) face.grammar = describe(w.p, w.m, d.wd);
  return face;
}

/** Why the review's end left out `n` cards: the verses they come from couldn't be loaded, as when they aren't saved on
 * this device (`offline`). */
export function unshownNote(n: number, offline: boolean): string {
  const one = n === 1;
  const cards = `${n} card${one ? "" : "s"} couldn't be shown, as the ${one ? "verse it comes from" : "verses they come from"}`;
  return offline
    ? `${cards} ${one ? "isn't" : "aren't"} saved on this device yet. Connect to the internet to review ${one ? "it" : "them"}.`
    : `${cards} couldn't be loaded. Try again later.`;
}

function inReading(ref: string, chapter: OutlineChapter | undefined): boolean {
  const m = /^(.+)\.([0-9]+)$/.exec(ref);
  if (!m || !chapter) return false;
  const v = Number(m[2]);
  return chapter.readings.some((r) => r.chapter === m[1] && (r.from === undefined || (v >= r.from && v <= (r.to ?? r.from))));
}

/** Where the card's word came from: the verse, and which chapter's reading or tap; without a line, its chapter. */
function sourceOf(card: StoredCard, ref: string | undefined, outline: CourseOutline): string {
  if (ref) {
    const where = `From ${refLabel(ref)}`;
    if (card.chapter !== undefined && inReading(ref, outline.chapters.find((c) => c.n === card.chapter))) {
      return `${where}, which you read in chapter ${card.chapter}`;
    }
    return card.from === "tap" ? `${where}, where you tapped it` : where;
  }
  if (card.chapter !== undefined) return `Taught in chapter ${card.chapter}`;
  if (card.ctx) return `From ${chapterLabel({ key: card.ctx.c })}${card.from === "tap" ? ", where you tapped it" : ""}`;
  return "";
}
