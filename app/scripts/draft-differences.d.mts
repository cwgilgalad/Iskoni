import type { Pair } from "../src/lib/course-check";
import type { DifferenceItem, DifferencesChapter, LinksChapter } from "../src/lib/types";

/** Today's word as the Bible has it, and written out when it is under a titlo. */
export type TodayForm = { f: string; e?: string };
/**
 * The shared notes that together turn the old form into today's, or undefined when no set of three does or two smallest
 * sets tie. For another form of the word ("forms"), one of them must be a note that tells of a form.
 */
export function explain(old: string, today: TodayForm, kind?: "sound" | "forms"): string[] | undefined;
/** A verse's draft items, one per set of notes, and the pairs left for a writer. */
export function draftVerse(pairs: Pair[], old: (id: string) => string, today: (id: string) => TodayForm): { items: DifferenceItem[]; left: Pair[] };
/** The list of chapters with this one in its place, in the Bible's order. */
export function withChapter(chapters: string[], chapter: string): string[];
/** A pair left for a writer, with the shared notes it waits for when only those are missing. */
export type Left = { verse: string; pair: Pair; missing: string[] };
/** The chapter's file with drafts for the verses `from` to `to` that it lacks. */
export function draftFile(
  file: DifferencesChapter | undefined,
  chapter: string,
  units: LinksChapter["units"],
  old: (id: string) => string,
  today: (id: string) => TodayForm,
  notes: string[],
  from: number,
  to: number,
): { file: DifferencesChapter; added: string[]; left: Left[] };
