// Chapter keys ("MATT 6"), verse references ("MATT 6.9"), their labels, and references typed in search.
// In URLs a chapter key writes its space as a dot: "MATT.6". A Psalm's number is the Septuagint's.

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
  return c.hebrew ? `${name} (${c.hebrew})` : name;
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
