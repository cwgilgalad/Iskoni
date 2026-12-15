// Progress saved to a file and loaded from one, on this device or another: the review cards, the chapter steps and
// the settings, as one JSON file, {"format": "iskoni-progress", "schema": 1, …}. Loading merges the file with what is
// on the device: for each card the more recent review wins, a chapter step done in either place counts as done, and
// the file's settings are applied.
import type { CardContext, ChapterProgress, Done, From, Progress, StoredCard } from "./progress";
import { settingsFrom, type Settings } from "./settings";
import type { Manuscript } from "./types";

export type Backup = {
  format: "iskoni-progress";
  schema: 1;
  /** When the file was saved, as an ISO time. */
  exported: string;
  /** The version of Iskoni that saved it. */
  app: string;
  settings: Settings;
  cards: StoredCard[];
  chapters: ChapterProgress[];
};

/** A file read: its progress, with how many damaged cards and chapters were left out, or why it can't be loaded. */
export type ReadBackup = { ok: true; backup: Backup; skipped: number } | { ok: false; why: "not-iskoni" | "newer" };

const FORMAT = "iskoni-progress";
const SCHEMA = 1;
const DAY = 86_400_000;

export async function makeBackup(p: Progress, s: Settings, now: Date, app: string): Promise<Backup> {
  const [cards, chapters] = await Promise.all([p.cards(), p.chapters()]);
  return { format: FORMAT, schema: SCHEMA, exported: now.toISOString(), app, settings: s, cards, chapters };
}

/** The file's name, for the day it is saved where the learner is: iskoni-progress-2026-12-15.json. */
export function backupName(now: Date): string {
  const two = (n: number) => String(n).padStart(2, "0");
  return `iskoni-progress-${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}.json`;
}

const NOT_ISKONI: ReadBackup = { ok: false, why: "not-iskoni" };

export function readBackup(text: string): ReadBackup {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    return NOT_ISKONI;
  }
  if (!isRecord(file) || file.format !== FORMAT || !count(file.schema) || file.schema < 1) return NOT_ISKONI;
  // a newer Iskoni may have changed anything in the file
  if (file.schema > SCHEMA) return { ok: false, why: "newer" };
  if (!Array.isArray(file.cards) || !Array.isArray(file.chapters)) return NOT_ISKONI;
  const cards = file.cards.map(readCard).filter((c) => c !== undefined);
  const chapters = file.chapters.map(readChapter).filter((c) => c !== undefined);
  const backup: Backup = {
    format: FORMAT,
    schema: SCHEMA,
    exported: typeof file.exported === "string" ? file.exported : "",
    app: typeof file.app === "string" ? file.app : "unknown",
    settings: settingsFrom(file.settings),
    cards,
    chapters,
  };
  return { ok: true, backup, skipped: file.cards.length - cards.length + file.chapters.length - chapters.length };
}

/** The card with the more recent review; a card never reviewed is the earliest, and a tie keeps mine. */
export function mergeCard(mine: StoredCard | undefined, theirs: StoredCard): StoredCard {
  if (!mine) return theirs;
  return (theirs.last_review ?? -Infinity) > (mine.last_review ?? -Infinity) ? theirs : mine;
}

const STEPS = ["lesson", "words", "reading", "out"] as const;
const SCORES = ["exercises", "check"] as const;

/** A step done in either counts as done, with the earlier time; of two results, the later counts, and a tie keeps mine. */
export function mergeChapter(mine: ChapterProgress | undefined, theirs: ChapterProgress): ChapterProgress {
  if (!mine) return theirs;
  const out: ChapterProgress = { n: mine.n };
  for (const step of STEPS) {
    const a = mine[step];
    const b = theirs[step];
    const t = a === undefined ? b : b === undefined ? a : Math.min(a, b);
    if (t !== undefined) out[step] = t;
  }
  for (const step of SCORES) {
    const a = mine[step];
    const b = theirs[step];
    const d = !a ? b : !b ? a : b.at > a.at ? b : a;
    if (d) out[step] = d;
  }
  return out;
}

/** Merges the file's progress into the device's; how many cards and chapters the file had. */
export async function importBackup(p: Progress, b: Backup): Promise<{ cards: number; chapters: number }> {
  const cards = new Map((await p.cards()).map((c) => [c.id, c]));
  const changed = new Map<string, StoredCard>();
  for (const theirs of b.cards) {
    const mine = cards.get(theirs.id);
    const merged = mergeCard(mine, theirs);
    if (merged === mine) continue;
    cards.set(merged.id, merged);
    changed.set(merged.id, merged);
  }
  if (changed.size) await p.putCards([...changed.values()]);
  const chapters = new Map((await p.chapters()).map((c) => [c.n, c]));
  const merged = new Map<number, ChapterProgress>();
  for (const theirs of b.chapters) {
    const c = mergeChapter(chapters.get(theirs.n), theirs);
    chapters.set(c.n, c);
    merged.set(c.n, c);
  }
  for (const c of merged.values()) await p.putChapter(c);
  return { cards: new Set(b.cards.map((c) => c.id)).size, chapters: merged.size };
}

/**
 * Whether the end of a review reminds the learner to save their progress to a file: once they have 20 cards, when
 * nothing has been saved to a file for 30 days, and no more than once in 30 days.
 */
export function remindToSave(cards: number, exported: number | undefined, reminded: number | undefined, now: number): boolean {
  const long = (t: number | undefined) => t === undefined || now - t >= 30 * DAY;
  return cards >= 20 && long(exported) && long(reminded);
}

const FROM: readonly From[] = ["words", "reading", "check", "tap", "test"];

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const count = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x) && x >= 0;
const amount = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x) && x >= 0;
const time = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const name = (x: unknown): x is string => typeof x === "string" && x !== "";
/** An optional value: absent, or of its kind. */
const maybe = <T>(x: unknown, kind: (x: unknown) => x is T): x is T | undefined => x === undefined || kind(x);

/** A card from a file, with nothing but a card's own fields; undefined if it doesn't fit. */
function readCard(x: unknown): StoredCard | undefined {
  if (!isRecord(x)) return undefined;
  const { kind, lemma, from, chapter, added, first, due, state, last_review } = x;
  const ctx = x.ctx === undefined ? undefined : readContext(x.ctx);
  if ((kind !== "w" && kind !== "f") || !name(lemma) || !FROM.includes(from as From)) return undefined;
  if (x.ctx !== undefined && !ctx) return undefined;
  // a word card's id names its dictionary word; a form card's, the word in its line
  const own = kind === "w" ? `w:${lemma}` : ctx && `f:${ctx.t}`;
  if (!own || x.id !== own) return undefined;
  if (!maybe(chapter, count) || chapter === 0 || !time(added) || !maybe(first, time) || !time(due) || !maybe(last_review, time)) return undefined;
  const { stability, difficulty, elapsed_days, scheduled_days, learning_steps, reps, lapses } = x;
  if (!amount(stability) || !amount(difficulty) || !amount(elapsed_days) || !amount(scheduled_days)) return undefined;
  if (!count(learning_steps) || !count(reps) || !count(lapses)) return undefined;
  if (state !== 0 && state !== 1 && state !== 2 && state !== 3) return undefined;
  return {
    id: own, kind, lemma, ...(ctx ? { ctx } : {}), from: from as From, ...(chapter !== undefined ? { chapter } : {}), added,
    ...(first !== undefined ? { first } : {}), due, stability, difficulty, elapsed_days, scheduled_days, learning_steps,
    reps, lapses, state, ...(last_review !== undefined ? { last_review } : {}),
  };
}

function readContext(x: unknown): CardContext | undefined {
  if (!isRecord(x) || !name(x.c) || !name(x.t) || !name(x.ms)) return undefined;
  return { c: x.c, t: x.t, ms: x.ms as Manuscript };
}

/** A chapter from a file; undefined if it doesn't fit. */
function readChapter(x: unknown): ChapterProgress | undefined {
  if (!isRecord(x) || !count(x.n) || x.n < 1) return undefined;
  const out: ChapterProgress = { n: x.n };
  for (const step of STEPS) {
    const t = x[step];
    if (!maybe(t, time)) return undefined;
    if (t !== undefined) out[step] = t;
  }
  for (const step of SCORES) {
    const d = x[step] === undefined ? undefined : readDone(x[step]);
    if (x[step] !== undefined && !d) return undefined;
    if (d) out[step] = d;
  }
  return out;
}

function readDone(x: unknown): Done | undefined {
  if (!isRecord(x) || !time(x.at) || !count(x.right) || !count(x.of) || x.right > x.of) return undefined;
  return { at: x.at, right: x.right, of: x.of };
}
