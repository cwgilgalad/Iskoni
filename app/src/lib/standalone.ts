// The copy of Iskoni that opens from its folder, with no server (npm run standalone; see
// scripts/standalone.mjs). A browser reading files from disk runs no module scripts, fetches no
// files and keeps no service worker, so that copy names each page as a file (read.html) and
// reads each JSON file from a script of the same name, which hands the file's text to the page.

/** True in the copy that opens from its folder. */
export const STANDALONE = import.meta.env.PUBLIC_ISKONI_STANDALONE === "1";

/**
 * The files of our content that the copy carries, by their paths under content/, as the build that made it listed
 * them (a chapter not yet written has no file). The copy asks for no other, as a browser logs a script it can't find
 * as an error. Empty on the site, which asks the server.
 */
const CARRIED: ReadonlySet<string> = new Set(STANDALONE ? JSON.parse(import.meta.env.PUBLIC_ISKONI_CONTENT || "[]") : []);

/** Whether the copy that opens from its folder carries this file of our content ("course/01.json"). */
export const carries = (path: string): boolean => CARRIED.has(path);

const PAGE = /^([a-z]+\/)?([?#].*)?$/;

/**
 * A path of the site as the copy that opens from its folder names it: a page's folder becomes its
 * file ("read/?c=MATT.6" is "read.html?c=MATT.6", "" is "index.html"); any other file keeps its path.
 */
export function standalonePath(path: string): string {
  const m = PAGE.exec(path);
  if (!m) return path;
  return `${m[1] ? m[1].slice(0, -1) : "index"}.html${m[2] ?? ""}`;
}

/** The script that carries a JSON file there: "data/catalog.json" is "data/catalog.js". */
export function scriptPath(url: string): string {
  return url.replace(/\.json$/, ".js");
}

type Waiting = { resolve: (value: unknown) => void; reject: (error: Error) => void };
const waiting = new Map<string, Waiting>();

/**
 * Reads a JSON file in the copy that opens from its folder: adds the script that carries it, which
 * calls __iskoniData with its own path and the file's value. Fails if the script can't be read or
 * doesn't hand over that path. Each path is read once at a time (getJson keeps the promise).
 */
export function readByScript(url: string): Promise<unknown> {
  const src = scriptPath(url);
  const g = globalThis as { __iskoniData?: (key: string, value: unknown) => void };
  g.__iskoniData ??= (key, value) => {
    waiting.get(key)?.resolve(value);
    waiting.delete(key);
  };
  return new Promise((resolve, reject) => {
    waiting.set(src, { resolve, reject });
    const script = document.createElement("script");
    script.src = src;
    const end = (error?: Error) => {
      script.remove();
      const w = waiting.get(src);
      waiting.delete(src);
      if (w) w.reject(error ?? new Error(`${src} carried no data`));
    };
    script.onload = () => end();
    script.onerror = () => end(new Error(`couldn't read ${src}`));
    document.head.append(script);
  });
}
