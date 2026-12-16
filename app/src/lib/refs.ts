// Chapter keys ("MATT 6"), verse references ("MATT 6.9"), their labels, and references typed in search.
// In URLs a chapter key writes its space as a dot: "MATT.6". A Psalm's number is the Septuagint's.
import type { Step } from "./course";
import type { Manuscript } from "./types";
import { STANDALONE, standalonePath } from "./standalone";

export const BOOKS = ["MATT", "MARK", "LUKE", "JOHN", "PS"] as const;
type Book = (typeof BOOKS)[number];

const NAMES: Readonly<Record<Book, string>> = { MATT: "Matthew", MARK: "Mark", LUKE: "Luke", JOHN: "John", PS: "Psalm" };

// What a reader may type for each book, lower-cased.
const TYPED: Readonly<Record<string, Book>> = {
  matthew: "MATT", matt: "MATT", mt: "MATT", мф: "MATT",
  mark: "MARK", mar: "MARK", mk: "MARK", мк: "MARK",
  luke: "LUKE", lk: "LUKE", лк: "LUKE",
  john: "JOHN", jn: "JOHN", ин: "JOHN",
  psalm: "PS", psalms: "PS", psa: "PS", ps: "PS", пс: "PS",
};

export function toParam(key: string): string {
  return key.replace(" ", ".");
}

/** The chapter key a URL parameter names, or null when it names none. */
export function fromParam(param: string): string | null {
  const m = /^(MATT|MARK|LUKE|JOHN|PS)\.([1-9][0-9]*)$/.exec(param);
  return m ? `${m[1]} ${m[2]}` : null;
}

export function refLabel(ref: string): string {
  const m = /^(MATT|MARK|LUKE|JOHN|PS) ([0-9]+)\.([0-9]+)$/.exec(ref);
  if (!m) return ref;
  const [, book, chapter, verse] = m;
  return verse === "0" ? `${NAMES[book as Book]} ${chapter}, title` : `${NAMES[book as Book]} ${chapter}:${verse}`;
}

/** "Matthew 6"; a Psalm also gives its Hebrew number, as most English Bibles count: "Psalm 50 (51)". */
export function chapterLabel(c: { key: string; hebrew?: string }): string {
  const [book, n] = c.key.split(" ");
  const name = `${NAMES[book as Book] ?? book} ${n}`;
  // Psalm 50 (51): the second number where most English Bibles number the psalm otherwise
  return c.hebrew && c.hebrew !== n ? `${name} (${c.hebrew})` : name;
}

/** "Mt 6:9" -> {chapter: "MATT 6", verse: 9}; anything that isn't a book and a chapter -> null. */
export function parseRefQuery(q: string): { chapter: string; verse?: number } | null {
  const m = /^\s*([^\s\d.:]+)\.?\s*(\d+)(?:\s*[:.]\s*(\d+))?\s*$/u.exec(q);
  if (!m) return null;
  const book = TYPED[m[1].toLowerCase()];
  const chapter = Number(m[2]);
  if (!book || chapter < 1) return null;
  return m[3] === undefined ? { chapter: `${book} ${chapter}` } : { chapter: `${book} ${chapter}`, verse: Number(m[3]) };
}

// The copy that opens from its folder names its paths from the page, all its pages being side by side
const BASE = STANDALONE ? "" : import.meta.env.BASE_URL.endsWith("/") ? import.meta.env.BASE_URL : `${import.meta.env.BASE_URL}/`;

/** A page or file of the site, from its base path: pageUrl("search/"), or "search.html" in the copy that opens from its folder. */
export function pageUrl(path: string): string {
  return STANDALONE ? standalonePath(path) : `${BASE}${path}`;
}

const MANUSCRIPTS: readonly string[] = ["marianus", "zogr", "psal-sin"];

export type ReadParams = { chapter: string | null; verse?: number; ms?: Manuscript; ch?: number; today: boolean };

/** The reader's address: read/?c=MATT.6&v=9&ms=marianus&today=1, each part only when given. */
/** A chapter of the course, and the step shown: "chapter/?n=3&s=lesson". */
export function chapterUrl(n: number, step?: Step): string {
  return pageUrl(`chapter/?n=${n}${step ? `&s=${step}` : ""}`);
}

/** `ch` is the chapter of the course the reading was opened from, which brings that chapter's guide notes. */
export function readUrl(p: { chapter: string; verse?: number; ms?: Manuscript; ch?: number; today?: boolean }): string {
  const q = new URLSearchParams({ c: toParam(p.chapter) });
  if (p.verse !== undefined) q.set("v", String(p.verse));
  if (p.ms) q.set("ms", p.ms);
  if (p.ch !== undefined) q.set("ch", String(p.ch));
  if (p.today) q.set("today", "1");
  return pageUrl(`read/?${q}`);
}

/** What the reader's address asks for; a part that names nothing real is left out. */
export function readParams(search: string): ReadParams {
  const q = new URLSearchParams(search);
  const out: ReadParams = { chapter: fromParam(q.get("c") ?? ""), today: q.get("today") === "1" };
  const v = q.get("v");
  if (v !== null && /^(0|[1-9][0-9]*)$/.test(v)) out.verse = Number(v);
  const ms = q.get("ms");
  if (ms && MANUSCRIPTS.includes(ms)) out.ms = ms as Manuscript;
  const ch = q.get("ch");
  if (ch !== null && /^[1-9][0-9]?$/.test(ch) && Number(ch) <= 30) out.ch = Number(ch);
  return out;
}

/** A row's name for screen readers: "Matthew 6:9", "Psalm 3, title", "Psalm 9, title and verse 1". */
export function rowName(chapter: string, label: string): string {
  const [book, n] = chapter.split(" ");
  const name = `${NAMES[book as Book] ?? book} ${n}`;
  if (label === "Title") return `${name}, title`;
  if (label.startsWith("Title, ")) {
    const rest = label.slice("Title, ".length);
    return `${name}, title and ${rest.includes("–") ? "verses" : "verse"} ${rest}`;
  }
  return `${name}:${label}`;
}

/** The chapters before and after one, in the catalog's order, across books. */
export function adjacentChapters<T extends { key: string }>(chapters: readonly T[], key: string): { prev?: T; next?: T } {
  const i = chapters.findIndex((c) => c.key === key);
  const out: { prev?: T; next?: T } = {};
  if (i < 0) return out;
  if (i > 0) out.prev = chapters[i - 1];
  if (i < chapters.length - 1) out.next = chapters[i + 1];
  return out;
}
