// The facts a word's note shows: its dictionary form, the Greek it translates, and the same word
// in the other manuscript.
import { describe, type Wording } from "./grammar";
import type { GreekLexicon, Lexicon, LexiconEntry, Manuscript, OldChapter, OldWord } from "./types";

export type Headword = { text: string; homograph?: string; settled: boolean };

// The treebank's placeholder for a dictionary form its editors haven't settled
const PLACEHOLDER = "FIXME";
export const UNSETTLED = "dictionary form not settled yet";

/** A dictionary word's headword, with its homograph number apart ("свѣтъ#1" is свѣтъ¹). */
export function headword(e: LexiconEntry | undefined): Headword {
  if (!e || e.hw === PLACEHOLDER || e.lemma.split("#")[0] === PLACEHOLDER) return { text: UNSETTLED, settled: false };
  const homograph = /#(\d+)$/.exec(e.lemma)?.[1];
  return homograph ? { text: e.hw, homograph, settled: true } : { text: e.hw, settled: true };
}

export type GreekFact = {
  form?: string;
  lemma: string;
  brief?: string;
  strongs?: string;
  grammar?: string;
  how: "linked" | "usually";
};

/** A Greek lemma as the Greek lexicon's key: without the treebank's homograph number, in NFC. */
export function greekKey(lemma: string): string {
  return lemma.split("#", 1)[0].trim().normalize("NFC");
}

function meaning(glex: GreekLexicon, lemma: string): Pick<GreekFact, "brief" | "strongs"> {
  const m = glex.entries[lemma];
  if (!m) return {};
  return m.strongs ? { brief: m.brief, strongs: m.strongs } : { brief: m.brief };
}

/**
 * The Greek behind an old word: the Greek word it is linked to, or else the Greek its dictionary
 * word usually translates. A Greek word Dodson's lexicon lacks comes without a meaning.
 */
export function greekFact(w: OldWord, ch: OldChapter, lex: Lexicon, glex: GreekLexicon, wd: Wording): GreekFact | undefined {
  const linked = w.g ? ch.greek?.[w.g] : undefined;
  if (linked) {
    const lemma = greekKey(linked.l);
    return { form: linked.f, lemma, ...meaning(glex, lemma), grammar: describe(linked.p, linked.m, wd), how: "linked" };
  }
  const usually = lex.entries[w.l]?.usually;
  if (!usually) return undefined;
  const lemma = greekKey(usually);
  return { lemma, ...meaning(glex, lemma), how: "usually" };
}

/**
 * What Interlinear prints under an old word: the Greek word it is linked to, or else the Greek its
 * dictionary word usually translates (only once the lexicon has loaded).
 */
export function interlinearGreek(w: OldWord, ch: OldChapter, lex: Lexicon | undefined): { text: string; how: "linked" | "usually" } | undefined {
  const linked = w.g ? ch.greek?.[w.g] : undefined;
  if (linked) return { text: linked.f, how: "linked" };
  const usually = lex?.entries[w.l]?.usually;
  return usually ? { text: greekKey(usually), how: "usually" } : undefined;
}

/** The word of another manuscript linked to the same Greek word, if there is one. */
export function otherManuscript(w: OldWord, ch: OldChapter, ms: Manuscript): { ms: Manuscript; word: OldWord } | undefined {
  if (!w.g) return undefined;
  for (const [other, groups] of Object.entries(ch.manuscripts)) {
    if (other === ms) continue;
    for (const g of groups) {
      const word = g.w.find((x) => x.g === w.g);
      if (word) return { ms: other as Manuscript, word };
    }
  }
  return undefined;
}
