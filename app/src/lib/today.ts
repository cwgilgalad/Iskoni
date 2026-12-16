// Full notes on today's words. A word's note comes from its unit of the links between old and today's words: the
// grammar and the pair come from the unit, and the unit says how it was checked. Our hand work on a chapter
// (data-src/treebank/today) is merged into the links by the build, and a unit without it (or with it still a draft)
// is a draft: "Drafts never appear in the public app", so such a word keeps the short note.
import { getJson } from "./data";
import { greekKey, greekMeaning, greekText, type GreekFact } from "./notes";
import { todayWrittenOut } from "./shown";
import type { Checked, Status } from "./status";
import type { ElisChapter, GreekLexicon, Headwords, LinksChapter, Lexicon, Manuscript, OldChapter, OldWord } from "./types";

/** Where our hand work on today's words lives, and what it holds and under which license. */
export const TODAY_DIR = "data-src/treebank/today";
export const TODAY_README = `${TODAY_DIR}/README.md`;

/** The hand-made file of a chapter ("MATT 6"): the file to correct, which a status line and a report name. */
export function todayFile(chapter: string): string {
  const [book, n] = chapter.split(" ");
  return `${TODAY_DIR}/${book}/${n}.json`;
}

export type PairType = LinksChapter["units"][number]["pairs"][number]["t"];

export type TodayFacts = {
  tag?: { l: string; p: string; m: string };
  pair?: { t: PairType; o: string[] };
  /** The unit the word is in: its first verse as its key, the manuscript it is linked to, and whether it has hand work. A unit without it has status draft. */
  unit: { status: Status; checked?: Checked; key: string; ms: Manuscript; hand: boolean };
};

/** The facts of a note on today's word `id`, from the links of its chapter; none when no unit holds the word. */
export function todayFacts(id: string, links: LinksChapter | undefined): TodayFacts | undefined {
  const unit = links?.units.find((u) => u.pairs.some((p) => p.n.includes(id)));
  if (!unit) return undefined;
  const t = unit.tags?.[id];
  const pair = unit.pairs.find((p) => p.n.includes(id));
  const found: TodayFacts["unit"] = { status: unit.status ?? "draft", key: unit.refs[0], ms: unit.old, hand: unit.status !== undefined };
  if (unit.checked) found.checked = unit.checked;
  return {
    ...(t ? { tag: { l: t.l, p: t.p, m: t.m } } : {}),
    ...(pair ? { pair: { t: pair.t, o: pair.o } } : {}),
    unit: found,
  };
}

/** The links file of a chapter, fetched once. */
export const loadLinks = (path: string) => getJson<LinksChapter>(path);

/** The sentence around a pair's old word: what comes before it and after it. A pair with no old word says only that. */
export function pairWording(t: PairType, ms: string): { before: string; after: string; old: boolean } {
  switch (t) {
    case "same":
    case "marks":
    case "sound":
      return { before: "The same word as ", after: ` in ${ms}`, old: true };
    case "forms":
      return { before: "Another form of the same word as ", after: "", old: true };
    case "words":
      return { before: `In ${ms}: `, after: "", old: true };
    case "text":
      return { before: `Not in ${ms}`, after: "", old: false };
  }
}

/** The old words of a chapter by id, each with the manuscript it is in. */
export function oldWordsById(old: OldChapter | undefined): Map<string, { word: OldWord; ms: Manuscript }> {
  const found = new Map<string, { word: OldWord; ms: Manuscript }>();
  for (const [ms, groups] of Object.entries(old?.manuscripts ?? {})) {
    for (const g of groups) for (const word of g.w) found.set(word.id, { word, ms: ms as Manuscript });
  }
  return found;
}

/** The word of today's text that shows a dictionary word's headword, if that word is checked; otherwise none. */
export function checkedHeadword(h: Headwords | undefined, l: string): string | undefined {
  return h && h.checked.includes(l) && Object.hasOwn(h.today, l) ? h.today[l] : undefined;
}

/** The chapter file ("ponomar/elis/MATT/6.json") of a word of today's text ("MATT.6.9:5"). */
export function elisFileOf(wordId: string): string {
  const [book, n] = wordId.split(".");
  return `ponomar/elis/${book}/${n}.json`;
}

/** Today's headword of a dictionary word as printed, if it is checked and its chapter can be read. */
export async function headwordText(h: Headwords | undefined, l: string): Promise<string | undefined> {
  const id = checkedHeadword(h, l);
  if (!id) return undefined;
  const chapter = await getJson<ElisChapter>(elisFileOf(id));
  for (const unit of chapter.units) {
    const word = unit.w.find((w) => w.id === id);
    if (word) return todayWrittenOut(word) ?? word.f;
  }
  return undefined;
}

export const loadHeadwords = () => getJson<Headwords>("treebank/headwords.json");

/** The Greek a dictionary word usually translates, for the meaning of a word of today's text; none when it has none. */
export function usuallyFact(l: string, lex: Lexicon, glex: GreekLexicon): GreekFact | undefined {
  const usually = lex.entries[l]?.usually;
  return usually ? { lemma: greekText(usually), ...greekMeaning(glex, greekKey(usually)), how: "usually" } : undefined;
}
