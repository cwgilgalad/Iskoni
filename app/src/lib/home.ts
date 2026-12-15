// The home page's books and their chapters, from the catalog, and how a chapter with no old text is
// named: Psalm 1 isn't in the Sinai Psalter, and Matthew 1 and 2 aren't in the old manuscripts. And its
// line about the course.
import { nextChapter } from "./course";
import type { ChapterProgress } from "./progress";
import { BOOKS, chapterLabel, chapterUrl, pageUrl } from "./refs";
import type { CatalogChapter, CourseOutline } from "./types";

export type Book = (typeof BOOKS)[number];
export type HomeBook = { book: Book; name: string; chapters: CatalogChapter[] };

const NAMES: Readonly<Record<Book, string>> = { MATT: "Matthew", MARK: "Mark", LUKE: "Luke", JOHN: "John", PS: "Psalms" };

const bookOf = (key: string) => key.slice(0, key.indexOf(" ")) as Book;
const numberOf = (key: string) => Number(key.slice(key.indexOf(" ") + 1));
const missingFrom = (book: Book) => (book === "PS" ? "the Sinai Psalter" : "the old manuscripts");

/** The five books, in order, each with its chapters in order. */
export function books(chapters: readonly CatalogChapter[]): HomeBook[] {
  return BOOKS.map((book) => ({
    book,
    name: NAMES[book],
    chapters: chapters.filter((c) => bookOf(c.key) === book).sort((a, b) => numberOf(a.key) - numberOf(b.key)),
  }));
}

/** A chapter's name for its link: "Psalm 50 (51)", "Psalm 1, not in the Sinai Psalter". */
export function chapterName(c: CatalogChapter): string {
  return c.old.length ? chapterLabel(c) : `${chapterLabel(c)}, not in ${missingFrom(bookOf(c.key))}`;
}

/** The line under a book's chapters naming those with no old text, or undefined when there are none. */
export function noOldNote(book: Book, chapters: readonly CatalogChapter[]): string | undefined {
  const missing = chapters.filter((c) => !c.old.length).map((c) => String(numberOf(c.key)));
  if (!missing.length) return undefined;
  if (missing.length === 1) {
    return `${book === "PS" ? "Psalm" : NAMES[book]} ${missing[0]} isn't in ${missingFrom(book)}: it shows today's text only.`;
  }
  const list = `${missing.slice(0, -1).join(", ")} and ${missing[missing.length - 1]}`;
  return `${NAMES[book]} ${list} aren't in ${missingFrom(book)}: they show today's text only.`;
}

/** The home page's line about the course: an invitation, or where to go on with how many cards are due today. */
export type CourseLine = { kind: "newcomer" } | { kind: "going"; go: { text: string; href: string }; due: number };

/**
 * The line for a learner with these chapters and cards, `due` of them due today: a newcomer is invited; a learner
 * goes on with the next chapter, or to the course while no chapter is begun, when every chapter written so far is
 * done, or when the outline couldn't be loaded.
 */
export function courseLine(outline: CourseOutline | undefined, chapters: ChapterProgress[], cards: number, due: number): CourseLine {
  if (!cards && !chapters.length) return { kind: "newcomer" };
  const next = outline && chapters.length ? nextChapter(outline, chapters) : undefined;
  const go =
    next !== undefined
      ? { text: `Continue with chapter ${next}`, href: chapterUrl(next) }
      : { text: chapters.length ? "The course" : "Start the course", href: pageUrl("course/") };
  return { kind: "going", go, due };
}
