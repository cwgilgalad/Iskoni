import { createHash } from "node:crypto";
import { readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, test } from "vitest";
import { dataFiles } from "../../scripts/sw.mjs";
import { dropChanged } from "../../src/lib/cache";
import { chapterFiles } from "../../src/lib/data";
import { collections, formatSize } from "../../src/lib/offline";
import type { Catalog } from "../../src/lib/types";
import { DATA, hasData, readData, tmpDir } from "./helpers";

/** Every file under `root` with its size, as the build lists them. */
function listed(root: string): { path: string; size: number }[] {
  const out: { path: string; size: number }[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      const stat = statSync(path);
      if (stat.isDirectory()) walk(path);
      else out.push({ path: relative(root, path).split(sep).join("/"), size: stat.size });
    }
  };
  walk(root);
  return out;
}

const chapter = (key: string, old = true) =>
  ({ key, files: { old, elis: true, public: true, links: old }, gaps: [], old: [], verses: 1 }) as unknown as Catalog["chapters"][number];

describe.skipIf(!hasData)("with the data the site serves", () => {
  test("collections hold every file the catalog names, links included", () => {
    const catalog = readData<Catalog>("catalog.json")!;
    const files = listed(DATA);
    const c = collections(catalog, files);
    const gospels = new Set(c.gospels.paths);
    const psalter = new Set(c.psalter.paths);
    for (const ch of catalog.chapters) {
      for (const path of Object.values(chapterFiles(ch))) {
        expect(ch.key.startsWith("PS ") ? psalter.has(path) : gospels.has(path), path).toBe(true);
      }
    }
    const all = [...c.gospels.paths, ...c.psalter.paths, ...c.dictionary.paths];
    expect(new Set(all).size).toBe(all.length);
    expect(all.filter((p) => p.includes("links/")).length).toBe(catalog.chapters.filter((c) => c.files.links).length);
    const exists = new Set(files.map((f) => f.path));
    expect(all.filter((p) => !exists.has(p))).toEqual([]);
    // the dictionary is every file of the occurrences, forms and both searches
    const dictionary = files.map((f) => f.path).filter((p) => /^(treebank\/(occ|forms|search)|ponomar\/search)\//.test(p));
    expect([...c.dictionary.paths].sort()).toEqual(dictionary.sort());
    // the files the app keeps with itself are in no collection
    for (const kept of ["catalog.json", "treebank/lexicon.json", "treebank/greek-lexicon.json"]) expect(all).not.toContain(kept);
  });
});

test("the Gospels download holds the links between old and today's words", () => {
  const root = tmpDir({
    "treebank/links/MATT/6.json": "123456",
    "treebank/links/PS/50.json": "1234567",
    "treebank/old/MATT/6.json": "1",
    "treebank/old/PS/50.json": "1",
  });
  const catalog = { chapters: [chapter("MATT 1", false), chapter("MATT 6"), chapter("PS 50")], texts: {} } as unknown as Catalog;
  const c = collections(catalog, dataFiles(root));
  // each download holds the links of its own chapters, and a chapter without them names none
  expect(c.gospels.paths).toContain("treebank/links/MATT/6.json");
  expect(c.gospels.paths).not.toContain("treebank/links/PS/50.json");
  expect(c.psalter.paths).toContain("treebank/links/PS/50.json");
  expect(c.gospels.paths.filter((p) => p.includes("links/"))).toEqual(["treebank/links/MATT/6.json"]);
  expect(c.gospels.bytes).toBe(6 + 1);
  expect(c.psalter.bytes).toBe(7 + 1);
});

test("sizes add up from data-files.json", () => {
  const root = tmpDir({
    "catalog.json": "{}",
    "treebank/lexicon.json": "{\"entries\":{}}",
    "ponomar/elis/MATT/1.json": "1",
    "public/text/MATT/1.json": "22",
    "treebank/old/MATT/6.json": "333",
    "ponomar/elis/MATT/6.json": "4444",
    "public/text/MATT/6.json": "55555",
    "treebank/links/MATT/6.json": "links are not read by the app",
    "treebank/old/PS/50.json": "666666",
    "ponomar/elis/PS/50.json": "7777777",
    "public/text/PS/50.json": "88888888",
    "treebank/occ/18.json": "a",
    "treebank/forms/18.json": "bb",
    "treebank/search/а.json": "ccc",
    "ponomar/search/а.json": "дд",
  });
  const files = dataFiles(root);
  // the build's list: every file, its size in bytes, and the start of its SHA-256
  expect(files.find((f) => f.path === "treebank/old/MATT/6.json")).toEqual({
    path: "treebank/old/MATT/6.json",
    size: 3,
    hash: createHash("sha256").update("333").digest("hex").slice(0, 16),
  });
  // a size is in bytes, not letters, and a path keeps its own letters
  expect(files.find((f) => f.path === "ponomar/search/а.json")?.size).toBe(4);
  const catalog = { chapters: [chapter("MATT 1", false), chapter("MATT 6"), chapter("PS 50")], texts: {} } as unknown as Catalog;
  const c = collections(catalog, files);
  expect(c.gospels).toEqual({
    paths: [
      "ponomar/elis/MATT/1.json",
      "public/text/MATT/1.json",
      "treebank/old/MATT/6.json",
      "treebank/links/MATT/6.json",
      "ponomar/elis/MATT/6.json",
      "public/text/MATT/6.json",
    ],
    bytes: 1 + 2 + 3 + "links are not read by the app".length + 4 + 5,
  });
  expect(c.psalter.bytes).toBe(6 + 7 + 8);
  expect(c.dictionary.bytes).toBe(1 + 2 + 3 + 4);
  expect(c.dictionary.paths.sort()).toEqual(["ponomar/search/а.json", "treebank/forms/18.json", "treebank/occ/18.json", "treebank/search/а.json"]);
});

test("a size reads in megabytes, or kilobytes when it is small", () => {
  expect(formatSize(21_183_405)).toBe("21.2 MB");
  expect(formatSize(7_480_000)).toBe("7.5 MB");
  expect(formatSize(480_000)).toBe("480 KB");
  expect(formatSize(999)).toBe("1 KB");
});

/** A cache in memory, as the service worker's cache behaves, that counts the files it reads. */
function memoryCache(files: Record<string, string>) {
  const items = new Map(Object.entries(files));
  const url = (r: RequestInfo | URL) => new Request(r).url;
  const cache = {
    reads: 0,
    keys: async () => [...items.keys()].map((u) => new Request(u)),
    match: async (r: RequestInfo | URL) => {
      cache.reads++;
      const body = items.get(url(r));
      return body === undefined ? undefined : new Response(body);
    },
    delete: async (r: RequestInfo | URL) => items.delete(url(r)),
    put: async (r: RequestInfo | URL, response: Response) => void items.set(url(r), await response.text()),
    urls: () => [...items.keys()].sort(),
  };
  return cache;
}

test("after the data changes, kept files that changed or are gone are dropped, and the rest stay kept", async () => {
  const root = "https://example.org/Iskoni/data/";
  const checked = "https://example.org/Iskoni/data-version";
  const sha = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 16);
  const cache = memoryCache({
    [`${root}treebank/old/MATT/6.json`]: "unchanged",
    [`${root}public/text/MATT/6.json`]: "old wording",
    [`${root}treebank/search/%D0%B0.json`]: "a search shard",
    [`${root}treebank/old/MATT/29.json`]: "a chapter the data no longer has",
  });
  const files = [
    { path: "treebank/old/MATT/6.json", size: 9, hash: sha("unchanged") },
    { path: "public/text/MATT/6.json", size: 11, hash: sha("new wording") },
    { path: "treebank/search/а.json", size: 14, hash: sha("a search shard") },
  ];
  await dropChanged(cache, files, "v2", root, checked);
  expect(cache.urls()).toEqual([`${root}treebank/old/MATT/6.json`, `${root}treebank/search/%D0%B0.json`, checked].sort());
  // checked once against this data, the files aren't read again
  cache.reads = 0;
  await dropChanged(cache, files, "v2", root, checked);
  expect(cache.reads).toBe(1);
  // new data: checked again
  await dropChanged(cache, [], "v3", root, checked);
  expect(cache.urls()).toEqual([checked]);
});
