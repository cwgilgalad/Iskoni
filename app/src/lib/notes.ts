// The facts a word's note shows: its dictionary form, the Greek it translates, and the same word
// in the other manuscript.
import { describe, type Wording } from "./grammar";
import type { GreekLexicon, Lexicon, LexiconEntry, Manuscript, OldChapter, OldGroup, OldWord } from "./types";

export type Headword = { text: string; homograph?: string; settled: boolean };

// The treebank's placeholder for a dictionary form its editors haven't settled
const PLACEHOLDER = "FIXME";
export const UNSETTLED = "dictionary form not settled yet";
/** The label of a meaning from Dodson's lexicon, on word notes and review cards. */
export const DODSON = "Dodson's Greek–English lexicon, not yet checked";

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

/**
 * A Greek lemma as the Greek lexicon's key, in NFC: a first homograph's number is dropped
 * (εἰμί#1 is εἰμί), and a later one keeps it, as it is another word (δέω#2, "I beg", is not δέω,
 * "I bind"). The pipeline keys the lexicon the same way.
 */
export function greekKey(lemma: string): string {
  const [word, n = ""] = lemma.trim().normalize("NFC").split("#", 2);
  return n === "" || n === "1" ? word : `${word}#${n}`;
}

/** A Greek lemma as a reader sees it: without the treebank's homograph number, in NFC. */
export function greekText(lemma: string): string {
  return lemma.split("#", 1)[0].trim().normalize("NFC");
}

/** Dodson's meaning of a Greek lemma, keyed as greekKey gives it, if the lexicon has one. */
export function greekMeaning(glex: GreekLexicon, lemma: string): Pick<GreekFact, "brief" | "strongs"> {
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
    return { form: linked.f, lemma: greekText(linked.l), ...greekMeaning(glex, greekKey(linked.l)), grammar: describe(linked.p, linked.m, wd), how: "linked" };
  }
  const usually = lex.entries[w.l]?.usually;
  if (!usually) return undefined;
  return { lemma: greekText(usually), ...greekMeaning(glex, greekKey(usually)), how: "usually" };
}

/**
 * What Interlinear prints under an old word: the Greek word it is linked to, or else the Greek its
 * dictionary word usually translates (only once the lexicon has loaded).
 */
export function interlinearGreek(w: OldWord, ch: OldChapter, lex: Lexicon | undefined): { text: string; how: "linked" | "usually" } | undefined {
  const linked = w.g ? ch.greek?.[w.g] : undefined;
  if (linked) return { text: linked.f, how: "linked" };
  const usually = lex?.entries[w.l]?.usually;
  return usually ? { text: greekText(usually), how: "usually" } : undefined;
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

/** A piece of a note's text, marked with its language where it isn't English. */
export type Part = { text: string; lang?: "cu" | "grc" };

/**
 * The note's meaning line: "Greek πάτερ (πατήρ): father, Father, ancestor" for a linked word (the
 * lemma only where it differs from the form), "Usually translates Greek ἐλεέω: I pity, have mercy on"
 * otherwise, the Greek alone without a meaning, and "No meaning yet." with no Greek at all.
 */
export function meaningParts(f: GreekFact | undefined): Part[] {
  if (!f) return [{ text: "No meaning yet." }];
  const parts: Part[] =
    f.how === "linked" && f.form
      ? [{ text: "Greek " }, { text: f.form, lang: "grc" }]
      : [{ text: "Usually translates Greek " }, { text: f.lemma, lang: "grc" }];
  if (f.how === "linked" && f.form && f.form.normalize("NFC") !== f.lemma.normalize("NFC")) {
    parts.push({ text: " (" }, { text: f.lemma, lang: "grc" }, { text: ")" });
  }
  if (f.brief) parts.push({ text: `: ${f.brief}` });
  return parts;
}

/** The printed edition a manuscript's electronic text follows, from the catalog's credits: "Vatroslav Jagić (Berlin, 1883)". */
export function editionOf(credits: Readonly<Record<string, string>> | undefined): string | undefined {
  const editor = credits?.["printed-text-editor"];
  if (!editor) return undefined;
  const where = [credits["printed-text-place"], credits["printed-text-date"]].filter(Boolean).join(", ");
  return where ? `${editor} (${where})` : editor;
}

/** A manuscript's own numbers for a group of verses ("10:30"), where they differ from the canonical ones. */
export function ownNumbers(g: OldGroup): string | undefined {
  if (g.src.join(" ") === g.refs.join(" ")) return undefined;
  return g.src.map((s) => s.slice(s.indexOf(" ") + 1).replace(".", ":")).join(", ");
}

/**
 * Where the reading spelling of a word comes from, and whether it is checked, for the note's sources.
 * Nothing for a plain word, or when the manuscript's spelling is the one asked for.
 */
export function readingSource(
  w: Pick<OldWord, "ms" | "rd" | "rs" | "rsrc">,
  spelling: "reading" | "manuscript",
  titleOf: (id: string) => string,
): string | undefined {
  if (spelling !== "reading") return undefined;
  switch (w.rs) {
    case "corpus":
      return w.rsrc
        ? `the abbreviation written out as ${titleOf(w.rsrc)} spells the word in full`
        : "the abbreviation written out as the manuscripts spell the word in full";
    case "checked":
    case "exception":
      return "the abbreviation written out by hand and checked";
    case "rule":
    case "draft":
      return "the manuscript's spelling, since the abbreviation's written-out form hasn't been checked yet";
    case "numeral":
      return "a number, written with letters";
    case "none":
      return "an abbreviation left as the manuscript writes it";
    default:
      return w.rd === w.ms ? undefined : "the manuscript's word in standard letters, without its marks";
  }
}
