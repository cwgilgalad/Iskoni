// Handouts: a passage to print or save as a PDF, with the parts a teacher chooses and the credits of
// every text it uses. The address names it: handout/?c=MATT.6&from=9&to=13&parts=old,today,il,tr,notes.
import type { GreekFact, Part as TextPart } from "./notes";
import { editionOf } from "./notes";
import { chapterLabel, pageUrl, readParams, rowName, toParam } from "./refs";
import type { Row } from "./rows";
import type { Settings } from "./settings";
import { shownMeaning } from "./meanings";
import { oldShown } from "./shown";
import { stepNote } from "./status";
import type { CatalogText, Manuscript, MeaningEntry, Meanings, OldWord } from "./types";

/** What a handout can hold: the old text, today's text, Interlinear, the translation and the word list. */
export const PARTS = ["old", "today", "il", "tr", "notes"] as const;
export type Part = (typeof PARTS)[number];

export type HandoutParams = { chapter: string | null; from?: number; to?: number; parts: Part[]; ms?: Manuscript };
type Range = { from: number; to: number };
type Bounds = { first: number; last: number };

const VERSE = /^(0|[1-9][0-9]{0,3})$/;
const verseOf = (ref: string) => Number(ref.slice(ref.lastIndexOf(".") + 1));

/** What the handout's address asks for; the old text alone when it names no parts. */
export function handoutParams(search: string): HandoutParams {
  const q = new URLSearchParams(search);
  const { chapter, ms } = readParams(search);
  const out: HandoutParams = { chapter, parts: ["old"] };
  const from = q.get("from");
  const to = q.get("to");
  if (from !== null && VERSE.test(from)) out.from = Number(from);
  if (to !== null && VERSE.test(to)) out.to = Number(to);
  const parts = q.get("parts");
  if (parts !== null) {
    const named = parts.split(",");
    out.parts = PARTS.filter((p) => named.includes(p));
  }
  if (ms) out.ms = ms;
  return out;
}

/** handout/?c=MATT.6&from=9&to=13&parts=old,today, its commas left as they are. */
export function handoutUrl(p: { chapter: string; from?: number; to?: number; parts: readonly Part[]; ms?: Manuscript }): string {
  const q = [`c=${toParam(p.chapter)}`];
  if (p.from !== undefined) q.push(`from=${p.from}`);
  if (p.to !== undefined) q.push(`to=${p.to}`);
  q.push(`parts=${PARTS.filter((x) => p.parts.includes(x)).join(",")}`);
  if (p.ms) q.push(`ms=${p.ms}`);
  return pageUrl(`handout/?${q.join("&")}`);
}

/** The chapter's first and last verse numbers, from its rows: 0 is a psalm's title. */
export function chapterVerses(rows: readonly Row[]): Bounds | undefined {
  const verses = rows.flatMap((r) => r.refs.map(verseOf));
  if (!verses.length) return undefined;
  return { first: Math.min(...verses), last: Math.max(...verses) };
}

/** The verses asked for, cut to the chapter (either end left out means the chapter's); null when none is left. */
export function cutRange(bounds: Bounds, from?: number, to?: number): Range | null {
  const f = Math.max(from ?? bounds.first, bounds.first);
  const t = Math.min(to ?? bounds.last, bounds.last);
  return f <= t ? { from: f, to: t } : null;
}

/**
 * The rows of the verses from..to. A line with no number of its own goes with the verse before it,
 * or, before the first verse, with the first verse.
 */
export function rowsInRange(rows: readonly Row[], from: number, to: number): Row[] {
  const within = (r: Row) => r.refs.some((ref) => verseOf(ref) >= from && verseOf(ref) <= to);
  const first = rows.find((r) => r.refs.length > 0);
  let before: Row | undefined;
  const out: Row[] = [];
  for (const row of rows) {
    if (row.refs.length) before = row;
    const anchor = row.refs.length ? row : (before ?? first);
    if (anchor && within(anchor)) out.push(row);
  }
  return out;
}

/** "Matthew 6:9–13", "Psalm 3, title and verses 1–4"; a whole chapter as the reader names it: "Psalm 50 (51)". */
export function passageLabel(c: { key: string; hebrew?: string }, range: Range, bounds: Bounds): string {
  if (range.from === bounds.first && range.to === bounds.last) return chapterLabel(c);
  if (range.from > 0) return rowName(c.key, range.from === range.to ? `${range.from}` : `${range.from}–${range.to}`);
  if (range.to === 0) return rowName(c.key, "Title");
  return rowName(c.key, `Title, ${range.to === 1 ? "1" : `1–${range.to}`}`);
}

/** Whether a row prints today's text: where it is chosen, and in place of the old text a verse lacks. */
export function showsToday(row: Row, parts: readonly Part[]): boolean {
  if (!row.today.length) return false;
  return parts.includes("today") || (parts.includes("old") && row.refs.length > 0 && !row.old);
}

export type ListedWord = { word: OldWord; shown: string };

/**
 * A word standing alone, out of its line: the editors' brackets for restored letters, opened or
 * closed in a neighbouring word, are closed in this one ("вѣк[омъ" → "вѣк[омъ]", "ѣкъ]" → "[ѣкъ]").
 */
function closeBrackets(form: string): string {
  let open = 0;
  let unopened = 0;
  for (const ch of form) {
    if (ch === "[") open += 1;
    else if (ch === "]") {
      if (open > 0) open -= 1;
      else unopened += 1;
    }
  }
  return "[".repeat(unopened) + form + "]".repeat(open);
}

/**
 * Each word of the rows' old text once, in the order it first comes. The same spelling (whatever its
 * case) of the same dictionary word with the same grammar is one word; with other grammar, another.
 */
export function wordList(rows: readonly Row[], spelling: Settings["spelling"]): ListedWord[] {
  const listed = new Set<string>();
  const out: ListedWord[] = [];
  for (const row of rows) {
    for (const g of row.old?.groups ?? []) {
      for (const w of g.w) {
        const shown = closeBrackets(oldShown(w, spelling));
        const key = [shown.toLowerCase(), w.l, w.p, w.m].join("\u0000");
        if (listed.has(key)) continue;
        listed.add(key);
        out.push({ word: w, shown });
      }
    }
  }
  return out;
}

/** The word list's Greek column: "πατήρ: father", "≈ ἐλεέω" for the Greek a word usually translates. */
export function listMeaning(f: GreekFact | undefined): TextPart[] {
  if (!f) return [];
  const parts: TextPart[] = f.how === "usually" ? [{ text: "≈ " }] : [];
  parts.push({ text: f.lemma, lang: "grc" });
  if (f.brief) parts.push({ text: `: ${f.brief}` });
  return parts;
}

export type Credit = { what: string; text: string };

const TREEBANK = "PROIEL/TOROT treebank";

type CreditsInput = {
  rows: readonly Row[];
  parts: readonly Part[];
  texts: Readonly<Record<string, CatalogText>>;
  spelling: Settings["spelling"];
  /** the catalog id of the translation shown */
  english: string;
  /** our meanings, once fetched: those the handout prints are credited with their status */
  meanings?: Meanings;
  /** whether the word list prints a meaning from Dodson's lexicon (it does until it is known that it doesn't) */
  dodson?: boolean;
};

/** Every text the handout prints, with its date and license, in the order the handout uses them. */
export function handoutCredits({ rows, parts, texts, spelling, english, meanings, dodson = true }: CreditsInput): Credit[] {
  const credits: Credit[] = [];
  const old = parts.includes("old") ? rows.flatMap((r) => (r.old ? [r.old] : [])) : [];
  const words = old.flatMap((o) => o.groups.flatMap((g) => g.w));
  // the meanings of ours that Interlinear (under the old text) and the word list (every old word of the passage) print
  const listed = parts.includes("notes") ? rows.flatMap((r) => r.old?.groups.flatMap((g) => g.w) ?? []) : [];
  const printed = new Set<MeaningEntry>();
  for (const w of [...(parts.includes("il") ? words : []), ...listed]) {
    const ours = shownMeaning(meanings, w.l);
    if (ours) printed.add(ours);
  }
  const shows = (w: OldWord) => !shownMeaning(meanings, w.l);
  for (const ms of new Set(old.map((o) => o.ms))) {
    const t = texts[ms];
    if (!t) continue;
    const edition = editionOf(t.credits);
    credits.push({ what: "Old text", text: `${t.title}, ${t.date}${edition ? `, edited by ${edition}` : ""}. ${TREEBANK}, ${t.license}.` });
  }
  const supr = texts.supr;
  if (supr && words.some((w) => w.rsrc === "supr" && oldShown(w, spelling) !== w.ms)) {
    credits.push({ what: "Full spellings of abbreviated words", text: `${supr.title}, ${supr.date}. ${TREEBANK}, ${supr.license}.` });
  }
  const elis = texts.elis;
  if (elis && rows.some((r) => showsToday(r, parts))) {
    credits.push({ what: "Today's text", text: `${elis.title}, ${elis.date} (Ponomar project, ${elis.license}).` });
  }
  const greek = texts["greek-nt"];
  if (greek && parts.includes("il") && words.some((w) => w.g && shows(w))) {
    credits.push({ what: "Greek under the words", text: `${greek.title}, linked word by word in the PROIEL treebank, ${greek.license}.` });
  }
  const note = stepNote([...printed]);
  if (note) credits.push({ what: "Meanings", text: `Iskoni, CC BY-SA 4.0. ${note}.` });
  const tr = texts[english];
  if (tr && parts.includes("tr") && rows.some((r) => r.english.length > 0)) {
    credits.push({ what: "Translation", text: `${tr.title}, ${tr.date}. ${tr.license}.` });
  }
  if (parts.includes("notes") && rows.some((r) => r.old)) {
    credits.push({
      what: "Word list",
      text: `Dictionary forms and grammar: ${TREEBANK}, CC BY-NC-SA 4.0. Grammar in plain words: Iskoni, CC BY-SA 4.0.${dodson ? " Greek meanings: Dodson's Greek–English lexicon (CC0), not yet checked." : ""}`,
    });
  }
  return credits;
}
