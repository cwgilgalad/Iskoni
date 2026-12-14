// What the public app shows of a word. "Drafts never appear in the public app": an old word whose
// reading form was made by rule or is still a draft shows its manuscript form, and today's word
// shows its written-out form only when that form is public. pipeline/tests/vectors/shown.json pins
// these rules for the pipeline and the app alike.
import type { ElisWord, OldWord } from "./types";

/** The statuses a reviewer or the manuscripts themselves stand behind. */
export const PUBLIC: ReadonlySet<string> = new Set(["corpus", "checked", "exception"]);

// Reading forms that need no review: a plain word, a numeral and an abbreviation left as written.
const READING_AS_IS: ReadonlySet<string> = new Set(["plain", "numeral", "none"]);

export function oldShown(w: Pick<OldWord, "ms" | "rd" | "rs">, spelling: "reading" | "manuscript"): string {
  if (spelling === "manuscript") return w.ms;
  return !w.rs || PUBLIC.has(w.rs) || READING_AS_IS.has(w.rs) ? w.rd : w.ms;
}

export function todayWrittenOut(w: Pick<ElisWord, "e" | "es">): string | undefined {
  return w.e !== undefined && w.es !== undefined && PUBLIC.has(w.es) ? w.e : undefined;
}
