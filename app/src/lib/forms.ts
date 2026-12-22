// The dictionary page's rules: a word's forms laid out in tables (cases by numbers, persons by
// numbers), its count and rank in words, and its occurrences grouped by chapter.
import { describe, FIELDS, type Wording } from "./grammar";
import type { CatalogChapter } from "./types";

/** A table of forms: cells[row][col] holds each spelling with its count, the commonest first; [] when empty. */
export type FormTable = { title: string; rows: string[]; cols: string[]; cells: [string, number][][][] };

const CASES = ["n", "a", "g", "d", "i", "l", "v"];
const NUMBERS = ["s", "d", "p"];
const PERSONS = ["1", "2", "3"];
const FINITE = new Set(["i", "s", "m", "o", "e", "f", "h", "t"]);
const VERBAL = new Set(["p", "d", "g"]); // participles, gerunds and gerundives decline like adjectives
// The order tables come in
const MOODS = "imsoefht";
const TENSES = "pifarltsux";
const VOICES = "ampex";
const GENDERS = "mfnporqx";
const DEGREES = "-pcsx";

const at = (morph: string, field: (typeof FIELDS)[number]) => morph[FIELDS.indexOf(field)] ?? "-";
const rank = (order: string, c: string) => (order.includes(c) ? order.indexOf(c) : order.length);

type Grid = { title: string; sort: number[]; rows: string[]; cols: string[]; cells: Map<string, number>[][] };

export function formTables(pos: string, rows: [string, string, number][], wd: Wording): FormTable[] {
  const say = (field: string, code: string) => wd.values[field]?.[code] ?? "?";
  const grids = new Map<string, Grid>();
  const other = new Map<string, Map<string, number>>(); // wording -> spelling -> count
  const otherOrder: string[] = [];

  const grid = (key: string, title: string, sort: number[], rowCodes: string[], rowField: string) => {
    let g = grids.get(key);
    if (!g) {
      const cells = rowCodes.map(() => NUMBERS.map(() => new Map<string, number>()));
      g = { title, sort, rows: rowCodes.map((c) => say(rowField, c)), cols: NUMBERS.map((c) => say("number", c)), cells };
      grids.set(key, g);
    }
    return g;
  };
  const add = (cell: Map<string, number>, form: string, n: number) => cell.set(form, (cell.get(form) ?? 0) + n);

  for (const [form, morph, n] of rows) {
    const mood = at(morph, "mood");
    const number = NUMBERS.indexOf(at(morph, "number"));
    const kase = CASES.indexOf(at(morph, "case"));
    const person = PERSONS.indexOf(at(morph, "person"));
    const tense = at(morph, "tense");
    const voice = at(morph, "voice");
    const gender = at(morph, "gender");
    const degree = at(morph, "degree");
    if (FINITE.has(mood) && person >= 0 && number >= 0) {
      // one table per tense and mood: "present", "aorist", "imperative", "present subjunctive"
      const name = mood === "i" ? say("tense", tense) : mood === "m" || tense === "-" ? say("mood", mood) : `${say("tense", tense)} ${say("mood", mood)}`;
      const title = voice === "a" || voice === "-" ? name : `${name}, ${say("voice", voice)}`;
      const sort = [0, rank(MOODS, mood), rank(TENSES, tense), rank(VOICES, voice)];
      add(grid(`f ${mood}${tense}${voice}`, title, sort, PERSONS, "person").cells[person][number], form, n);
    } else if (VERBAL.has(mood) && kase >= 0 && number >= 0) {
      // one table per participle and gender: "present active participle, masculine"
      const name = [tense !== "-" && say("tense", tense), voice !== "-" && say("voice", voice), say("mood", mood)];
      const title = `${name.filter(Boolean).join(" ")}, ${say("gender", gender)}`;
      const sort = [1, rank(TENSES, tense), rank(VOICES, voice), rank("pdg", mood), rank(GENDERS, gender)];
      add(grid(`p ${tense}${voice}${mood}${gender}`, title, sort, CASES, "case").cells[kase][number], form, n);
    } else if (mood === "-" && kase >= 0 && number >= 0) {
      // nouns and personal pronouns: one table; words that agree in gender: one per gender
      const genderless = wd.genderless.includes(pos) || gender === "-";
      const degreeWord = degree === "c" || degree === "s" ? say("degree", degree) : undefined;
      const title = genderless ? (wd.pos[pos] ?? "forms") : [degreeWord, say("gender", gender)].filter(Boolean).join(", ");
      const sort = [2, rank(DEGREES, degree), genderless ? 0 : rank(GENDERS, gender)];
      const key = genderless ? "n" : `n ${degree}${gender}`;
      add(grid(key, title, sort, CASES, "case").cells[kase][number], form, n);
    } else {
      // whatever fits no table is listed by its wording: "infinitive", "supine", "uninflected"
      const words = describe(pos, morph, wd).split(" · ").slice(1).join(" · ");
      const wording = words || (at(morph, "inflection") === "n" ? say("inflection", "n") : (wd.pos[pos] ?? "forms"));
      if (!other.has(wording)) {
        other.set(wording, new Map());
        otherOrder.push(wording);
      }
      add(other.get(wording)!, form, n);
    }
  }

  const sorted = (cell: Map<string, number>): [string, number][] =>
    [...cell].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const tables: FormTable[] = [...grids.values()]
    .sort((a, b) => {
      for (let i = 0; i < Math.max(a.sort.length, b.sort.length); i++) {
        const d = (a.sort[i] ?? -1) - (b.sort[i] ?? -1);
        if (d) return d;
      }
      return 0;
    })
    .map((g) => ({ title: g.title, rows: g.rows, cols: g.cols, cells: g.cells.map((r) => r.map(sorted)) }));
  if (other.size) {
    const total = (w: string) => [...other.get(w)!.values()].reduce((s, n) => s + n, 0);
    const wordings = otherOrder.slice().sort((a, b) => total(b) - total(a) || otherOrder.indexOf(a) - otherOrder.indexOf(b));
    tables.push({
      title: tables.length ? "Other forms" : "Forms",
      rows: wordings,
      cols: [""],
      cells: wordings.map((w) => [sorted(other.get(w)!)]),
    });
  }
  return tables;
}

/** 1st, 2nd, 3rd, 4th, 11th, 21st, 112th */
export function ordinal(n: number): string {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  const suffix = teen ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
  return `${n}${suffix}`;
}

/** "335 times · the 41st most common word" */
export function frequency(freq: number, rank: number): string {
  if (!freq) return "in today's text, but not in this app's old texts";
  return `${times(freq)} · ${rank === 1 ? "the most common word" : `the ${ordinal(rank)} most common word`}`;
}

/** "once", "twice", "335 times". */
export function times(n: number): string {
  return n === 1 ? "once" : n === 2 ? "twice" : `${n} times`;
}

/** A word's occurrences grouped by chapter, the chapters in the catalog's order and each group in verse order. */
export function byChapter(
  occ: [string, string][],
  chapters: readonly Pick<CatalogChapter, "key">[],
): { chapter: string; items: [string, string][] }[] {
  const order = new Map(chapters.map((c, i) => [c.key, i]));
  const groups = new Map<string, [string, string][]>();
  for (const item of occ) {
    const chapter = item[0].slice(0, item[0].lastIndexOf("."));
    if (!groups.has(chapter)) groups.set(chapter, []);
    groups.get(chapter)!.push(item);
  }
  const verse = (ref: string) => Number(ref.slice(ref.lastIndexOf(".") + 1));
  return [...groups]
    .sort((a, b) => (order.get(a[0]) ?? Infinity) - (order.get(b[0]) ?? Infinity))
    .map(([chapter, items]) => ({ chapter, items: items.slice().sort((a, b) => verse(a[0]) - verse(b[0])) }));
}
