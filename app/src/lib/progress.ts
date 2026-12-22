// The learner's progress, kept on the device: their review cards, the chapter steps they have done,
// and a few values of the course. It lives in IndexedDB, through Dexie, loaded only when progress is
// opened. In the copy that opens from its folder, and where the browser refuses IndexedDB (some
// private windows), it lives in localStorage as one JSON value, changed with every change. Where
// that is refused too, it lasts only while the page is open, and `kept` says so.
import { STANDALONE } from "./standalone";
import type { Manuscript } from "./types";

/** The word where the learner met a card's word: its chapter, its old word, and the manuscript. */
export type CardContext = { c: string; t: string; ms: Manuscript };
/** How a card came to be: a chapter's words, reading or check, a tapped word, or testing out. */
export type From = "words" | "reading" | "check" | "tap" | "test";
export type StoredCard = {
  id: string; // "w:L18ab257755" or "f:zogr:3523813"
  kind: "w" | "f";
  lemma: string;
  ctx?: CardContext;
  from: From;
  chapter?: number;
  added: number; // ms since 1970
  first?: number; // ms of its first review
  // ts-fsrs's Card, with its dates as ms
  due: number;
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  state: 0 | 1 | 2 | 3;
  last_review?: number;
};
/** An exercise set or check finished: when, and how many of how many were right. */
export type Done = { at: number; right: number; of: number };
/**
 * A chapter's steps, each with when it was done, and when the learner tested out of the chapter's part, which counts
 * every step as done without a record of its own.
 */
export type ChapterProgress = {
  n: number;
  lesson?: number;
  words?: number;
  reading?: number;
  exercises?: Done;
  check?: Done;
  out?: number;
};

export interface Progress {
  /** "device" while progress is saved on the device; "page" when it lasts only while the page is open. */
  readonly kept: "device" | "page";
  cards(): Promise<StoredCard[]>;
  card(id: string): Promise<StoredCard | undefined>;
  putCards(cards: StoredCard[]): Promise<void>;
  chapters(): Promise<ChapterProgress[]>;
  putChapter(c: ChapterProgress): Promise<void>;
  /** Saves these steps of a chapter with those saved already, whatever another page saved since, and gives them all. */
  changeChapter(n: number, steps: Partial<Omit<ChapterProgress, "n">>): Promise<ChapterProgress>;
  meta<T>(key: string): Promise<T | undefined>;
  setMeta(key: string, value: unknown): Promise<void>;
}

export type ProgressEnv = {
  indexedDB?: IDBFactory | null;
  IDBKeyRange?: typeof IDBKeyRange;
  storage?: Pick<Storage, "getItem" | "setItem"> | null;
  persist?: () => Promise<boolean>;
};

const DATABASE = "iskoni";
export const STORAGE_KEY = "iskoni.progress";
/** What a page that shows progress says while it lasts only for the page. */
export const PAGE_ONLY = "This browser isn't letting Iskoni save your progress, so it lasts only while this page is open.";
/** Where progress saved in localStorage that can't be read is set aside, rather than written over. */
const UNREAD = "iskoni.progress.unread";

let page: Promise<Progress> | undefined;

/** The learner's progress. Without `env`, the browser's, opened once per page. */
export function openProgress(env?: ProgressEnv): Promise<Progress> {
  if (env) return open(env);
  page ??= open(browserEnv());
  return page;
}

async function open(env: ProgressEnv): Promise<Progress> {
  const store = (await inIndexedDB(env)) ?? inStorage(env.storage) ?? inMemory();
  return store.kept === "device" && env.persist ? asking(store, env.persist) : store;
}

function browserEnv(): ProgressEnv {
  const get = <T>(f: () => T): T | undefined => {
    try {
      return f() ?? undefined;
    } catch {
      return undefined; // a browser may throw on merely reading these
    }
  };
  const storage = get(() => globalThis.navigator?.storage);
  return {
    // the copy keeps progress in localStorage, which every browser we test keeps between the copy's pages; a
    // browser reading files from disk may refuse IndexedDB, as Firefox does
    indexedDB: STANDALONE ? null : (get(() => globalThis.indexedDB) ?? null),
    IDBKeyRange: get(() => globalThis.IDBKeyRange),
    storage: get(() => globalThis.localStorage) ?? null,
    persist: storage?.persist ? () => storage.persist() : undefined,
  };
}

async function inIndexedDB(env: ProgressEnv): Promise<Progress | undefined> {
  if (!env.indexedDB) return undefined;
  try {
    const { default: Dexie } = await import("dexie");
    const db = new Dexie(DATABASE, { indexedDB: env.indexedDB, IDBKeyRange: env.IDBKeyRange });
    db.version(1).stores({ cards: "id, due, lemma", chapters: "n", meta: "key" });
    await db.open();
    const cards = db.table<StoredCard, string>("cards");
    const chapters = db.table<ChapterProgress, number>("chapters");
    const meta = db.table<{ key: string; value: unknown }, string>("meta");
    return {
      kept: "device",
      cards: () => cards.toArray(),
      card: (id) => cards.get(id),
      putCards: async (list) => void (await cards.bulkPut(list)),
      chapters: () => chapters.toArray(),
      putChapter: async (c) => void (await chapters.put(c)),
      changeChapter: (n, steps) =>
        db.transaction("rw", chapters, async () => {
          const next = { ...((await chapters.get(n)) ?? { n }), ...steps };
          await chapters.put(next);
          return next;
        }),
      async meta<T>(key: string) {
        return (await meta.get(key))?.value as T | undefined;
      },
      setMeta: async (key, value) => void (await meta.put({ key, value })),
    };
  } catch {
    return undefined;
  }
}

/** Progress as localStorage keeps it. */
type Saved = { v: 1; cards: StoredCard[]; chapters: ChapterProgress[]; meta: [string, unknown][] };

/**
 * Progress in localStorage, which every page of the site shares: each call reads what is stored at that moment, and
 * each change is made to it, so pages open at the same time keep each other's changes. Once a save fails (the storage
 * is full), progress is kept for this page only, as it was.
 */
function inStorage(storage: ProgressEnv["storage"]): Progress | undefined {
  if (!storage) return undefined;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    // also proves that writing works
    if (raw !== null && !readSaved(raw)) storage.setItem(UNREAD, raw);
    else storage.setItem(STORAGE_KEY, raw ?? JSON.stringify(empty()));
  } catch {
    return undefined;
  }
  /** What is stored now. Saved progress that can't be read counts as none, and is set aside before a change is
   * written over it. */
  const stored = (changing: boolean): Saved => {
    const raw = storage.getItem(STORAGE_KEY);
    const saved = readSaved(raw);
    if (changing && raw !== null && !saved) storage.setItem(UNREAD, raw);
    return saved ?? empty();
  };
  const save = (s: Saved) => storage.setItem(STORAGE_KEY, JSON.stringify(s));
  let page: Progress | undefined;
  const now = () => page ?? held(stored(false), save);
  const change = async <T>(make: (p: Progress) => Promise<T>): Promise<T> => {
    const p = page ?? held(stored(true), save);
    const made = await make(p);
    if (p.kept === "page") page = p;
    return made;
  };
  return {
    get kept() {
      return page ? "page" : "device";
    },
    cards: () => now().cards(),
    card: (id) => now().card(id),
    putCards: (list) => change((p) => p.putCards(list)),
    chapters: () => now().chapters(),
    putChapter: (c) => change((p) => p.putChapter(c)),
    changeChapter: (n, steps) => change((p) => p.changeChapter(n, steps)),
    meta: (key) => now().meta(key),
    setMeta: (key, value) => change((p) => p.setMeta(key, value)),
  };
}

function inMemory(): Progress {
  return held(empty(), undefined);
}

function empty(): Saved {
  return { v: 1, cards: [], chapters: [], meta: [] };
}

function readSaved(raw: string | null): Saved | undefined {
  if (raw === null) return undefined;
  try {
    const s = JSON.parse(raw) as Partial<Saved> | null;
    const ok = s?.v === 1 && Array.isArray(s.cards) && Array.isArray(s.chapters) && Array.isArray(s.meta);
    return ok ? (s as Saved) : undefined;
  } catch {
    return undefined;
  }
}

/** Progress held in this page, and saved with `save` after every change, if given. A save that
 * fails (the storage is full) leaves progress kept for the page only. */
function held(saved: Saved, save: ((s: Saved) => void) | undefined): Progress {
  const cards = new Map(saved.cards.map((c) => [c.id, c]));
  const chapters = new Map(saved.chapters.map((c) => [c.n, c]));
  const meta = new Map(saved.meta);
  let kept: "device" | "page" = save ? "device" : "page";
  const write = () => {
    if (kept === "page" || !save) return;
    try {
      save({ v: 1, cards: [...cards.values()], chapters: [...chapters.values()], meta: [...meta] });
    } catch {
      kept = "page";
    }
  };
  const copy = <T>(x: T): T => structuredClone(x);
  return {
    get kept() {
      return kept;
    },
    cards: async () => [...cards.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)).map(copy),
    card: async (id) => (cards.has(id) ? copy(cards.get(id)) : undefined),
    putCards: async (list) => {
      for (const c of list) cards.set(c.id, copy(c));
      write();
    },
    chapters: async () => [...chapters.values()].sort((a, b) => a.n - b.n).map(copy),
    putChapter: async (c) => {
      chapters.set(c.n, copy(c));
      write();
    },
    changeChapter: async (n, steps) => {
      const next = { ...(chapters.get(n) ?? { n }), ...copy(steps) };
      chapters.set(n, next);
      write();
      return copy(next);
    },
    async meta<T>(key: string) {
      return (meta.has(key) ? copy(meta.get(key)) : undefined) as T | undefined;
    },
    setMeta: async (key, value) => {
      meta.set(key, copy(value));
      write();
    },
  };
}

/** The store, asking the browser once, at the first save, to keep the data, and recording its answer. */
function asking(store: Progress, persist: () => Promise<boolean>): Progress {
  let asked = false;
  const ask = () => {
    if (asked) return;
    asked = true;
    // not awaited: a browser may wait for the learner to answer a prompt
    void persist()
      .catch(() => false)
      .then((answer) => store.setMeta("persisted", answer))
      .catch(() => undefined);
  };
  return {
    get kept() {
      return store.kept;
    },
    cards: () => store.cards(),
    card: (id) => store.card(id),
    putCards: async (list) => {
      await store.putCards(list);
      ask();
    },
    chapters: () => store.chapters(),
    putChapter: async (c) => {
      await store.putChapter(c);
      ask();
    },
    changeChapter: async (n, steps) => {
      const next = await store.changeChapter(n, steps);
      ask();
      return next;
    },
    meta: <T>(key: string) => store.meta<T>(key),
    setMeta: async (key, value) => {
      await store.setMeta(key, value);
      ask();
    },
  };
}
