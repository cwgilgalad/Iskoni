// The numbered differences between an old verse and today's: which of them a reader sees, in what order they are
// numbered, and what a common note lends the items that use it. The files are content/differences/index.json (which
// chapters have differences), common.json (explanations shared by many items) and <BOOK>/<n>.json (the items of a
// chapter's verses, keyed by the first verse of the links unit they belong to). "Drafts never appear in the public
// app": a draft item, or an item whose common note is a draft, shows only in the review build.
import { getJson } from "./data";
import { DRAFTS, isShown } from "./status";
import type { Checked, Status } from "./status";
import type { DifferenceItem, DifferenceNote, DifferencesChapter, DifferencesCommon, DifferencesIndex, DiffType, LinksChapter } from "./types";

export type { DifferenceItem, DifferenceNote, DifferencesChapter, DifferencesCommon, DifferencesIndex, DiffType };

export const TYPE_LABEL: Record<DiffType, string> = {
  sound: "Sound and spelling",
  marks: "Marks",
  forms: "Forms",
  words: "Words",
  text: "Text",
};

/** The file of the common notes, which a status line and a report name. */
export const COMMON_FILE = "content/differences/common.json";

/** The differences file of a chapter ("MATT 6"): the file to correct, which a status line and a report name. */
export function differencesFile(chapter: string): string {
  const [book, n] = chapter.split(" ");
  return `content/differences/${book}/${n}.json`;
}

/** The files, fetched once each. A chapter's file is asked for only when the index lists the chapter. */
export const loadDifferencesIndex = () => getJson<DifferencesIndex>("differences/index.json", "content");
export const loadCommon = () => getJson<DifferencesCommon>("differences/common.json", "content");
export const loadDifferences = (chapter: string) => getJson<DifferencesChapter>(differencesFile(chapter).replace(/^content\//, ""), "content");

/** A difference as a reader sees it: numbered from 1 among those shown, with its text, from the item or its common note. */
export type ShownDifference = {
  /** Its number among the differences shown. */
  n: number;
  t: DiffType;
  text: string;
  more?: string;
  /** The id of the story's section that accounts for it. */
  story: string;
  /** The old words' ids. */
  o: string[];
  /** Today's words' ids. */
  today: string[];
  item: DifferenceItem;
  /** The common note it takes its text from, if it does. */
  note?: DifferenceNote;
  /** The id of that common note. */
  is?: string;
  /** Its place in the file, counting from 1, as the checks and the verdicts name it ("MATT 6.9 #2"). */
  at: number;
};

/**
 * The differences of one verse (the first verse of a links unit) that are shown, numbered from 1 in order. An item with
 * `is` shows only when both it and its common note are shown.
 */
export function verseDifferences(
  file: DifferencesChapter | undefined,
  common: DifferencesCommon | undefined,
  key: string,
  drafts: boolean = DRAFTS,
): ShownDifference[] {
  const items = file && Object.hasOwn(file.verses, key) ? file.verses[key] : [];
  const shown: ShownDifference[] = [];
  items.forEach((item, i) => {
    if (!isShown(item, drafts)) return;
    const base = { o: item.o, today: item.n, item, at: i + 1, n: shown.length + 1 };
    if (!("is" in item)) {
      shown.push({ ...base, t: item.t, text: item.text, ...(item.more ? { more: item.more } : {}), story: item.story });
      return;
    }
    const note = common && Object.hasOwn(common.notes, item.is) ? common.notes[item.is] : undefined;
    if (!note || !isShown(note, drafts)) return;
    shown.push({ ...base, t: note.t, text: note.text, ...(note.more ? { more: note.more } : {}), story: note.story, note, is: item.is });
  });
  return shown;
}

/** The shown differences that list today's word `id`. */
export function differencesOf(todayId: string, shown: readonly ShownDifference[]): ShownDifference[] {
  return shown.filter((d) => d.today.includes(todayId));
}

type Pair = Pick<LinksChapter["units"][number]["pairs"][number], "o" | "n"> & { t: string };

/** The one pair of the unit a difference holds, when it holds exactly one: its old words and today's, to be put side by side. */
export function pairOf<P extends Pair>(d: ShownDifference, pairs: readonly P[]): P | undefined {
  const held = pairs.filter((p) => p.t !== "same" && (p.o.length > 0 || p.n.length > 0) && p.o.every((id) => d.o.includes(id)) && p.n.every((id) => d.today.includes(id)));
  const ids = d.o.length + d.today.length;
  return held.length === 1 && held[0].o.length + held[0].n.length === ids ? held[0] : undefined;
}

/** The ids a report of a difference names: its file and key, and for a common note's text, the common file and note. */
export function reportIds(chapter: string, key: string, d: ShownDifference): string[] {
  return [differencesFile(chapter), `${key} #${d.at}`, ...(d.is !== undefined ? [COMMON_FILE, `common:${d.is}`] : [])];
}

/**
 * How a difference was checked, and where to correct it. Its text may be a common note's, so a difference whose item or
 * note is the less checked says that: a draft first, then one a second AI checked, otherwise the item's own.
 */
export function statusOf(d: ShownDifference, chapter: string): { item: { status: Status; checked?: Checked }; path: string } {
  const own = { item: d.item, path: differencesFile(chapter) };
  if (!d.note) return own;
  const shared = { item: d.note, path: COMMON_FILE };
  for (const status of ["draft", "ai-checked"] as const) {
    const found = [own, shared].find((x) => x.item.status === status);
    if (found) return found;
  }
  return own;
}
