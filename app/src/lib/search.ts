// Search: dictionary words by any of their spellings, the verses of today's text that have a word,
// and verses by reference. Every key is a `fold`, as the pipeline made the search shards, so marks,
// titlos, old letters and evened-out sound changes don't matter.
import { fold } from "./fold";
import { headword } from "./notes";
import { chapterLabel, parseRefQuery } from "./refs";
import type { Lexicon, LexiconEntry, SearchShard } from "./types";

/** A dictionary word found: its lemma id, its entry, and whether one of its spellings is the query itself. */
export type WordHit = { lemma: string; entry: LexiconEntry; exact: boolean };

/** The most dictionary words one search lists. */
export const MAX_WORDS = 50;

/** The letters a keyboard may lack, in the order the letter keyboard shows them, then the titlo. */
export const LETTERS: readonly string[] = [
  "ѣ", "ѫ", "ѧ", "ѩ", "ѭ", "ꙗ", "ѥ", "ъ", "ь", "ꙑ", "і", "ѵ", "ѳ", "ѯ", "ѱ", "ѡ", "ꙋ", "ѕ", "҃",
];

/** The query's search key, or "" when it has fewer than two letters once folded. */
export function searchKey(query: string): string {
  const key = fold(query);
  return Array.from(key).length < 2 ? "" : key;
}

// A shard is JSON: look a key up only among its own entries, never the object's inherited names.
const lookUp = (shard: SearchShard, key: string): string[] => (Object.hasOwn(shard.keys, key) ? shard.keys[key] : []);

const settledHeadwords = new WeakMap<Lexicon, [string, string][]>();

/** Each settled dictionary word's id and folded headword, worked out once per lexicon. */
function headwordKeys(lex: Lexicon): [string, string][] {
  let keys = settledHeadwords.get(lex);
  if (!keys) {
    keys = Object.entries(lex.entries)
      .filter(([, e]) => headword(e).settled)
      .map(([id, e]): [string, string] => [id, fold(e.hw)]);
    settledHeadwords.set(lex, keys);
  }
  return keys;
}

/**
 * The dictionary words a query finds, at most MAX_WORDS: first those with a spelling that is the
 * query itself, then those whose headword starts with it, then those with any spelling that starts
 * with it, each group commonest first. Words whose dictionary form isn't settled are never listed.
 */
export function findWords(query: string, lex: Lexicon, shard: SearchShard): WordHit[] {
  const key = searchKey(query);
  if (!key) return [];
  const hits: WordHit[] = [];
  const listed = new Set<string>();
  const byRank = (a: string, b: string) => lex.entries[a].rank - lex.entries[b].rank || (a < b ? -1 : a > b ? 1 : 0);
  const add = (ids: Iterable<string>, exact: boolean) => {
    const fresh = new Set<string>();
    for (const id of ids) {
      if (!listed.has(id) && Object.hasOwn(lex.entries, id) && headword(lex.entries[id]).settled) fresh.add(id);
    }
    for (const id of [...fresh].sort(byRank)) {
      listed.add(id);
      hits.push({ lemma: id, entry: lex.entries[id], exact });
    }
  };
  add(lookUp(shard, key), true);
  add(headwordKeys(lex).filter(([, k]) => k.startsWith(key)).map(([id]) => id), false);
  add(Object.keys(shard.keys).filter((k) => k.startsWith(key)).flatMap((k) => shard.keys[k]), false);
  return hits.slice(0, MAX_WORDS);
}

/** The verses of today's text with a word the query spells, in canonical order: "MATT 6.9". */
export function findVerses(query: string, shard: SearchShard): string[] {
  const key = searchKey(query);
  return key ? lookUp(shard, key) : [];
}

export type ReferenceHit<T> = { chapter: T; verse?: number } | { missing: string };

/** A reference typed in search ("Mt 6:9", "пс 50"): its chapter here and the verse, or the key of a
 * chapter that isn't here; null when the query isn't a reference. The reader checks the verse. */
export function findReference<T extends { key: string }>(query: string, chapters: readonly T[]): ReferenceHit<T> | null {
  const ref = parseRefQuery(query);
  if (!ref) return null;
  const chapter = chapters.find((c) => c.key === ref.chapter);
  if (!chapter) return { missing: ref.chapter };
  return ref.verse === undefined ? { chapter } : { chapter, verse: ref.verse };
}

/** "There's no Matthew 29 here: Matthew has 28 chapters." */
export function noSuchChapter(key: string, chapters: readonly { key: string }[]): string {
  const book = key.slice(0, key.indexOf(" "));
  const count = chapters.filter((c) => c.key.startsWith(`${book} `)).length;
  const label = chapterLabel({ key });
  if (book === "PS") return `There's no ${label} here: the Psalter has ${count} psalms.`;
  return `There's no ${label} here: ${label.slice(0, label.lastIndexOf(" "))} has ${count} chapters.`;
}

/** The psalms here that most English Bibles number n, by the catalog's Hebrew numbers ("9–10" is both 9 and 10). */
export function psalmsByHebrew<T extends { key: string; hebrew?: string }>(n: number, chapters: readonly T[]): T[] {
  return chapters.filter((c) => c.key.startsWith("PS ") && c.hebrew !== undefined && c.hebrew.split("–").map(Number).includes(n));
}
