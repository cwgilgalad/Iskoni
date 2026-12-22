// When each card comes back: FSRS (ts-fsrs) aiming at 90% retention, with "Missed it" as Again and
// "Got it" as Good. Also the day's queue (cards due, and new cards up to a limit per review day,
// which starts at 4 a.m.), the next card of a session, and how well a word is known.
import { Rating, fsrs, generatorParameters, type Card } from "ts-fsrs";
import type { Level } from "./levels";
import type { StoredCard } from "./progress";

export const PARAMS = generatorParameters({ request_retention: 0.9, enable_fuzz: false });
const scheduler = fsrs(PARAMS);

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** A session shows a card due this soon, so that it can finish. */
const LEARN_AHEAD = 20 * MINUTE;
/** The hour, local time, at which a review day starts. */
const DAY_STARTS = 4;
/** A word is known once FSRS expects it to be recalled, 90% of the time, after this many days. */
const KNOWN_STABILITY = 21;
// ts-fsrs's states
const NEW = 0;
const REVIEW = 2;

export type Schedule = Pick<StoredCard, "due" | "stability" | "difficulty" | "elapsed_days" | "scheduled_days"
  | "learning_steps" | "reps" | "lapses" | "state" | "last_review">;

/** The scheduling fields of a card never reviewed. */
export function blankState(now: number): Schedule {
  return { due: now, stability: 0, difficulty: 0, elapsed_days: 0, scheduled_days: 0, learning_steps: 0, reps: 0,
    lapses: 0, state: NEW };
}

function toCard(c: StoredCard): Card {
  return { due: new Date(c.due), stability: c.stability, difficulty: c.difficulty, elapsed_days: c.elapsed_days,
    scheduled_days: c.scheduled_days, learning_steps: c.learning_steps, reps: c.reps, lapses: c.lapses, state: c.state,
    last_review: c.last_review === undefined ? undefined : new Date(c.last_review) };
}

function fromCard(c: Card): Schedule {
  const out: Schedule = { due: c.due.getTime(), stability: c.stability, difficulty: c.difficulty,
    elapsed_days: c.elapsed_days, scheduled_days: c.scheduled_days, learning_steps: c.learning_steps, reps: c.reps,
    lapses: c.lapses, state: c.state as Schedule["state"] };
  if (c.last_review) out.last_review = c.last_review.getTime();
  return out;
}

/** The card after an answer: FSRS's Good when it was got, Again when missed. */
export function grade(card: StoredCard, got: boolean, now: number): StoredCard {
  const next = scheduler.next(toCard(card), new Date(now), got ? Rating.Good : Rating.Again).card;
  return { ...card, ...fromCard(next), first: card.first ?? now };
}

/** When the card would be due after each answer. */
export function preview(card: StoredCard, now: number): { missed: number; got: number } {
  const p = scheduler.repeat(toCard(card), new Date(now));
  return { missed: p[Rating.Again].card.due.getTime(), got: p[Rating.Good].card.due.getTime() };
}

/** The units of a wait; from `next` of one on, it is said in the next. */
const UNITS: readonly (readonly [name: string, size: number, next: number])[] = [
  ["minute", MINUTE, 60],
  ["hour", HOUR, 24],
  ["day", DAY, 30],
  ["month", 30 * DAY, 12],
  ["year", 365 * DAY, Infinity],
];

/** "10 minutes": how long until `due`, in the largest unit that fits once rounded ("1 hour", not "60 minutes"),
 * never below 1. */
export function durationLabel(now: number, due: number): string {
  const ms = Math.max(0, due - now);
  const [unit, size] = UNITS.find(([, size, next]) => Math.round(ms / size) < next)!;
  const n = Math.max(1, Math.round(ms / size));
  return `${n} ${unit}${n === 1 ? "" : "s"}`;
}

/** "again in 10 minutes", under an answer. */
export function intervalLabel(now: number, due: number): string {
  return `again in ${durationLabel(now, due)}`;
}

/** When the review day that `now` falls in began: the latest 4:00, local time, at or before it. */
export function dayStart(now: number): number {
  const d = new Date(now);
  const today = new Date(d.getFullYear(), d.getMonth(), d.getDate(), DAY_STARTS).getTime();
  return today <= now ? today : new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1, DAY_STARTS).getTime();
}

/** When the next review day begins: 4:00 on the date after, whether the day between has 23, 24 or 25 hours. */
function nextDayStart(now: number): number {
  const d = new Date(dayStart(now));
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, DAY_STARTS).getTime();
}

const byId = (a: StoredCard, b: StoredCard) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/**
 * The day's review: every card due by now, the longest due first, and new cards in the order they were added,
 * up to `newPerDay` less those first reviewed since the review day began. `known` leaves out cards whose data
 * is gone.
 */
export function todaysQueue(cards: StoredCard[], now: number, newPerDay: number,
  known: (c: StoredCard) => boolean = () => true): { due: StoredCard[]; fresh: StoredCard[] } {
  const usable = cards.filter(known);
  const due = usable.filter((c) => c.state !== NEW && c.due <= now).sort((a, b) => a.due - b.due || byId(a, b));
  const start = dayStart(now);
  const begun = cards.filter((c) => c.first !== undefined && c.first >= start).length;
  const fresh = usable.filter((c) => c.state === NEW).sort((a, b) => a.added - b.added || byId(a, b))
    .slice(0, Math.max(0, newPerDay - begun));
  return { due, fresh };
}

/**
 * When the next card comes due after today's review: the earliest card reviewed before and due after `now`, or the
 * next review day's start for new cards past today's limit, whichever is sooner. None without cards. `known` as for
 * todaysQueue.
 */
export function nextDue(cards: StoredCard[], now: number, known: (c: StoredCard) => boolean = () => true): number | undefined {
  const usable = cards.filter(known);
  const times = usable.filter((c) => c.state !== NEW && c.due > now).map((c) => c.due);
  if (usable.some((c) => c.state === NEW)) times.push(nextDayStart(now));
  return times.length ? Math.min(...times) : undefined;
}

/** The session's next card: the first due by now; failing that, the earliest due within 20 minutes. */
export function nextInSession(left: StoredCard[], now: number): StoredCard | undefined {
  const ready = left.find((c) => c.due <= now);
  if (ready) return ready;
  const soon = left.filter((c) => c.due <= now + LEARN_AHEAD);
  return soon.length ? soon.reduce((a, b) => (b.due < a.due ? b : a)) : undefined;
}

/** How well a word is known: new until reviewed, known once FSRS gives it 21 days, else learning. */
export function level(card: StoredCard | undefined): Level {
  if (!card || card.state === NEW) return "new";
  return card.state === REVIEW && card.stability >= KNOWN_STABILITY ? "known" : "learning";
}

/** About how many minutes a review of `cards` cards takes: half a minute each, at least one minute. */
export function minutesFor(cards: number): number {
  return Math.max(1, Math.ceil(cards / 2));
}
