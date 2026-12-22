import { afterEach, describe, expect, test, vi } from "vitest";
import { IDBFactory, IDBKeyRange } from "fake-indexeddb";
import { openProgress, type StoredCard } from "../../src/lib/progress";
import { store } from "./helpers";

const DAY = 1_765_800_000_000;

const card = (id: string, extra: Partial<StoredCard> = {}): StoredCard => ({
  id, kind: "w", lemma: "L18ab257755", from: "words", chapter: 2, added: DAY, due: DAY,
  stability: 0, difficulty: 0, elapsed_days: 0, scheduled_days: 0, learning_steps: 0, reps: 0, lapses: 0,
  state: 0, ...extra,
});

/** An IndexedDB that refuses to open, as Firefox does for a page opened from disk. */
const refused = {
  open: () => {
    throw new DOMException("The operation is insecure.", "SecurityError");
  },
} as unknown as IDBFactory;

/** A localStorage that refuses too. */
const denied = {
  getItem: () => {
    throw new DOMException("The operation is insecure.", "SecurityError");
  },
  setItem: () => {
    throw new DOMException("The operation is insecure.", "SecurityError");
  },
};

test("cards and chapters are kept between openings", async () => {
  const indexedDB = new IDBFactory();
  const first = await openProgress({ indexedDB, IDBKeyRange, storage: null });
  expect(first.kept).toBe("device");
  const form = card("f:zogr:3523813", { kind: "f", ctx: { c: "MATT 6", t: "zogr:3523813", ms: "zogr" } });
  await first.putCards([card("w:L18ab257755"), form]);
  await first.putChapter({ n: 2, lesson: DAY });
  await first.setMeta("newPerDay", 30);

  const again = await openProgress({ indexedDB, IDBKeyRange, storage: null });
  expect((await again.cards()).map((c) => c.id)).toEqual(["f:zogr:3523813", "w:L18ab257755"]);
  expect(await again.card("f:zogr:3523813")).toEqual(form);
  expect(await again.card("w:L0000000000")).toBeUndefined();
  expect(await again.chapters()).toEqual([{ n: 2, lesson: DAY }]);
  expect(await again.meta("newPerDay")).toBe(30);
  expect(await again.meta("nothing")).toBeUndefined();
});

test("putting a card again replaces it", async () => {
  const p = await openProgress({ indexedDB: new IDBFactory(), IDBKeyRange, storage: null });
  await p.putCards([card("w:L18ab257755")]);
  await p.putCards([card("w:L18ab257755", { reps: 1, state: 2, last_review: DAY })]);
  expect(await p.cards()).toEqual([card("w:L18ab257755", { reps: 1, state: 2, last_review: DAY })]);
  await p.putChapter({ n: 3, lesson: DAY });
  await p.putChapter({ n: 3, lesson: DAY, words: DAY + 1 });
  expect(await p.chapters()).toEqual([{ n: 3, lesson: DAY, words: DAY + 1 }]);
});

test("with IndexedDB refused, progress is kept in localStorage", async () => {
  const storage = store(null);
  const p = await openProgress({ indexedDB: refused, IDBKeyRange, storage });
  expect(p.kept).toBe("device");
  await p.putCards([card("w:L18ab257755")]);
  await p.putChapter({ n: 1, words: DAY });
  await p.setMeta("newPerDay", 10);
  expect([...storage.saved.keys()]).toEqual(["iskoni.progress"]);

  const again = await openProgress({ indexedDB: refused, IDBKeyRange, storage });
  expect(await again.cards()).toEqual([card("w:L18ab257755")]);
  expect(await again.chapters()).toEqual([{ n: 1, words: DAY }]);
  expect(await again.meta("newPerDay")).toBe(10);
  expect((await openProgress({ indexedDB: null, storage })).kept).toBe("device");    // no IndexedDB at all
});

test("two pages open at once on localStorage keep each other's changes", async () => {
  const storage = store(null);
  // a reader and a review, both opened before either saves
  const reader = await openProgress({ indexedDB: null, storage });
  const review = await openProgress({ indexedDB: null, storage });
  await review.putCards([card("w:A", { reps: 1 })]);
  await reader.putCards([card("w:B")]);
  await review.putChapter({ n: 1, words: DAY });
  await reader.putChapter({ n: 2, lesson: DAY });
  await review.setMeta("exported", DAY);
  await reader.setMeta("reminded", DAY);
  // each page sees what the other saved since it opened, and so does a page opened later
  for (const p of [reader, review, await openProgress({ indexedDB: null, storage })]) {
    expect((await p.cards()).map((c) => [c.id, c.reps])).toEqual([["w:A", 1], ["w:B", 0]]);
    expect(await p.card("w:A")).toMatchObject({ reps: 1 });
    expect(await p.chapters()).toEqual([{ n: 1, words: DAY }, { n: 2, lesson: DAY }]);
    expect([await p.meta("exported"), await p.meta("reminded")]).toEqual([DAY, DAY]);
  }
});

describe("changing a chapter", () => {
  const anew = () => {
    const indexedDB = new IDBFactory();
    const storage = store(null);
    return {
      "in IndexedDB": () => openProgress({ indexedDB, IDBKeyRange, storage: null }),
      "in localStorage": () => openProgress({ indexedDB: null, storage }),
      "in this page only": ((p) => () => p)(openProgress({ indexedDB: null, storage: null })),
    };
  };
  test.each(["in IndexedDB", "in localStorage", "in this page only"] as const)("%s keeps the steps another page did since", async (where) => {
    const open = anew()[where];
    // the lesson's page, and the new words' page opened from it
    const [lesson, words] = [await open(), await open()];
    expect(await words.changeChapter(2, { words: DAY })).toEqual({ n: 2, words: DAY });
    expect(await lesson.changeChapter(2, { lesson: DAY + 1 })).toEqual({ n: 2, words: DAY, lesson: DAY + 1 });
    expect(await words.changeChapter(2, { words: DAY + 2 })).toEqual({ n: 2, words: DAY + 2, lesson: DAY + 1 });
    await words.changeChapter(3, { out: DAY });
    expect(await (await open()).chapters()).toEqual([{ n: 2, words: DAY + 2, lesson: DAY + 1 }, { n: 3, out: DAY }]);
  });
});

test("saved progress that can't be read is set aside, not lost", async () => {
  const storage = store(null);
  storage.saved.set("iskoni.progress", "{not json");
  const p = await openProgress({ indexedDB: null, storage });
  expect(await p.cards()).toEqual([]);
  await p.putCards([card("w:L18ab257755")]);
  expect(storage.saved.get("iskoni.progress.unread")).toBe("{not json");
});

test("opening and reading write nothing over saved progress that can't be read", async () => {
  const storage = store(null);
  storage.saved.set("iskoni.progress", '{"v":2}'); // say, a newer Iskoni's
  const p = await openProgress({ indexedDB: null, storage });
  expect([await p.cards(), await p.chapters(), await p.meta("exported")]).toEqual([[], [], undefined]);
  expect(storage.saved.get("iskoni.progress")).toBe('{"v":2}');
});

test("with both refused, progress lasts for the page and says so", async () => {
  const p = await openProgress({ indexedDB: refused, IDBKeyRange, storage: denied });
  expect(p.kept).toBe("page");
  await p.putCards([card("w:L18ab257755")]);
  await p.putChapter({ n: 1, lesson: DAY });
  expect(await p.cards()).toEqual([card("w:L18ab257755")]);
  expect(await p.chapters()).toEqual([{ n: 1, lesson: DAY }]);
  expect((await openProgress({ indexedDB: null, storage: null })).kept).toBe("page");
});

test("what a caller does to a card it was given doesn't change what is kept", async () => {
  const p = await openProgress({ indexedDB: null, storage: store(null) });
  const mine = card("w:L18ab257755");
  await p.putCards([mine]);
  mine.reps = 9;
  const got = await p.card("w:L18ab257755");
  got!.reps = 7;
  expect((await p.card("w:L18ab257755"))!.reps).toBe(0);
});

test("the first save asks the browser to keep the data, once", async () => {
  const persist = vi.fn(async () => true);
  const p = await openProgress({ indexedDB: new IDBFactory(), IDBKeyRange, storage: null, persist });
  await p.cards();
  expect(persist).not.toHaveBeenCalled();                  // reading isn't saving
  await p.putCards([card("w:L18ab257755")]);
  await p.putChapter({ n: 1, lesson: DAY });
  expect(persist).toHaveBeenCalledTimes(1);
  await vi.waitFor(async () => expect(await p.meta("persisted")).toBe(true));
  expect(persist).toHaveBeenCalledTimes(1);                // recording the answer doesn't ask again
});

test("progress kept only for the page doesn't ask the browser to keep it", async () => {
  const persist = vi.fn(async () => true);
  const p = await openProgress({ indexedDB: null, storage: null, persist });
  await p.putCards([card("w:L18ab257755")]);
  expect(persist).not.toHaveBeenCalled();
});

describe("in the copy that opens from its folder", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  test("progress is kept in localStorage, which every browser shares between its pages, even with IndexedDB there", async () => {
    vi.stubEnv("PUBLIC_ISKONI_STANDALONE", "1");
    const storage = store(null);
    vi.stubGlobal("indexedDB", new IDBFactory());
    vi.stubGlobal("IDBKeyRange", IDBKeyRange);
    vi.stubGlobal("localStorage", storage);
    vi.resetModules(); // the modules read the copy's settings as they load
    const progress = await import("../../src/lib/progress");
    const p = await progress.openProgress();
    await p.putCards([card("w:L18ab257755")]);
    expect(p.kept).toBe("device");
    const saved = JSON.parse(storage.saved.get("iskoni.progress") ?? "null");
    expect(saved?.cards.map((c: StoredCard) => c.id)).toEqual(["w:L18ab257755"]);
  });
});
