// How well the learner knows a word, as the reading screen shows it: a new word has a faint dotted
// underline, a word being learned has fainter dots, and a known word has none. Kept apart from the
// scheduling, so the reading screen can draw its words without loading the review's code.

/** How well a word is known: see `level` in schedule.ts. */
export type Level = "new" | "learning" | "known";

/** An old word's class on the reading screen: "w", "w lrn" or "w kn", and " sel" while its note is open. */
export function wordClass(level: Level, selected: boolean): string {
  const by = level === "learning" ? " lrn" : level === "known" ? " kn" : "";
  return `w${by}${selected ? " sel" : ""}`;
}
