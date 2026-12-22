// The course: its outline, the words each chapter teaches, each chapter's own file, the five steps of a chapter, and
// the little markup lesson text uses. The outline and the chapter files are ours (content/course/, CC BY-SA 4.0); the
// words are worked out from the treebank (data/treebank/course.json). Both are fetched at run time, like the data.
import { DataError, getJson } from "./data";
import type { ChapterProgress } from "./progress";
import { chapterLabel, chapterUrl, pageUrl, readUrl } from "./refs";
import { STANDALONE } from "./standalone";
import { DRAFTS } from "./status";
import { CU } from "../../scripts/slavonic.mjs";
import type { Catalog, CourseChapter, CourseOutline, CourseWords, Manuscript, OldChapter, OldGroup, Reading } from "./types";

/** A chapter's five steps, in textbook order, as the address names them (chapter/?n=3&s=lesson). */
export type Step = "lesson" | "words" | "reading" | "exercises" | "check";
export const STEPS: readonly Step[] = ["lesson", "words", "reading", "exercises", "check"];

export const loadOutline = () => getJson<CourseOutline>("course/outline.json", "content");
export const loadCourseWords = () => getJson<CourseWords>("treebank/course.json");

/** Where a chapter's own file is in the repository: chapterFile(3) is "content/course/03.json". */
export const chapterFile = (n: number): string => `content/course/${String(n).padStart(2, "0")}.json`;

/** A chapter's own file, content/course/NN.json: null while it isn't written. Any other failure is thrown. */
export async function loadChapter(n: number): Promise<CourseChapter | null> {
  try {
    return await getJson<CourseChapter>(chapterFile(n).slice("content/".length), "content");
  } catch (e) {
    // The copy that opens from its folder carries every file there is, so a file it can't read isn't written.
    if (e instanceof DataError && (e.status === 404 || STANDALONE)) return null;
    throw e;
  }
}

/** The steps of a chapter the learner has done: all of them once they have tested out of its part. */
export function stepsDone(p?: ChapterProgress): Set<Step> {
  return new Set(p ? STEPS.filter((s) => p.out !== undefined || p[s] !== undefined) : []);
}

/** The last chapter open to learners, so chapters 1 to this one are; the review build opens every chapter. */
export function openThrough(outline: CourseOutline, drafts: boolean = DRAFTS): number {
  return drafts ? outline.chapters[outline.chapters.length - 1].n : outline.open;
}

/** The first open chapter with a step not done. */
export function nextChapter(outline: CourseOutline, done: ChapterProgress[]): number | undefined {
  const by = new Map(done.map((c) => [c.n, c]));
  const open = openThrough(outline);
  return outline.chapters.find((c) => c.n <= open && stepsDone(by.get(c.n)).size < STEPS.length)?.n;
}

/** A reading as the learner sees it: "Matthew 6:9–10", "Luke 18:13", "Psalm 50 (51):3–11", or a whole "Psalm 140 (141)". */
export function readingLabel(r: Reading, catalog: Catalog): string {
  const name = chapterLabel(catalog.chapters.find((c) => c.key === r.chapter) ?? { key: r.chapter });
  if (r.from === undefined || r.to === undefined) return name;
  return r.from === r.to ? `${name}:${r.from}` : `${name}:${r.from}–${r.to}`;
}

const verseOf = (ref: string) => Number(ref.slice(ref.lastIndexOf(".") + 1));

/**
 * A manuscript's verse groups from verse `from` to verse `to` of the chapter: one verse when `to` is left out, and the
 * whole chapter when both are.
 */
export function groupsInRange(ch: OldChapter, ms: Manuscript, from?: number, to: number | undefined = from): OldGroup[] {
  const groups = ch.manuscripts[ms] ?? [];
  if (from === undefined || to === undefined) return groups;
  const own = `${ch.chapter}.`;
  return groups.filter((g) => g.refs.some((r) => r.startsWith(own) && verseOf(r) >= from && verseOf(r) <= to));
}

/** A piece of lesson text: its words, their language when they are Slavonic or Greek, and how they are set. */
export type Inline = { text: string; lang?: "cu" | "grc"; em?: true; strong?: true; href?: string };

const MARKUP = /\*\*(.+?)\*\*|\*(.+?)\*|\[([^\]]+)\]\(([^)\s]+)\)/gu;
// Cyrillic and its extensions, the vertical tilde, and Glagolitic; then Greek. A run is words of one script with their
// marks and the spaces between them.
export { CU };
const GRC = "\\u0370-\\u03FF\\u1F00-\\u1FFF";
const run = (letters: string) => `[${letters}][${letters}\\p{M}]*(?:\\s+[${letters}][${letters}\\p{M}]*)*`;
const SCRIPT = new RegExp(`(${run(CU)})|(${run(GRC)})`, "gu");

type Style = Omit<Inline, "text" | "lang">;

/** Text split into runs of Slavonic, of Greek and of anything else, each set as `style` says. */
function scripts(text: string, style: Style): Inline[] {
  const out: Inline[] = [];
  let at = 0;
  for (const m of text.matchAll(SCRIPT)) {
    if (m.index > at) out.push({ text: text.slice(at, m.index), ...style });
    out.push({ text: m[0], lang: m[1] ? "cu" : "grc", ...style });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push({ text: text.slice(at), ...style });
  return out;
}

/** Where a lesson's link points: verses of a reading, a dictionary word, or a chapter of the course. */
export type Link =
  | { kind: "read"; chapter: string; verse?: number; ms?: Manuscript }
  | { kind: "word"; l: string }
  | { kind: "chapter"; n: number }
  | { kind: "story"; id: string };

/** A link's target read: read:MATT.6.9@zogr, read:PS.140, word:L18ab257755, chapter:3 or story:sounds; undefined for anything else. */
export function parseLink(to: string): Link | undefined {
  const read = /^read:([A-Z]+)\.([1-9]\d*)(?:\.(\d+))?(?:@(marianus|zogr|psal-sin))?$/.exec(to);
  if (read) {
    const [, book, chapter, verse, ms] = read;
    return { kind: "read", chapter: `${book} ${chapter}`, ...(verse ? { verse: Number(verse) } : {}), ...(ms ? { ms: ms as Manuscript } : {}) };
  }
  const word = /^word:(L[0-9a-f]{10})$/.exec(to);
  if (word) return { kind: "word", l: word[1] };
  const chapter = /^chapter:([1-9]\d*)$/.exec(to);
  if (chapter) return { kind: "chapter", n: Number(chapter[1]) };
  const story = /^story:([a-z]+(?:-[a-z]+)*)$/.exec(to);
  return story ? { kind: "story", id: story[1] } : undefined;
}

/** Where a lesson's link goes on the site; nowhere for a target parseLink doesn't know. */
function target(to: string): string | undefined {
  const link = parseLink(to);
  if (!link) return undefined;
  if (link.kind === "word") return pageUrl(`word/?l=${link.l}`);
  if (link.kind === "chapter") return chapterUrl(link.n);
  if (link.kind === "story") return pageUrl(`story/#${link.id}`);
  return readUrl({ chapter: link.chapter, ...(link.verse !== undefined ? { verse: link.verse } : {}), ...(link.ms ? { ms: link.ms } : {}) });
}

/** The targets of a lesson text's links, as written. A link inside *em* or **strong** is no link, and isn't listed. */
export function linkTargets(text: string): string[] {
  return [...text.matchAll(MARKUP)].flatMap((m) => (m[4] !== undefined ? [m[4]] : []));
}

/**
 * Lesson text read for showing: *emphasis*, **strong**, and [links](read:MATT.6.9@zogr), with every run of Slavonic
 * and of Greek tagged with its language. A link of a kind it doesn't know is left as its text.
 */
export function inline(text: string): Inline[] {
  const out: Inline[] = [];
  let at = 0;
  for (const m of text.matchAll(MARKUP)) {
    if (m.index > at) out.push(...scripts(text.slice(at, m.index), {}));
    if (m[1] !== undefined) out.push(...scripts(m[1], { strong: true }));
    else if (m[2] !== undefined) out.push(...scripts(m[2], { em: true }));
    else {
      const href = target(m[4]);
      out.push(...scripts(m[3], href ? { href } : {}));
    }
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push(...scripts(text.slice(at), {}));
  return out;
}

/** Lesson text without its markup, as a page's title gives it. */
export function plainText(text: string): string {
  return inline(text).map((s) => s.text).join("");
}
