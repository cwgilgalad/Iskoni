// The rows of the reading screen. Each layer of a chapter (the old manuscripts, today's text, an
// English translation and the Greek) numbers and groups its verses its own way; a row holds what
// every layer has for the same canonical verses, so each verse is read once, in order.
import type {
  CatalogChapter,
  ElisChapter,
  ElisUnit,
  Manuscript,
  OldChapter,
  OldGroup,
  PublicChapter,
  PublicVerse,
} from "./types";

export type Row = {
  refs: string[]; // [] for a line with no canonical number
  label: string; // "9", "1–2", "Title", or a line's own "20"
  old: { ms: Manuscript; groups: OldGroup[] } | null;
  today: ElisUnit[];
  english: PublicVerse[];
  greek: PublicVerse[];
  gap: boolean; // no manuscript has this verse (the catalog's gaps)
  lacks?: Manuscript; // the chosen manuscript lacks it; another has it
};

export type Layers = { old?: OldChapter; elis?: ElisChapter; pub?: PublicChapter };
export type English = "traditional" | "modern";

/** The translation shown for a chapter: the Gospels' KJV or WEB, the Psalms' Brenton or its 2012 revision. */
export function englishText(chapter: string, english: English): string {
  const psalm = chapter.startsWith("PS ");
  if (english === "traditional") return psalm ? "brenton" : "kjv";
  return psalm ? "lxx2012" : "web";
}

const verseOf = (ref: string) => Number(ref.slice(ref.lastIndexOf(".") + 1));

/** "3", "1–2", "Title" for verse 0, "Title, 1" for a title joined to its first verse. */
function refsLabel(refs: string[]): string {
  const verses = refs.map(verseOf);
  const title = verses[0] === 0;
  const rest = title ? verses.slice(1) : verses;
  const range = rest.length === 0 ? "" : rest.length === 1 ? `${rest[0]}` : `${rest[0]}–${rest[rest.length - 1]}`;
  return [title ? "Title" : "", range].filter(Boolean).join(", ");
}

/** A line's own verse number, from its layer's numbering ("71:20", "115.0", "PS 71.20"). */
function srcLabel(src: string[]): string {
  const own = src.map((s) => s.split(/[.:]/).pop() ?? s);
  const first = own[0] === "0" ? "Title" : own[0];
  return own.length > 1 ? `${first}–${own[own.length - 1]}` : first;
}

function emptyRow(refs: string[], label: string): Row {
  return { refs, label, old: null, today: [], english: [], greek: [], gap: false };
}

export function buildRows(c: CatalogChapter, d: Layers, opts: { ms?: Manuscript; english: English }): Row[] {
  const manuscripts = Object.entries(d.old?.manuscripts ?? {}) as [Manuscript, OldGroup[]][];
  const primary = d.old?.primary ?? {};
  const shown = {
    today: d.elis?.units ?? [],
    english: d.pub?.texts[englishText(c.key, opts.english)] ?? [],
    greek: d.pub?.texts.grc ?? [],
  };

  // 1. Verses grouped in any layer shown share a row: unite them.
  const parent = new Map<string, string>();
  const find = (r: string): string => {
    const p = parent.get(r)!;
    if (p === r) return r;
    const root = find(p);
    parent.set(r, root);
    return root;
  };
  const items: { refs: string[] }[] = [...manuscripts.flatMap(([, groups]) => groups), ...shown.today, ...shown.english, ...shown.greek];
  for (const { refs } of items) {
    for (const r of refs) if (!parent.has(r)) parent.set(r, r);
    for (const r of refs.slice(1)) parent.set(find(r), find(refs[0]));
  }
  const sets = new Map<string, string[]>();
  for (const r of parent.keys()) sets.set(find(r), [...(sets.get(find(r)) ?? []), r]);
  const numbered = [...sets.values()]
    .map((refs) => refs.sort((a, b) => verseOf(a) - verseOf(b)))
    .sort((a, b) => verseOf(a[0]) - verseOf(b[0]))
    .map((refs) => emptyRow(refs, refsLabel(refs)));
  const rowOf = new Map(numbered.flatMap((row) => row.refs.map((r) => [r, row] as const)));

  // 2. The old text: the chosen manuscript's, or for each verse the one read.
  const chosen = opts.ms && c.old.includes(opts.ms) && d.old?.manuscripts[opts.ms] ? opts.ms : undefined;
  const byRow = new Map<Manuscript, Map<Row, OldGroup[]>>();
  for (const [ms, groups] of manuscripts) {
    const rows = new Map<Row, OldGroup[]>();
    for (const g of groups) {
      if (!g.refs.length) continue;
      const row = rowOf.get(g.refs[0])!;
      rows.set(row, [...(rows.get(row) ?? []), g]);
    }
    byRow.set(ms, rows);
  }
  const gaps = new Set(c.gaps);
  for (const row of numbered) {
    row.gap = row.refs.some((r) => gaps.has(r));
    const mine = chosen && byRow.get(chosen)?.get(row);
    if (chosen && mine) {
      row.old = { ms: chosen, groups: mine };
      continue;
    }
    const read = row.refs.map((r) => primary[r]).find((ms) => ms && ms !== chosen);
    const theirs = read && byRow.get(read)?.get(row);
    if (read && theirs) {
      row.old = { ms: read, groups: theirs };
      if (chosen) row.lacks = chosen;
    }
  }

  // 3. Each layer's items go in their rows; a line with no canonical number gets a row of its own,
  // right after the row of the line before it in its own layer.
  const after = new Map<Row | null, Row[]>(); // null: before the first row
  const place = (anchor: Row | null, row: Row) => after.set(anchor, [...(after.get(anchor) ?? []), row]);
  for (const [ms, groups] of manuscripts) {
    let prev: Row | null = null;
    for (const g of groups) {
      if (g.refs.length) {
        prev = rowOf.get(g.refs[0])!;
        continue;
      }
      // only the manuscript in view at that place shows its own lines
      const inView = chosen ? ms === chosen : (prev ?? numbered[0])?.old?.ms === ms;
      if (!inView) continue;
      const row = emptyRow([], srcLabel(g.src));
      row.old = { ms, groups: [g] };
      place(prev, row);
      prev = row;
    }
  }
  const lines = new Map<string, Row>(); // translation and Greek lines with the same src share a row
  for (const layer of ["today", "english", "greek"] as const) {
    let prev: Row | null = null;
    for (const item of shown[layer] as (ElisUnit | PublicVerse)[]) {
      let row: Row | undefined;
      if (item.refs.length) {
        row = rowOf.get(item.refs[0])!;
      } else {
        const key = item.src.join(" ");
        row = layer === "today" ? undefined : lines.get(key);
        if (!row) {
          row = emptyRow([], srcLabel(item.src));
          place(prev, row);
          if (layer !== "today") lines.set(key, row);
        }
      }
      (row[layer] as (ElisUnit | PublicVerse)[]).push(item);
      prev = row;
    }
  }

  const out: Row[] = [];
  const emit = (row: Row) => {
    out.push(row);
    for (const next of after.get(row) ?? []) emit(next);
  };
  for (const row of after.get(null) ?? []) emit(row);
  for (const row of numbered) emit(row);
  return out;
}
