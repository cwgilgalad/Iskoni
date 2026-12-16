// Every data and content file reaches the browser through here, by fetch, at run time: no page or
// script carries the data itself, so no file mixes licenses. URLs are relative to the site's base
// path, so the same files could be bundled into a native app later.
import { carries, readByScript, STANDALONE } from "./standalone";
import type { Catalog, CatalogChapter, GreekLexicon, Lexicon } from "./types";

/** A file that couldn't be loaded: which one, and whether the reader seems to be offline. */
export class DataError extends Error {
  readonly path: string;
  readonly offline: boolean;
  readonly status?: number;

  constructor(path: string, offline: boolean, status?: number) {
    super(`Couldn't load ${path}${offline ? " (offline)" : status ? ` (HTTP ${status})` : ""}`);
    this.name = "DataError";
    this.path = path;
    this.offline = offline;
    this.status = status;
  }
}

const BASE = STANDALONE ? "" : import.meta.env.BASE_URL.endsWith("/") ? import.meta.env.BASE_URL : `${import.meta.env.BASE_URL}/`;

export function dataUrl(path: string, root: "data" | "content" = "data"): string {
  return `${BASE}${root}/${path}`;
}

const isOffline = () => typeof navigator !== "undefined" && navigator.onLine === false;

async function load(url: string, path: string, root: "data" | "content"): Promise<unknown> {
  if (STANDALONE) {
    // the copy carries every data file there is, but of our content only what is written so far
    if (root === "content" && !carries(path)) throw new DataError(path, false);
    return readByScript(url).catch(() => Promise.reject(new DataError(path, false)));
  }
  let response: Response;
  try {
    response = await fetch(url);
  } catch {
    throw new DataError(path, true);
  }
  if (!response.ok) throw new DataError(path, isOffline(), response.status);
  try {
    return await response.json();
  } catch {
    throw new DataError(path, isOffline(), response.status);
  }
}

const loaded = new Map<string, Promise<unknown>>();

/** A data file (or with root "content", one of ours), fetched once; a failed fetch is forgotten, so it can be retried. */
export function getJson<T>(path: string, root: "data" | "content" = "data"): Promise<T> {
  const url = dataUrl(path, root);
  let pending = loaded.get(url);
  if (!pending) {
    pending = load(url, path, root);
    loaded.set(url, pending);
    pending.catch(() => loaded.delete(url));
  }
  return pending as Promise<T>;
}

/** The chapter's bundle files that exist, as the catalog says. The links between old and today's words are the full notes' facts. */
export function chapterFiles(c: CatalogChapter): { old?: string; links?: string; elis?: string; public?: string } {
  const [book, n] = c.key.split(" ");
  const files: { old?: string; links?: string; elis?: string; public?: string } = {};
  if (c.files.old) files.old = `treebank/old/${book}/${n}.json`;
  if (c.files.links) files.links = `treebank/links/${book}/${n}.json`;
  if (c.files.elis) files.elis = `ponomar/elis/${book}/${n}.json`;
  if (c.files.public) files.public = `public/text/${book}/${n}.json`;
  return files;
}

export const loadCatalog = () => getJson<Catalog>("catalog.json");
export const loadLexicon = () => getJson<Lexicon>("treebank/lexicon.json");
export const loadGreekLexicon = () => getJson<GreekLexicon>("treebank/greek-lexicon.json");

/** The occurrences (and forms) shard of a lemma id: its characters 2-3, as the pipeline names it. */
export function shardOf(lemmaId: string): string {
  return lemmaId.slice(1, 3);
}

/** The search shard of a folded key: its first letter when it is between а and я, otherwise "_". */
export function searchShard(key: string): string {
  return key && key[0] >= "а" && key[0] <= "я" ? key[0] : "_";
}
