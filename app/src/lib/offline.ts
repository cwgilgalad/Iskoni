// Offline reading, the pages' side. The service worker (src/sw.ts) keeps the app itself and each
// data file the first time it is fetched; the offline panel in Settings downloads whole
// collections into the same cache. The app works without any of this: it is an addition.
import { dataCacheName, type DataFile } from "./cache";
import { chapterFiles, DataError, dataUrl } from "./data";
import { pageUrl } from "./refs";
import { STANDALONE } from "./standalone";
import type { Catalog } from "./types";

export type CollectionName = "gospels" | "psalter" | "dictionary";
export type Collection = { paths: string[]; bytes: number };

const GOSPELS = new Set(["MATT", "MARK", "LUKE", "JOHN"]);
/** The dictionary's files: the occurrences and forms of every dictionary word, and both searches. */
const DICTIONARY = /^(?:treebank\/(?:occ|forms|search)|ponomar\/search)\//;

/**
 * What each download holds, with its size: the Gospels' and the Psalter's chapter files (as the
 * catalog names them, with the links between old and today's words that give today's words their
 * full notes), and the dictionary with search. The catalog and both dictionaries' entries come with the app.
 */
export function collections(catalog: Catalog, files: DataFile[]): Record<CollectionName, Collection> {
  const size = new Map(files.map((f) => [f.path, f.size]));
  const out: Record<CollectionName, Collection> = {
    gospels: { paths: [], bytes: 0 },
    psalter: { paths: [], bytes: 0 },
    dictionary: { paths: [], bytes: 0 },
  };
  const add = (c: Collection, path: string) => {
    c.paths.push(path);
    c.bytes += size.get(path) ?? 0;
  };
  for (const chapter of catalog.chapters) {
    const book = chapter.key.split(" ")[0];
    const c = book === "PS" ? out.psalter : GOSPELS.has(book) ? out.gospels : undefined;
    if (c) for (const path of Object.values(chapterFiles(chapter))) add(c, path);
  }
  for (const f of files) if (DICTIONARY.test(f.path)) add(out.dictionary, f.path);
  return out;
}

/** A size for people: megabytes with one decimal, or whole kilobytes under a megabyte. */
export function formatSize(bytes: number): string {
  return bytes >= 999_500 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1e3))} KB`;
}

/** The site's base URL, which is the service worker's scope. */
const scope = () => new URL(pageUrl(""), location.href).href;
const dataRoot = () => new URL(dataUrl(""), location.href).href;

/** The build's list of data files, with their sizes. */
export async function loadDataFiles(): Promise<DataFile[]> {
  let response: Response;
  try {
    response = await fetch(pageUrl("data-files.json"));
  } catch {
    throw new DataError("data-files.json", true);
  }
  if (!response.ok) throw new DataError("data-files.json", navigator.onLine === false, response.status);
  return (await response.json()) as DataFile[];
}

/** The data files kept on this device, as paths under data/. */
export async function keptPaths(): Promise<Set<string>> {
  const root = dataRoot();
  const cache = await caches.open(dataCacheName(scope()));
  return new Set(
    (await cache.keys()).map((r) => r.url).filter((u) => u.startsWith(root)).map((u) => decodeURIComponent(u.slice(root.length))),
  );
}

export type SaveResult = { failed: number; full: boolean };

/**
 * Fetches each data file and keeps it, six at a time, calling `onEach` as each one ends. It asks
 * for "no-store", so the service worker leaves the file to this page and the browser's own cache
 * keeps no second copy. Says how many failed, and whether the device ran out of room.
 */
export async function saveFiles(paths: string[], onEach?: () => void): Promise<SaveResult> {
  const cache = await caches.open(dataCacheName(scope()));
  let next = 0;
  let failed = 0;
  let full = false;
  const worker = async () => {
    while (next < paths.length) {
      const url = dataUrl(paths[next++]);
      try {
        const response = await fetch(url, { cache: "no-store" });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        await cache.put(url, response);
      } catch (error) {
        failed++;
        if (error instanceof DOMException && error.name === "QuotaExceededError") full = true;
      }
      onEach?.();
    }
  };
  await Promise.all(Array.from({ length: Math.min(6, paths.length) }, worker));
  return { failed, full };
}

/**
 * Registers the service worker, in the built site only, once the page has loaded. The first time it
 * takes over a page, the data files that page loaded before then are fetched again through it, so
 * it keeps them too: the first chapter anyone opens opens again offline.
 */
export function registerOffline(): void {
  if (STANDALONE || !import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  const sw = navigator.serviceWorker;
  if (!sw.controller) {
    sw.addEventListener(
      "controllerchange",
      () => {
        const root = dataRoot();
        const loaded = performance.getEntriesByType("resource").map((e) => e.name).filter((u) => u.startsWith(root));
        for (const url of new Set(loaded)) fetch(url).catch(() => {});
      },
      { once: true },
    );
  }
  const register = () => void sw.register(pageUrl("sw.js"), { scope: pageUrl("") }).catch(() => {});
  if (document.readyState === "complete") register();
  else addEventListener("load", register, { once: true });
}
