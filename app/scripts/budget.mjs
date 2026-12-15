// The size budgets, measured on the built site, compressed with gzip -9:
// - the first visit, not counting fonts: the home page and what it loads (its scripts and their
//   static imports, its styles, boot.js, the icon, the manifest and the service worker) and the
//   catalog its island fetches: under 250 KB;
// - everything offline, which is the whole site but the data downloads: under about 15 MB.
// Prints both, and exits 1 past either budget.
// Usage: node scripts/budget.mjs [DIST]   (default: dist; the base path comes from ISKONI_BASE)
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, posix, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";

export const LIMITS = { first: 250_000, offline: 15_000_000 };

/** What the home page's island fetches as soon as it starts. */
const FETCHED = ["data/catalog.json"];

const gz = (path) => gzipSync(readFileSync(path), { level: 9 }).length;
const n = (bytes) => bytes.toLocaleString("en-US");

/** The files under `dir`, as sorted paths relative to it with "/" separators. */
function files(dir) {
  const out = [];
  const walk = (at) => {
    for (const name of readdirSync(at)) {
      const path = join(at, name);
      if (statSync(path).isDirectory()) walk(path);
      else out.push(relative(dir, path).split(sep).join("/"));
    }
  };
  walk(dir);
  return out.sort();
}

/** An address in index.html as a path in the site, or undefined if it isn't one of the site's own. */
function sitePath(url, base) {
  if (/^[a-z][a-z0-9+.-]*:|^\/\//i.test(url)) return undefined;
  if (url.startsWith(base)) return url.slice(base.length);
  return url.startsWith("/") ? undefined : posix.normalize(url);
}

/** The modules a script imports statically, which the browser fetches before it runs. */
function imports(dist, rel) {
  const code = readFileSync(join(dist, rel), "utf8");
  const found = [];
  for (const m of code.matchAll(/\b(?:from|import)\s*["']([^"']+)["']/g)) {
    if (m[1].startsWith(".")) found.push(posix.normalize(posix.join(posix.dirname(rel), m[1])));
  }
  return found;
}

/** The files of the first visit, sorted: the home page, what it loads, and the catalog. */
export function firstVisit(dist, base = "/") {
  const html = readFileSync(join(dist, "index.html"), "utf8");
  const urls = [];
  for (const tag of html.match(/<(?:script|link|astro-island)\b[^>]*>/g) ?? []) {
    const attr = (name) => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];
    const rel = attr("rel");
    if (tag.startsWith("<script")) urls.push(attr("src"));
    else if (tag.startsWith("<link") && /^(stylesheet|modulepreload|manifest|icon)$/.test(rel ?? "")) urls.push(attr("href"));
    else if (tag.startsWith("<astro-island")) urls.push(attr("component-url"), attr("renderer-url"));
  }
  const found = new Set(["index.html", "sw.js", ...FETCHED]);
  const queue = urls.filter(Boolean).map((u) => sitePath(u, base)).filter(Boolean);
  while (queue.length) {
    const rel = queue.shift();
    if (found.has(rel)) continue;
    found.add(rel);
    if (rel.endsWith(".js")) queue.push(...imports(dist, rel));
  }
  return [...found].filter((rel) => !rel.startsWith("fonts/")).sort();
}

/** The compressed sizes of the first visit and of everything offline. */
export function sizes(dist, base = "/") {
  const first = firstVisit(dist, base).reduce((sum, rel) => sum + gz(join(dist, rel)), 0);
  const offline = files(dist)
    .filter((rel) => !rel.startsWith("downloads/"))
    .reduce((sum, rel) => sum + gz(join(dist, rel)), 0);
  return { first, offline };
}

/** What is past its budget, as sentences; none when both are under. */
export function verdict({ first, offline }, limits = LIMITS) {
  const out = [];
  if (first >= limits.first) out.push(`The first visit is ${n(first)} bytes compressed; it must be under ${n(limits.first)}.`);
  if (offline >= limits.offline) out.push(`Everything offline is ${n(offline)} bytes compressed; it must be under ${n(limits.offline)}.`);
  return out;
}

function main() {
  const dist = resolve(process.argv[2] ?? "dist");
  const base = (process.env.ISKONI_BASE ?? "/").replace(/\/?$/, "/");
  const measured = sizes(dist, base);
  console.log(`First visit: ${n(measured.first)} bytes compressed (limit ${n(LIMITS.first)}), fonts not counted`);
  console.log(`Everything offline: ${n(measured.offline)} bytes compressed (limit ${n(LIMITS.offline)})`);
  const failed = verdict(measured);
  for (const line of failed) console.error(line);
  process.exit(failed.length ? 1 : 0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main();
