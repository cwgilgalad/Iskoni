// What the pages and the service worker (src/sw.ts) share about keeping data files on the device.
// No imports: the service worker is bundled apart from the pages.

/** A data file as the build lists it in data-files.json: its path under data/, its size in bytes, and the start of its SHA-256. */
export type DataFile = { path: string; size: number; hash?: string };

/**
 * The cache that keeps the data files of the site at `scope`, the service worker's scope (the
 * site's base URL), so two sites on one origin never share or clear each other's files.
 */
export const dataCacheName = (scope: string): string => `iskoni-data-${scope}`;

type DataCache = Pick<Cache, "keys" | "match" | "delete" | "put">;

/**
 * After the data changes, drops each kept file that the new data changed or no longer has, so no
 * page ever mixes old and new files; the files that didn't change stay kept, downloads included.
 * `checked` is a key kept beside the files, holding the data version they were last checked
 * against, so an update of the app alone reads none of them.
 */
export async function dropChanged(cache: DataCache, files: DataFile[], version: string, dataRoot: string, checked: string): Promise<void> {
  const was = await cache.match(checked);
  if (was && (await was.text()) === version) return;
  const hashes = new Map(files.map((f) => [new URL(f.path, dataRoot).href, f.hash]));
  for (const request of await cache.keys()) {
    if (request.url === checked) continue;
    const kept = await cache.match(request);
    const hash = hashes.get(request.url);
    if (!kept || !hash || (await sha256(kept)) !== hash) await cache.delete(request);
  }
  await cache.put(checked, new Response(version));
}

/** The first 16 hex digits of the SHA-256 of a response's body, as data-files.json gives them. */
async function sha256(response: Response): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", await response.arrayBuffer()));
  return Array.from(digest, (b) => b.toString(16).padStart(2, "0")).join("").slice(0, 16);
}
