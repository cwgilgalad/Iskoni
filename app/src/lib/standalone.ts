// The copy of Iskoni that opens from its folder, with no server (npm run standalone; see
// scripts/standalone.mjs). A browser reading files from disk runs no module scripts, fetches no
// files and keeps no service worker, so that copy names each page as a file (read.html) and
// reads each JSON file from a script of the same name, which hands the file's text to the page.

/** True in the copy that opens from its folder. */
export const STANDALONE = import.meta.env.PUBLIC_ISKONI_STANDALONE === "1";

/** True in the one-file copy (scripts/single.mjs): one HTML file that holds every page and file, and opens with no server. */
export const SINGLE = import.meta.env.PUBLIC_ISKONI_SINGLE === "1";

/**
 * The files of our content that the copy carries, by their paths under content/, as the build that made it listed
 * them (a chapter not yet written has no file). The copy asks for no other, as a browser logs a script it can't find
 * as an error. Empty on the site, which asks the server.
 */
const CARRIED: ReadonlySet<string> = new Set(STANDALONE ? JSON.parse(import.meta.env.PUBLIC_ISKONI_CONTENT || "[]") : []);

/** Whether the copy that opens from its folder carries this file of our content ("course/01.json"). */
export const carries = (path: string): boolean => CARRIED.has(path);

const PAGE = /^([a-z]+\/)?([?#].*)?$/;

/** The text files the one-file copy carries and Sources links: the data's notices and catalog, our content's license, the code's notices and the typefaces' licenses. */
const CARRIED_TEXT = /^(?:data\/catalog\.json|data\/[a-z]+\/(?:LICENSE|README)\.txt|content\/LICENSE\.txt|licenses\.txt|fonts\/[A-Za-z]+-OFL\.txt)$/;

/**
 * A path of the site as the one-file copy names it, as a query on the file itself, so that it reaches
 * the same file whatever name it was saved under: a page ("read/?c=MATT.6#v9" is "?page=read&c=MATT.6#v9",
 * "" is "?page=index"), or a text file the copy carries ("?page=file&f=licenses.txt"). Any other path keeps its own.
 */
export function singlePath(path: string): string {
  const m = PAGE.exec(path);
  if (m) {
    const name = m[1] ? m[1].slice(0, -1) : "index";
    const rest = m[2] ?? "";
    return `?page=${name}${rest.startsWith("?") ? (rest.length > 1 ? `&${rest.slice(1)}` : "") : rest}`;
  }
  return CARRIED_TEXT.test(path) ? `?page=file&f=${encodeURIComponent(path)}` : path;
}

/**
 * A path of the site as the copy that opens from its folder names it: a page's folder becomes its
 * file ("read/?c=MATT.6" is "read.html?c=MATT.6", "" is "index.html"); any other file keeps its path.
 * In the one-file copy, see singlePath.
 */
export function standalonePath(path: string): string {
  if (SINGLE) return singlePath(path);
  const m = PAGE.exec(path);
  if (!m) return path;
  return `${m[1] ? m[1].slice(0, -1) : "index"}.html${m[2] ?? ""}`;
}

/** The script that carries a JSON file there: "data/catalog.json" is "data/catalog.js". */
export function scriptPath(url: string): string {
  return url.replace(/\.json$/, ".js");
}

/** The part of the one-file copy that carries a file: its base64 gzip, or undefined if the copy lacks the file. */
function embedded(path: string): string | undefined {
  for (const script of document.querySelectorAll('script[type="text/x-iskoni-file"]')) {
    if (script.getAttribute("data-path") === path) return script.textContent ?? "";
  }
  return undefined;
}

/** A file of the one-file copy as its text: unpacked from the part that carries it, or rejected if the copy lacks it. */
export async function readEmbeddedText(path: string): Promise<string> {
  const packed = embedded(path);
  if (packed === undefined) throw new Error(`${path} is not in this copy`);
  const raw = atob(packed);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  // not through a Blob: WebKit loads a Blob's stream from a blob: address, and logs an error if the page is left meanwhile
  return new Response(new Response(bytes).body!.pipeThrough(new DecompressionStream("gzip"))).text();
}

type Waiting = { resolve: (value: unknown) => void; reject: (error: Error) => void };
const waiting = new Map<string, Waiting>();

/**
 * Reads a JSON file in the copy that opens from its folder: adds the script that carries it, which
 * calls __iskoniData with its own path and the file's value. Fails if the script can't be read or
 * doesn't hand over that path. In the one-file copy it unpacks the part that carries the file. Each path is read once at a time (getJson keeps the promise).
 */
export function readByScript(url: string): Promise<unknown> {
  // the one-file copy holds each JSON file in the file itself
  return SINGLE ? readEmbeddedText(url).then((text) => JSON.parse(text) as unknown) : readByScriptTag(url);
}

function readByScriptTag(url: string): Promise<unknown> {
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
