// Which code points each kind of text shows, and how often. The fonts must show every one of them:
// fonts.mjs subsets each font to them, and tests/unit/fonts.test.ts checks every font against them.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { CU } from "./slavonic.mjs";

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

// A run of Slavonic letters with the marks on them, as the course check reads Slavonic (slavonicWords).
const SLAVONIC = new RegExp(`[${CU}][${CU}\\p{M}]*`, "gu");

/** Whether a value is the record of an AI's check, whose references the app never shows (src/lib/status.ts). */
const aiRecord = (key, value) => key === "checked" && value?.by === "ai";

function* strings(value) {
  if (typeof value === "string") yield value;
  else if (Array.isArray(value)) for (const v of value) yield* strings(v);
  else if (value && typeof value === "object") {
    for (const [key, v] of Object.entries(value)) if (!aiRecord(key, v)) yield* strings(v);
  }
}

/**
 * @param {string} contentDir our content, whose every .json file is read
 * @returns {{slavonic: Map<number, number>, other: Map<number, number>}}
 *   code point -> uses, in every string of the files: the runs of Slavonic letters with the marks written on them,
 *   and everything else. Keys are ids, not text, and are not read. Nor is the record of an AI's check, since the app
 *   shows a record's references only for a named specialist; a specialist's record is read.
 */
export function contentCodePoints(contentDir) {
  const slavonic = new Map();
  const other = new Map();
  for (const file of jsonFiles(contentDir)) {
    for (const text of strings(read(file))) {
      let at = 0;
      for (const m of text.matchAll(SLAVONIC)) {
        add(other, text.slice(at, m.index));
        add(slavonic, m[0]);
        at = m.index + m[0].length;
      }
      add(other, text.slice(at));
    }
  }
  return { slavonic, other };
}
