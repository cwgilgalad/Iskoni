// The home page's books and their chapters, from the catalog, and how a chapter with no old text is
// named: Psalm 1 isn't in the Sinai Psalter, and Matthew 1 and 2 aren't in the old manuscripts.
import { BOOKS, chapterLabel } from "./refs";
import type { CatalogChapter } from "./types";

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
