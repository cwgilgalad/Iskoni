// Our own meanings of dictionary words (content/meanings.json), and which of them a reader sees. Where a word has a
// meaning of ours that is shown, it replaces the Greek meaning from Dodson's lexicon; where it has none, or the file
// can't be fetched, the Greek one shows, as it always did.
import { getJson } from "./data";
import { DODSON, meaningParts, type GreekFact, type Part } from "./notes";
import { DRAFTS, isShown, statusNote, stepNote } from "./status";
import type { MeaningEntry, Meanings } from "./types";

export type { MeaningEntry, Meanings };

/** Our meanings, fetched once, and only where a meaning is shown. */
export const loadMeanings = () => getJson<Meanings>("meanings.json", "content");

/** The path of the file our meanings are written in, which a draft's status line and a report name. */
export const MEANINGS_FILE = "content/meanings.json";

/** Our meaning of a dictionary word, if there is one and it is shown: a draft shows only in the review build. */
export function shownMeaning(m: Meanings | undefined, l: string, drafts: boolean = DRAFTS): MeaningEntry | undefined {
  const entry = m && Object.hasOwn(m.words, l) ? m.words[l] : undefined;
  return entry && isShown(entry, drafts) ? entry : undefined;
}

/** A meaning as a note or card shows it: its parts, what it says about its source and checking, and ours when it is ours. */
export type Gloss = { parts: Part[]; label?: string; ours?: MeaningEntry };

/** Our meaning where there is one, else the Greek one with Dodson's label (when it has a Dodson meaning). */
export function glossFor(ours: MeaningEntry | undefined, greek: GreekFact | undefined): Gloss {
  if (ours) return { parts: [{ text: ours.short }], label: statusNote(ours), ours };
  return greek?.brief ? { parts: meaningParts(greek), label: DODSON } : { parts: meaningParts(greek) };
}

/** The one line a view of our meanings says about how they were checked: "Meanings: Not yet checked by a specialist". Nothing when it shows none. */
export function meaningsNote(shown: readonly MeaningEntry[], drafts: boolean = DRAFTS): string | undefined {
  const note = stepNote(shown, drafts);
  return note ? `Meanings: ${note}` : undefined;
}
