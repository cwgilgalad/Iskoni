import { existsSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { vi } from "vitest";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** The data the site serves, copied into public/data by `npm run data`; tests that need it skip without it. */
export const DATA = fileURLToPath(new URL("../../public/data/", import.meta.url));
export const hasData = existsSync(`${DATA}catalog.json`);

/** A data file, as the site serves it, or undefined if there is none. */
export function readData<T>(rel: string): T | undefined {
  const path = `${DATA}${rel}`;
  return existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as T) : undefined;
}

/** Our grammar wording, content/grammar/wording.json. */
export function wording(): any {
  return JSON.parse(readFileSync(new URL("../../../content/grammar/wording.json", import.meta.url), "utf8"));
}

/** A new temporary folder holding the given files (relative path -> text). */
export function tmpDir(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "iskoni-"));
  for (const [rel, text] of Object.entries(files)) {
    const path = join(root, rel);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  }
  return root;
}

/** A test vector file shared with the pipeline: pipeline/tests/vectors/<name>. */
export function vectors(name: string): any {
  return JSON.parse(readFileSync(new URL(`../../../pipeline/tests/vectors/${name}`, import.meta.url), "utf8"));
}

/** A storage holding one saved settings value (or none), that remembers what is written to it. */
export function store(saved: string | null): Pick<Storage, "getItem" | "setItem"> & { saved: Map<string, string> } {
  const items = new Map<string, string>();
  if (saved !== null) items.set("iskoni.settings", saved);
  return { saved: items, getItem: (key) => items.get(key) ?? null, setItem: (key, value) => void items.set(key, value) };
}

/** Replaces fetch with one that answers every request with `status` (and `body`), counting the calls. */
export function mockFetch(status: number, body: unknown = {}): { calls: string[] } {
  const calls: string[] = [];
  vi.stubGlobal("fetch", async (url: string) => {
    calls.push(String(url));
    return new Response(JSON.stringify(body), { status });
  });
  return { calls };
}
