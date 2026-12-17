import { describe, expect, test } from "vitest";
import { existsSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as fontkit from "fontkit";
import { codePoints, contentCodePoints } from "../../scripts/codepoints.mjs";
import { reservedFontName } from "../../scripts/fonts.mjs";
import { tmpDir } from "./helpers";

const APP = fileURLToPath(new URL("../../", import.meta.url));
const DATA = `${APP}public/data`;

// Which typefaces must show which kind of text.
const ROLES: Record<"old" | "today" | "greek", string[]> = {
  old: ["Iskoni Old", "Iskoni Plain"],
  today: ["Iskoni Today", "Iskoni Plain"],
  greek: ["Gentium Plus"],
};
// The Glagolitic face ends every Slavonic stack, and loads only where Glagolitic is shown.
const GLAGOLITIC = "Iskoni Glagolitic";
const CONTENT = `${APP}../content`;

type Face = { family: string; style: string; weight: string; file: string; ranges: [number, number][] | null };

function parseRanges(value: string): [number, number][] {
  return value.split(",").map((part) => {
    const hex = part.trim().replace(/^U\+/i, "");
    if (hex.includes("?")) return [parseInt(hex.replace(/\?/g, "0"), 16), parseInt(hex.replace(/\?/g, "F"), 16)];
    const [lo, hi] = hex.split("-");
    return [parseInt(lo, 16), parseInt(hi ?? lo, 16)];
  });
}

// The @font-face rules of fonts.css, with the file each one loads from public/fonts.
function faces(css: string): Face[] {
  return [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map(([, body]) => {
    const get = (prop: string) => body.match(new RegExp(`${prop}\\s*:\\s*([^;]+);`))?.[1].trim();
    const src = get("src") ?? "";
    const url = src.match(/url\(\s*["']?([^"')]+)["']?\s*\)/)?.[1] ?? "";
    const range = get("unicode-range");
    return {
      family: (get("font-family") ?? "").replace(/["']/g, ""),
      style: get("font-style") ?? "normal",
      weight: get("font-weight") ?? "400",
      file: `${APP}public/fonts/${url.split("/").pop()}`,
      ranges: range ? parseRanges(range) : null,
    };
  });
}

const show = (cp: number, n: number) => `U+${cp.toString(16).toUpperCase().padStart(4, "0")} ${String.fromCodePoint(cp)} (${n} uses)`;
const isMark = (cp: number) => /\p{Mn}/u.test(String.fromCodePoint(cp));

test("codePoints counts the letters each kind of text shows, and nothing else", () => {
  const data = tmpDir({
    "treebank/old/PS/1.json": JSON.stringify({
      manuscripts: { "psal-sin": [{ refs: ["PS 1.1"], src: ["1.1"], w: [
        { id: "psal-sin:1", ms: "Бл҃ж", rd: "Блаж", k: "qq", l: "L0123456789", p: "A-", m: "zz", b: "(", a: "· " },
      ] }] },
      greek: { "greek-nt:1": { f: "\u03bc\u03b1\u03ba\u03ac\u03c1\u03b9\u03bf\u03c2", l: "\u03b5\u1f30\u03bc\u03af#1", m: "--", p: "A-" } },
    }),
    "ponomar/elis/PS/1.json": JSON.stringify({
      units: [{ refs: [], src: ["1.1"], w: [{ id: "PS.1.1:1", f: "\u0411\u043b\u0483\u0436\u0435\u0301\u043d\u044a", e: "\u047a", es: "rule", k: "ww", b: "¶", a: ": " }] }],
    }),
    "public/text/PS/1.json": JSON.stringify({
      texts: { grc: [{ refs: ["PS 1.1"], src: ["1:1"], t: "\u1f08\u03bd\u03ae\u03c1" }], brenton: [{ refs: ["PS 1.1"], src: ["1:1"], t: "Blessed" }] },
    }),
  });
  const { old, today, greek } = codePoints(data);
  const count = (uses: Map<number, number>, ch: string) => uses.get(ch.codePointAt(0)!) ?? 0;
  expect(count(old, "Б")).toBe(2);
  expect(count(old, "҃")).toBe(1);
  expect(count(old, "(")).toBe(1);
  expect(count(old, "·")).toBe(1);
  expect(count(old, "q")).toBe(0);
  expect(count(old, "L")).toBe(0);
  expect(count(today, "́")).toBe(1);
  expect(count(today, "\u047a")).toBe(1);
  expect(count(today, "¶")).toBe(1);
  expect(count(today, "w")).toBe(0);
  expect(count(greek, "\u1f30")).toBe(1);
  expect(count(greek, "#")).toBe(1);
  expect(count(greek, "\u1f08")).toBe(1);
  expect(count(greek, "B")).toBe(0);
});

test("a font whose license reserves its name is never subset", () => {
  const license = (notice: string) => `${notice}\n\nThis Font Software is licensed under the SIL Open Font License, Version 1.1.\n` +
    '"Reserved Font Name" refers to any names specified as such after the copyright statement(s).\n';
  expect(reservedFontName(license('Copyright 2003 SIL International, with Reserved Font Names "Gentium" and "SIL".'))).toBe(true);
  expect(reservedFontName(license("Copyright 2009 Aleksandr Andreev, with Reserved Font Name Ponomar."))).toBe(true);
  expect(reservedFontName(license("Copyright 2025 The Monomakh Project Authors (https://github.com/slavonic/Monomakh.git)"))).toBe(false);
});

test("contentCodePoints puts runs of Slavonic letters and their marks in slavonic, and the rest in other", () => {
  const content = tmpDir({
    "course/01.json": JSON.stringify({
      title: "Father: \u043e\u0442\u044c\u0446\u044a",
      blocks: [{ t: ["e\u0301 \u2192 \u0411\u0300\u0433\u0302\u0483 \u2C00\u0483 \u{1E000}"] }],
    }),
    "meanings.json": JSON.stringify({ words: { L0123456789: { short: "\u03b1" } } }),
    "notes.txt": "ignored \u0416",
  });
  const { slavonic, other } = contentCodePoints(content);
  const n = (uses: Map<number, number>, ch: string) => uses.get(ch.codePointAt(0)!) ?? 0;
  expect(n(slavonic, "\u043e")).toBe(1);
  expect(n(slavonic, "\u044a")).toBe(1);
  expect(n(slavonic, "\u0300")).toBe(1); // a mark on a Slavonic letter is Slavonic
  expect(n(slavonic, "\u0302")).toBe(1);
  expect(n(slavonic, "\u0483")).toBe(2);
  expect(n(slavonic, "\u2C00")).toBe(1);
  expect(n(slavonic, "\u{1E000}")).toBe(1);
  expect(n(other, "\u0301")).toBe(1); // a mark on a Latin letter is not
  expect(n(other, "\u2192")).toBe(1);
  expect(n(other, "\u03b1")).toBe(1);
  expect(n(other, "F")).toBe(1);
  expect(n(other, "\u043e")).toBe(0);
  expect(n(slavonic, "\u0416")).toBe(0); // only .json files
  expect(n(other, "L")).toBe(0); // keys are not read
});

test("contentCodePoints skips the record of an AI's check, which the app never shows, and reads a specialist's", () => {
  // э and → are in none of our fonts, nor are ԓ and ⇒
  const record = (by: string, refs: string[]) => ({ by, ...(by === "specialist" ? { name: "A Reader" } : {}), refs, date: "2026-12-17", hash: "0000000000000000" });
  const content = tmpDir({
    "story.json": JSON.stringify({
      sections: [
        { id: "mission", h: "Mission", status: "ai-checked", checked: record("ai", ["\u044d \u2192"]) },
        { id: "alphabets", h: "Alphabets", status: "checked", checked: record("specialist", ["\u0513 \u21d2"]) },
      ],
    }),
  });
  const { slavonic, other } = contentCodePoints(content);
  const n = (uses: Map<number, number>, ch: string) => uses.get(ch.codePointAt(0)!) ?? 0;
  expect(n(slavonic, "\u044d")).toBe(0);
  expect(n(other, "\u2192")).toBe(0);
  expect(n(slavonic, "\u0513")).toBe(1);
  expect(n(other, "\u21d2")).toBe(1);
  expect(n(other, "M")).toBe(1); // the section around the AI's record is still read
});

describe.skipIf(!existsSync(`${DATA}/catalog.json`))("the fonts cover every letter and mark in the data", () => {
  // Read inside the tests, so that a missing file fails them one by one.
  let loaded: { uses: ReturnType<typeof codePoints>; pinned: any; declared: Face[] } | undefined;
  const load = () => (loaded ??= {
    uses: codePoints(DATA),
    pinned: JSON.parse(readFileSync(`${APP}fonts.json`, "utf8")),
    declared: faces(readFileSync(`${APP}src/styles/fonts.css`, "utf8")),
  });
  const fonts = new Map<string, fontkit.Font>();
  const open = (file: string) => {
    if (!fonts.has(file)) fonts.set(file, fontkit.openSync(file) as fontkit.Font);
    return fonts.get(file)!;
  };
  const fallback = (role: string, cp: number) =>
    load().pinned.fallback.some((f: { role: string; char: string }) => f.role === role && f.char.codePointAt(0) === cp);

  const has = (group: Face[], cp: number) => group.some((f) =>
    (!f.ranges || f.ranges.some(([lo, hi]) => cp >= lo && cp <= hi)) && open(f.file).hasGlyphForCodePoint(cp));

  // Each style of a family must show every code point, through a face whose unicode-range includes it.
  // A letter it lacks may come from the next family in its stack (ROLES' order: "Iskoni Old", then
  // "Iskoni Plain"), or else be a listed fallback. A mark may not: it must sit on its letter, in one font.
  const missing = (family: string, role: "old" | "today" | "greek") => {
    const { uses, declared } = load();
    const later = ROLES[role].slice(ROLES[role].indexOf(family) + 1);
    const styles = new Map<string, Face[]>();
    for (const f of declared.filter((face) => face.family === family)) {
      const key = `${f.style} ${f.weight}`;
      styles.set(key, [...(styles.get(key) ?? []), f]);
    }
    expect(styles.size, `fonts.css declares ${family}`).toBeGreaterThan(0);
    const out: string[] = [];
    for (const [style, group] of styles) {
      for (const [cp, n] of uses[role]) {
        if (has(group, cp)) continue;
        const elsewhere = later.some((next) => has(declared.filter((f) => f.family === next), cp));
        if (isMark(cp) || (!elsewhere && !fallback(role, cp))) out.push(`${style}: ${show(cp, n)}`);
      }
    }
    return out;
  };

  for (const [role, families] of Object.entries(ROLES) as ["old" | "today" | "greek", string[]][]) {
    for (const family of families) {
      test(`${family} shows every letter and mark of the ${role} texts`, () => {
        expect(load().uses[role].size).toBeGreaterThan(0);
        expect(missing(family, role)).toEqual([]);
      });
    }
  }

  const glagolitic = () => load().declared.filter((f) => f.family === GLAGOLITIC);

  test("the Slavonic fonts show the Glagolitic letters chapter 2 shows", () => {
    const fontsWith = load().pinned.fonts.filter((f: { roles: string[] }) => f.roles.some((r) => r === "old" || r === "glagolitic"));
    expect(fontsWith.length).toBeGreaterThan(0);
    const families = new Set<string>(fontsWith.map((f: { family: string }) => f.family));
    const group = load().declared.filter((f) => families.has(f.family));
    const out: string[] = [];
    // Not U+2C2F, the capital Caudate Chrivi, which Unicode 14 added for Glagolitic of another tradition: the pinned
    // font lacks it, as it lacks its small form U+2C5F, and no Slavonic text of ours uses either.
    for (let cp = 0x2c00; cp <= 0x2c5e; cp++) if (cp !== 0x2c2f && !has(group, cp)) out.push(show(cp, 0));
    expect(out).toEqual([]);
  });

  test("the Glagolitic face loads only where Glagolitic is shown, and ends every Slavonic stack", () => {
    expect(glagolitic().length).toBeGreaterThan(0);
    for (const f of glagolitic()) expect(f.ranges).toEqual([[0x2c00, 0x2c5f], [0x1e000, 0x1e02f]]);
    const css = readFileSync(`${APP}src/styles/fonts.css`, "utf8");
    for (const name of ["--font-old", "--font-today", "--font-plain"]) {
      const stack = css.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1] ?? "";
      expect(stack.split(",").map((s) => s.trim())).toContain(`"${GLAGOLITIC}"`);
      expect(stack.split(",").map((s) => s.trim()).at(-1), name).toBe("serif");
      expect(stack.split(",").map((s) => s.trim()).at(-2), name).toBe(`"${GLAGOLITIC}"`);
    }
  });

  test("every letter and mark our content uses is in a font", () => {
    expect(existsSync(CONTENT)).toBe(true);
    const { slavonic, other } = contentCodePoints(CONTENT);
    expect(slavonic.size).toBeGreaterThan(0);
    const { declared } = load();
    const stack = (...families: string[]) => declared.filter((f) => families.includes(f.family));
    const out: string[] = [];
    for (const [name, families] of [["old", ["Iskoni Old", "Iskoni Plain", GLAGOLITIC]], ["today", ["Iskoni Today", "Iskoni Plain", GLAGOLITIC]]] as const) {
      for (const [cp, n] of slavonic) if (!has(stack(...families), cp)) out.push(`${name}: ${show(cp, n)}`);
    }
    for (const [cp, n] of other) if (!has(stack("Gentium Plus", "Iskoni Plain"), cp)) out.push(`other: ${show(cp, n)}`);
    expect(out).toEqual([]);
  });

  test("a fallback is a letter no pinned font has, never a mark, with its count of uses", () => {
    const { uses, pinned, declared } = load();
    for (const f of pinned.fallback as { role: "old" | "today" | "greek"; char: string; uses: number }[]) {
      const cp = f.char.codePointAt(0)!;
      expect(isMark(cp), f.char).toBe(false);
      expect(f.uses, f.char).toBe(uses[f.role].get(cp));
      const anyHasIt = ROLES[f.role].some((family) =>
        declared.some((face) => face.family === family && open(face.file).hasGlyphForCodePoint(cp)));
      expect(anyHasIt, f.char).toBe(false);
    }
  });

  test("every face's file exists, with its license beside it", () => {
    const { pinned, declared } = load();
    const sizes = new Map<string, number>();
    for (const face of declared) {
      expect(existsSync(face.file), face.file).toBe(true);
      sizes.set(face.family, (sizes.get(face.family) ?? 0) + statSync(face.file).size);
    }
    for (const font of pinned.fonts as { file: string }[]) {
      expect(existsSync(`${APP}public/fonts/${font.file}-OFL.txt`), font.file).toBe(true);
    }
    expect(existsSync(`${APP}public/fonts/GentiumPlus-OFL.txt`)).toBe(true);
    console.log([...sizes].map(([family, bytes]) => `${family}: ${Math.round(bytes / 1024)} KB`).join(", "));
  });
});
