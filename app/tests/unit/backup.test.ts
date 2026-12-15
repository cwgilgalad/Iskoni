import { expect, test } from "vitest";
import { backupName, importBackup, makeBackup, mergeCard, mergeChapter, readBackup, remindToSave, type Backup } from "../../src/lib/backup";
import { openProgress, type ChapterProgress, type StoredCard } from "../../src/lib/progress";
import { DEFAULTS, type Settings } from "../../src/lib/settings";

const T = 1_765_800_000_000;
const DAY = 86_400_000;

const card = (id: string, extra: Partial<StoredCard> = {}): StoredCard => ({
  id, kind: "w", lemma: id.slice(2), from: "words", chapter: 1, added: T, due: T,
  stability: 0, difficulty: 0, elapsed_days: 0, scheduled_days: 0, learning_steps: 0, reps: 0, lapses: 0,
  state: 0, ...extra,
});

/** Progress kept for the page only: a device of its own. */
const device = () => openProgress({ indexedDB: null, storage: null });

const backup = (cards: StoredCard[], chapters: ChapterProgress[] = [], settings: Settings = DEFAULTS): Backup => ({
  format: "iskoni-progress", schema: 1, exported: new Date(T).toISOString(), app: "test", settings, cards, chapters,
});

test("progress saved and loaded comes back the same", async () => {
  const mine = await device();
  const reviewed = card("w:L18ab257755", { from: "tap", due: T + 3 * DAY, stability: 3.1, difficulty: 5.2, reps: 2, state: 2, first: T - DAY, last_review: T });
  const form = card("f:zogr:3523813", { kind: "f", lemma: "L18ab257755", ctx: { c: "MATT 6", t: "zogr:3523813", ms: "zogr" }, from: "reading", chapter: 3 });
  await mine.putCards([reviewed, form]);
  await mine.putChapter({ n: 1, lesson: T, words: T + 1, check: { at: T + 2, right: 8, of: 10 } });
  await mine.putChapter({ n: 2, out: T + 3 });
  const settings: Settings = { ...DEFAULTS, size: "l", theme: "dark", newPerDay: 30, last: "MATT 6" };

  const made = await makeBackup(mine, settings, new Date(T), "1.2.0");
  expect(made).toMatchObject({ format: "iskoni-progress", schema: 1, exported: "2025-12-15T12:00:00.000Z", app: "1.2.0", settings });

  const read = readBackup(JSON.stringify(made));
  expect(read).toEqual({ ok: true, backup: made, skipped: 0 });
  const other = await device();
  expect(await importBackup(other, made)).toEqual({ cards: 2, chapters: 2 });
  expect(await other.cards()).toEqual(await mine.cards());
  expect(await other.chapters()).toEqual(await mine.chapters());
});

test("the file is named for the day it was saved", () => {
  expect(backupName(new Date(2026, 11, 5, 23, 30))).toBe("iskoni-progress-2026-12-05.json");
});

test("the more recent review of a card wins, and a tie keeps this device's", async () => {
  const mine = card("w:A", { last_review: T, due: T + DAY, reps: 1, state: 2 });
  const later = card("w:A", { last_review: T + 1000, due: T + 3 * DAY, reps: 2, state: 2 });
  const tie = card("w:A", { last_review: T, due: T + 5 * DAY, reps: 1, state: 2 });
  const never = card("w:A", { from: "tap" });
  expect(mergeCard(mine, later)).toEqual(later);
  expect(mergeCard(later, mine)).toEqual(later);
  expect(mergeCard(mine, tie)).toEqual(mine);
  // a card never reviewed counts as the earliest
  expect(mergeCard(never, mine)).toEqual(mine);
  expect(mergeCard(mine, never)).toEqual(mine);
  expect(mergeCard(never, card("w:A"))).toEqual(never);
  expect(mergeCard(undefined, never)).toEqual(never);

  // loading a file merges it card by card with what is on the device
  const p = await device();
  await p.putCards([mine, card("w:B", { last_review: T + 5 })]);
  expect(await importBackup(p, backup([later, card("w:B", { last_review: T }), card("w:C")]))).toEqual({ cards: 3, chapters: 0 });
  expect(await p.card("w:A")).toEqual(later);
  expect((await p.card("w:B"))?.last_review).toBe(T + 5);
  expect(await p.card("w:C")).toEqual(card("w:C"));
});

test("a chapter step done on either device counts as done", async () => {
  const mine: ChapterProgress = { n: 1, lesson: T + 5, words: T, exercises: { at: T, right: 3, of: 6 } };
  const theirs: ChapterProgress = {
    n: 1, lesson: T, reading: T + 2, exercises: { at: T + 9, right: 5, of: 6 }, check: { at: T + 3, right: 8, of: 10 }, out: T + 4,
  };
  const both = {
    n: 1, lesson: T, words: T, reading: T + 2, exercises: { at: T + 9, right: 5, of: 6 }, check: { at: T + 3, right: 8, of: 10 }, out: T + 4,
  };
  expect(mergeChapter(mine, theirs)).toEqual(both);
  expect(mergeChapter(theirs, mine)).toEqual(both);
  // a step's earlier time is kept, testing out included
  expect(mergeChapter({ n: 2, out: T + 7 }, { n: 2, out: T + 1 })).toEqual({ n: 2, out: T + 1 });
  // for exercises and the check, the later result wins, and a tie keeps this device's
  expect(mergeChapter({ n: 1, check: { at: T, right: 2, of: 10 } }, { n: 1, check: { at: T, right: 9, of: 10 } })).toEqual({
    n: 1, check: { at: T, right: 2, of: 10 },
  });
  expect(mergeChapter(undefined, theirs)).toEqual(theirs);

  const p = await device();
  await p.putChapter(mine);
  await importBackup(p, backup([], [theirs, { n: 4, words: T }]));
  expect(await p.chapters()).toEqual([both, { n: 4, words: T }]);
});

test("a file that isn't Iskoni's progress changes nothing and says so", () => {
  const good = backup([card("w:A")], [{ n: 1, words: T }]);
  const files = [
    "",
    "not json",
    "null",
    "42",
    "[]",
    JSON.stringify({ format: "anki", schema: 1, cards: [], chapters: [] }),
    JSON.stringify({ ...good, format: undefined }),
    JSON.stringify({ ...good, schema: 0 }),
    JSON.stringify({ ...good, schema: "1" }),
    JSON.stringify({ ...good, cards: "none" }),
    JSON.stringify({ ...good, chapters: undefined }),
  ];
  for (const text of files) expect(readBackup(text), text).toEqual({ ok: false, why: "not-iskoni" });
});

test("a file from a newer Iskoni asks for the newest version first", () => {
  const good = backup([card("w:A")]);
  expect(readBackup(JSON.stringify({ ...good, schema: 2 }))).toEqual({ ok: false, why: "newer" });
  // whatever its cards look like
  expect(readBackup(JSON.stringify({ format: "iskoni-progress", schema: 3, cards: "a new shape" }))).toEqual({ ok: false, why: "newer" });
});

test("a damaged card is skipped and counted", () => {
  const good = card("w:A", { last_review: T, first: T, reps: 1, state: 2 });
  const form = card("f:zogr:1", { kind: "f", lemma: "B", ctx: { c: "MATT 6", t: "zogr:1", ms: "zogr" } });
  const b = { ...good, id: "w:B", lemma: "B" };
  const damaged = [
    null,
    "w:B",
    { id: "w:B" },
    { ...b, due: "soon" },
    { ...b, state: 4 },
    { ...b, from: "somewhere" },
    { ...b, id: "x:B" },
    { ...b, reps: -1 },
    { ...b, last_review: null },
    { ...b, lemma: "C" }, // its id names another word
    { ...form, ctx: { c: "MATT 6", t: 1, ms: "zogr" } },
    { ...form, ctx: undefined }, // a form without its line
  ];
  const chapters = [{ n: 1, words: T }, { n: "one" }, { n: 0, words: T }, { n: 2, check: { at: T, right: 11, of: 10 } }, { n: 3, lesson: "today" }];
  const text = JSON.stringify({ ...backup([]), cards: [good, ...damaged, form], chapters });
  const read = readBackup(text);
  expect(read).toMatchObject({ ok: true, skipped: damaged.length + 4 });
  if (!read.ok) return;
  expect(read.backup.cards).toEqual([good, form]);
  expect(read.backup.chapters).toEqual([{ n: 1, words: T }]);

  // what isn't part of a card is left behind, and settings are read as the settings page reads them
  const extra = JSON.stringify({ ...backup([]), cards: [{ ...good, note: "mine" }], settings: { v: 1, size: "huge", theme: "dark" } });
  const again = readBackup(extra);
  expect(again.ok && again.backup.cards).toEqual([good]);
  expect(again.ok && again.backup.settings).toEqual({ ...DEFAULTS, theme: "dark" });
});

test("the review reminds to save once there are 20 cards and nothing saved for 30 days, and not again for 30 days", () => {
  expect(remindToSave(19, undefined, undefined, T)).toBe(false);
  expect(remindToSave(20, undefined, undefined, T)).toBe(true);
  expect(remindToSave(20, T - 29 * DAY, undefined, T)).toBe(false);
  expect(remindToSave(20, T - 30 * DAY, undefined, T)).toBe(true);
  expect(remindToSave(20, undefined, T - 29 * DAY, T)).toBe(false);
  expect(remindToSave(20, T - 40 * DAY, T - 30 * DAY, T)).toBe(true);
});
