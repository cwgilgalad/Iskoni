// Which code points each kind of text shows, and how often. The fonts must show every one of them:
// fonts.mjs subsets each font to them, and tests/unit/fonts.test.ts checks every font against them.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

function* jsonFiles(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* jsonFiles(path);
    else if (entry.name.endsWith(".json")) yield path;
  }
}

function add(uses, text) {
  for (const ch of text ?? "") {
    const cp = ch.codePointAt(0);
    uses.set(cp, (uses.get(cp) ?? 0) + 1);
  }
}

const read = (file) => JSON.parse(readFileSync(file, "utf8"));

/**
 * @param {string} dataDir a copy of build/data
 * @returns {{old: Map<number, number>, today: Map<number, number>, greek: Map<number, number>}}
 *   code point -> uses, for the old texts (each word's ms, rd, b and a), today's text (f, e, b and a),
 *   and the Greek (the forms and lemmas linked from the old texts, and the Greek verses)
 */
export function codePoints(dataDir) {
  const old = new Map();
  const today = new Map();
  const greek = new Map();
  for (const file of jsonFiles(join(dataDir, "treebank/old"))) {
    const chapter = read(file);
    for (const groups of Object.values(chapter.manuscripts)) {
      for (const group of groups) for (const w of group.w) for (const text of [w.ms, w.rd, w.b, w.a]) add(old, text);
    }
    for (const g of Object.values(chapter.greek ?? {})) {
      add(greek, g.f);
      add(greek, g.l);
    }
  }
  for (const file of jsonFiles(join(dataDir, "ponomar/elis"))) {
    for (const unit of read(file).units) for (const w of unit.w) for (const text of [w.f, w.e, w.b, w.a]) add(today, text);
  }
  for (const file of jsonFiles(join(dataDir, "public/text"))) {
    for (const verse of read(file).texts.grc ?? []) add(greek, verse.t);
  }
  return { old, today, greek };
}
