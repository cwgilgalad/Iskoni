// The service worker. It keeps the app itself when it installs (every page's shell, the scripts,
// styles, fonts and icons, the catalog, both dictionaries and our wording), so every page opens
// offline; and it keeps each data file the first time it is fetched, so every text you've opened
// opens again offline. The offline panel in Settings downloads whole collections into the same
// cache. scripts/sw.mjs bundles this file and writes the app's file list into it.
import { cleanupOutdatedCaches, matchPrecache, precacheAndRoute } from "workbox-precaching";
import { registerRoute } from "workbox-routing";
import { CacheFirst } from "workbox-strategies";
import { dataCacheName, dropChanged, type DataFile } from "./lib/cache";
import { offlineContent } from "./sw-content";

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: (string | { url: string; revision: string | null })[];
};

const scope = self.registration.scope;
const DATA = dataCacheName(scope);
const dataRoot = new URL("data/", scope).href;
const contentRoot = new URL("content/", scope).href;
/** Kept in the data cache beside the files: the data version they were last checked against. */
const CHECKED = new URL("data-version", scope).href;

// A page's address names its chapter or word in the query string: each is answered by its shell
precacheAndRoute(self.__WB_MANIFEST, { ignoreURLParametersMatching: [/.*/] });
cleanupOutdatedCaches();

// Our content files are all kept when this version installs, so the route above has answered every one that exists.
// Any other is a file not yet written, and a network that can't fetch it says it doesn't exist.
registerRoute(({ url }) => url.href.startsWith(contentRoot), ({ request }) => offlineContent(request, fetch));

// Data files come from the cache, or else from the network and are then kept. A download from the
// offline panel asks for "no-store": the panel keeps the file itself.
registerRoute(
  ({ url, request }) => url.href.startsWith(dataRoot) && request.cache !== "no-store",
  new CacheFirst({ cacheName: DATA }),
);

// A new version takes over once no page uses the old one; the first takes over at once
self.addEventListener("activate", (event) => event.waitUntil(Promise.all([self.clients.claim(), checkKept()])));

/** Checks the kept data files against this version's data, once for each new version of it. */
async function checkKept(): Promise<void> {
  const [list, version] = await Promise.all([matchPrecache("data-files.json"), matchPrecache("version.json")]);
  if (!list || !version) return;
  const { data } = (await version.json()) as { data: string };
  await dropChanged(await caches.open(DATA), (await list.json()) as DataFile[], data, dataRoot, CHECKED);
}
