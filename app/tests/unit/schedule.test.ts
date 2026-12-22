import { expect, test } from "vitest";
import type { StoredCard } from "../../src/lib/progress";
import {
  PARAMS, blankState, dayStart, durationLabel, grade, intervalLabel, level, minutesFor, nextDue, nextInSession, preview,
  todaysQueue,
} from "../../src/lib/schedule";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const at = (d: number, h: number, min = 0) => new Date(2026, 11, d, h, min).getTime();   // December 2026, local time
const NOW = at(15, 10);

const card = (id: string, extra: Partial<StoredCard> = {}): StoredCard => ({
  id, kind: "w", lemma: id.slice(2), from: "words", added: NOW, ...blankState(NOW), ...extra,
});

test("a new card missed comes back in 1 minute, and got in 10 minutes", () => {
  const p = preview(card("w:L0000000001"), NOW);
  expect(intervalLabel(NOW, p.missed)).toBe("again in 1 minute");
  expect(intervalLabel(NOW, p.got)).toBe("again in 10 minutes");
  const missed = grade(card("w:L0000000001"), false, NOW);
  expect(missed.due).toBe(NOW + MINUTE);
  expect(missed.first).toBe(NOW);
  expect(missed.last_review).toBe(NOW);
});

test("a card got twice moves to days", () => {
  const once = grade(card("w:L0000000001"), true, NOW);
  expect(once.state).toBe(1);
  const twice = grade(once, true, NOW + 10 * MINUTE);
  expect(twice.state).toBe(2);
  expect(twice.due).toBeGreaterThanOrEqual(NOW + 10 * MINUTE + DAY);
  expect(twice.first).toBe(NOW);                        // the first review stays the first
  expect(twice.reps).toBe(2);
});

test("the scheduler aims at 90% retention", () => {
  expect(PARAMS.request_retention).toBe(0.9);
  expect(PARAMS.enable_fuzz).toBe(false);
  expect(PARAMS.learning_steps).toEqual(["1m", "10m"]);
  // at 90%, a card is due again after its stability: the days until it is 90% likely to be recalled
  let c = grade(grade(card("w:L0000000001"), true, NOW), true, NOW + 10 * MINUTE);
  for (let i = 0; i < 3; i++) {
    expect(c.scheduled_days).toBe(Math.max(1, Math.round(c.stability)));
    c = grade(c, true, c.due);
  }
});

test("new cards are limited per review day, which starts at 4 a.m.", () => {
  const fresh = Array.from({ length: 30 }, (_, i) => card(`w:L${String(i).padStart(10, "0")}`, { added: NOW - (30 - i) * MINUTE }));
  const today = Array.from({ length: 5 }, (_, i) => card(`w:Lf${String(i).padStart(9, "0")}`,
    { ...grade(card("w:L"), true, at(15, 5)), id: `w:Lf${String(i).padStart(9, "0")}`, due: at(17, 0) }));
  const cards = [...today, ...fresh.slice().reverse()];
  const queue = todaysQueue(cards, NOW, 20);
  expect(queue.fresh.map((c) => c.id)).toEqual(fresh.slice(0, 15).map((c) => c.id));   // in the order added
  expect(todaysQueue(cards, at(16, 3, 59), 20).fresh).toHaveLength(15);                // still the 15th's day
  expect(todaysQueue(cards, at(16, 4), 20).fresh).toHaveLength(20);                    // a new day
  expect(todaysQueue(cards, NOW, 4).fresh).toEqual([]);                                 // more than the limit already
});

test("the review day starts at 4 a.m. local time", () => {
  expect(dayStart(at(15, 10))).toBe(at(15, 4));
  expect(dayStart(at(15, 4))).toBe(at(15, 4));
  expect(dayStart(at(16, 3, 59))).toBe(at(15, 4));
  expect(dayStart(new Date(2027, 0, 1, 2).getTime())).toBe(at(31, 4));
});

test("after a month away every due card is listed, the longest due first", () => {
  const away = NOW + 30 * DAY;
  const cards = Array.from({ length: 300 }, (_, i) => card(`w:L${String(i).padStart(10, "0")}`,
    { state: 2, reps: 3, stability: 5, last_review: NOW - DAY, due: NOW + ((i * 7919) % 300) * 2 * HOUR }));
  const { due, fresh } = todaysQueue(cards, away, 20);
  expect(due).toHaveLength(300);
  expect(fresh).toEqual([]);
  expect(due.map((c) => c.due)).toEqual(cards.map((c) => c.due).sort((a, b) => a - b));
  // a card due later than now is not listed, and a card whose data is gone is left out
  const later = card("w:L9999999999", { state: 2, reps: 1, due: away + MINUTE });
  expect(todaysQueue([...cards, later], away, 20, (c) => c.id !== "w:L0000000000").due).toHaveLength(299);
});

test("a session shows a card due within 20 minutes when nothing else is due", () => {
  const soon = card("w:L0000000001", { state: 1, reps: 1, due: NOW + 10 * MINUTE });
  const later = card("w:L0000000002", { state: 1, reps: 1, due: NOW + 15 * MINUTE });
  expect(nextInSession([later, soon], NOW)?.id).toBe("w:L0000000001");
  const due = card("w:L0000000003", { state: 2, reps: 2, due: NOW - HOUR });
  expect(nextInSession([soon, due], NOW)?.id).toBe("w:L0000000003");             // a card due now comes first
  expect(nextInSession([card("w:L0000000004"), due], NOW)?.id).toBe("w:L0000000004");   // in the order given
});

test("a session ends when only later cards are left", () => {
  const later = card("w:L0000000001", { state: 1, reps: 1, due: NOW + 21 * MINUTE });
  expect(nextInSession([later, card("w:L0000000002", { state: 2, reps: 3, due: NOW + DAY })], NOW)).toBeUndefined();
  expect(nextInSession([], NOW)).toBeUndefined();
});

test("levels: new, learning, and known at 21 days of stability", () => {
  expect(level(undefined)).toBe("new");
  expect(level(card("w:L0000000001"))).toBe("new");
  expect(level(grade(card("w:L0000000001"), true, NOW))).toBe("learning");
  expect(level(card("w:L0000000001", { state: 2, reps: 5, stability: 20.9 }))).toBe("learning");
  expect(level(card("w:L0000000001", { state: 2, reps: 6, stability: 21 }))).toBe("known");
  expect(level(card("w:L0000000001", { state: 3, reps: 7, lapses: 1, stability: 30 }))).toBe("learning");   // forgotten
});

test("interval labels", () => {
  expect(intervalLabel(NOW, NOW + MINUTE)).toBe("again in 1 minute");
  expect(intervalLabel(NOW, NOW + 10 * MINUTE)).toBe("again in 10 minutes");
  expect(intervalLabel(NOW, NOW + 2 * HOUR)).toBe("again in 2 hours");
  expect(intervalLabel(NOW, NOW + 3 * DAY)).toBe("again in 3 days");
  expect(intervalLabel(NOW, NOW + 60 * DAY)).toBe("again in 2 months");
  expect(intervalLabel(NOW, NOW + 365 * DAY)).toBe("again in 1 year");
  expect(intervalLabel(NOW, NOW + 10_000)).toBe("again in 1 minute");     // never below 1
  expect(intervalLabel(NOW, NOW + 90 * MINUTE)).toBe("again in 2 hours");  // rounded to the nearest
  expect(intervalLabel(NOW, NOW + 3 * 365 * DAY)).toBe("again in 3 years");
});

test("a duration reads without \"again\"", () => {
  expect(durationLabel(NOW, NOW + 10 * MINUTE)).toBe("10 minutes");
  expect(durationLabel(NOW, NOW + 2 * DAY)).toBe("2 days");
  expect(durationLabel(NOW, NOW + 30 * 1000)).toBe("1 minute");
  expect(intervalLabel(NOW, NOW + 2 * DAY)).toBe(`again in ${durationLabel(NOW, NOW + 2 * DAY)}`);
});

test("the next card due is the earliest one reviewed before, or new cards on the next review day", () => {
  const later = card("w:L1", { state: 2, due: NOW + 3 * HOUR });
  const sooner = card("w:L2", { state: 1, due: NOW + 20 * MINUTE });
  const overdue = card("w:L3", { state: 2, due: NOW - HOUR }); // in today's queue already, so not "next"
  expect(nextDue([later, sooner, overdue], NOW)).toBe(NOW + 20 * MINUTE);
  // a new card past today's limit comes on the next review day, at 4 a.m.
  expect(nextDue([card("w:L4")], NOW)).toBe(at(16, 4));
  expect(nextDue([card("w:L4")], at(16, 3))).toBe(at(16, 4));
  expect(nextDue([later, card("w:L4")], NOW)).toBe(NOW + 3 * HOUR);
  expect(nextDue([card("w:L4", { state: 2, due: at(17, 9) }), card("w:L5")], NOW)).toBe(at(16, 4));
  // cards whose data is gone, and no cards at all, have no next
  expect(nextDue([later], NOW, () => false)).toBeUndefined();
  expect(nextDue([], NOW)).toBeUndefined();
});

test("a wait that rounds up to the next unit is said in that unit", () => {
  expect(durationLabel(NOW, NOW + 59.4 * MINUTE)).toBe("59 minutes");
  expect(durationLabel(NOW, NOW + 59.6 * MINUTE)).toBe("1 hour");
  expect(durationLabel(NOW, NOW + 23.6 * HOUR)).toBe("1 day");
  expect(durationLabel(NOW, NOW + 29.6 * DAY)).toBe("1 month");
  expect(durationLabel(NOW, NOW + 362 * DAY)).toBe("1 year");
});

test("the next review day starts at 4 a.m. on the next date, on days of 25 and 23 hours too", () => {
  const was = process.env.TZ;
  process.env.TZ = "America/New_York";
  try {
    // the clocks go back on 1 November 2026, and forward on 14 March 2027
    const local = (y: number, m: number, d: number, h: number, min = 0) => new Date(y, m - 1, d, h, min).getTime();
    expect(local(2026, 11, 1, 4) - local(2026, 10, 31, 4)).toBe(25 * HOUR);
    expect(nextDue([card("w:L4")], local(2026, 10, 31, 4, 10))).toBe(local(2026, 11, 1, 4));
    expect(nextDue([card("w:L4")], local(2027, 3, 14, 3, 30))).toBe(local(2027, 3, 14, 4));
    expect(nextDue([card("w:L4")], local(2027, 3, 13, 23))).toBe(local(2027, 3, 14, 4));
  } finally {
    if (was === undefined) delete process.env.TZ;
    else process.env.TZ = was;
  }
});

test("about 6 minutes for 12 cards, and at least 1", () => {
  expect(minutesFor(12)).toBe(6);
  expect(minutesFor(13)).toBe(7);
  expect(minutesFor(1)).toBe(1);
  expect(minutesFor(0)).toBe(1);
});
