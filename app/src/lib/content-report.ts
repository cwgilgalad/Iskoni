// The report of how much of the open chapters' content has passed its checks, and the gate that keeps an unfinished one
// out of a release. Every item the chapters need is counted once, by its status: a lesson, a guide note, an exercise, a check
// item, a meaning, a section of the story, a unit of today's words (a verse), and a difference. An item that doesn't
// exist yet counts as missing. `tally` counts them, `gateProblems` names each one that hasn't passed, and both read the
// same list (`items`), so the report and the gate never disagree.
import { pairDiffers, STORY_IDS } from "./course-check";
import { readingLabel } from "./course";
import type { Catalog, CourseChapter, CourseOutline, CourseWords, DifferencesChapter, DifferencesCommon, LinksChapter, Lexicon, Meanings, Reading, Status, Story } from "./types";

export type Kind = "lessons" | "guide notes" | "exercises" | "check items" | "meanings" | "story sections" | "today's verses" | "differences";
export const KINDS: readonly Kind[] = ["lessons", "guide notes", "exercises", "check items", "meanings", "story sections", "today's verses", "differences"];

export type Counts = Record<Status | "missing", number>;
export type Tally = Record<Kind, Counts>;

/** Every content file of ours, and each links chapter they read (whose units carry the status of our hand work). */
export type ContentFiles = {
  /** The chapter files, by chapter number; none for a chapter not yet written. */
  chapters: Record<number, CourseChapter | undefined>;
  meanings: Meanings | undefined;
  story: Story | undefined;
  common: DifferencesCommon | undefined;
  /** The differences files, by chapter key ("MATT 6"). */
  differences: Record<string, DifferencesChapter | undefined>;
  /** The links, by chapter key. */
  links: Record<string, LinksChapter | undefined>;
};

export type NeedReading = { label: string; chapter: string; from?: number; to?: number; ms: Reading["ms"] };

/** What the course requires of each chapter: its readings, the words it teaches, and the units of today's words its new verses bring in. */
export type Need = {
  chapters: { n: number; readings: NeedReading[]; words: { l: string; name: string }[]; units: { chapter: string; key: string }[] }[];
  /** The ids of the story's sections. */
  story: string[];
};

/**
 * What chapters 1 to `through` need, from the data: the outline's chapters and their readings, each chapter's words in
 * `course`, the links' units that hold a verse a reading brings in for the first time, and the story's sections.
 */
export function courseNeed(
  outline: CourseOutline,
  course: CourseWords,
  catalog: Catalog,
  lexicon: Lexicon,
  links: (chapter: string) => LinksChapter | undefined,
  through: number = outline.open,
): Need {
  const seen = new Set<string>();
  const chapters: Need["chapters"] = outline.chapters
    .filter((c) => c.n <= through)
    .map((c) => {
      const units: Need["chapters"][number]["units"] = [];
      for (const r of c.readings) {
        const fresh: string[] = [];
        if (r.from !== undefined && r.to !== undefined) {
          for (let v = r.from; v <= r.to; v++) if (!seen.has(`${r.chapter}.${v}`)) fresh.push(`${r.chapter}.${v}`);
        }
        fresh.forEach((k) => seen.add(k));
        for (const u of links(r.chapter)?.units ?? []) {
          const whole = r.from === undefined || r.to === undefined;
          if ((whole || u.refs.some((ref) => fresh.includes(ref))) && !units.some((x) => x.key === u.refs[0])) units.push({ chapter: r.chapter, key: u.refs[0] });
        }
      }
      return {
        n: c.n,
        readings: c.readings.map((r) => ({ label: readingLabel(r, catalog), chapter: r.chapter, from: r.from, to: r.to, ms: r.ms })),
        words: (course.chapters[String(c.n)] ?? []).map((w) => ({ l: w.l, name: lexicon.entries[w.l]?.hw ?? w.l })),
        units,
      };
    });
  return { chapters, story: STORY_IDS };
}

type Passed = Status | "missing";
/** One thing the chapters need, with its status and the line the gate prints if it hasn't passed; no line when another item already says it. */
type Item = { kind: Kind; chapter: number | null; status: Passed; problems: string[] };

const isDraftOrMissing = (s: Passed) => s === "draft" || s === "missing";

/** Every item the chapters need, in the order the gate names them: for each chapter its own items, its meanings, then its units; then the story's sections. */
function items(files: ContentFiles, need: Need): Item[] {
  const out: Item[] = [];
  const add = (kind: Kind, chapter: number | null, status: Passed, ...problems: string[]) => void out.push({ kind, chapter, status, problems });
  /** "chapter 3: <what> is missing", or "chapter 3, <what> is a draft". */
  const state = (n: number, what: string, status: Passed) => (status === "missing" ? `chapter ${n}: ${what} is missing` : `chapter ${n}, ${what} is a draft`);

  for (const c of need.chapters) {
    const file = files.chapters[c.n];
    if (!file) {
      add("lessons", c.n, "missing", `chapter ${c.n} has no file`);
      c.readings.forEach(() => add("guide notes", c.n, "missing"));
      add("exercises", c.n, "missing");
      add("check items", c.n, "missing");
    } else {
      add("lessons", c.n, file.lesson.status, state(c.n, "the lesson", file.lesson.status));
      for (const r of c.readings) {
        const g = file.guide?.find((x) => x.c === r.chapter && x.from === r.from && (x.to ?? x.from) === (r.to ?? r.from) && x.ms === r.ms);
        add("guide notes", c.n, g?.status ?? "missing", state(c.n, `the guide note for ${r.label}`, g?.status ?? "missing"));
      }
      // an empty list is one missing item, as for a missing file: the counts the writers aim for are theirs to keep
      if (!file.exercises.length) add("exercises", c.n, "missing", `chapter ${c.n} has no exercises`);
      for (const e of file.exercises) add("exercises", c.n, e.status, state(c.n, e.id, e.status));
      if (!file.check.length) add("check items", c.n, "missing", `chapter ${c.n} has no check items`);
      for (const e of file.check) add("check items", c.n, e.status, state(c.n, e.id, e.status));
    }
    for (const w of c.words) {
      const m = files.meanings?.words[w.l];
      add("meanings", c.n, m?.status ?? "missing", `the meaning of ${w.name} (${w.l}) is ${m ? "a draft" : "missing"}`);
    }
    for (const u of c.units) {
      const unit = files.links[u.chapter]?.units.find((x) => x.refs[0] === u.key);
      // a unit shows hand work only by carrying a status: with none, it is the build's own pairs and tags
      add("today's verses", c.n, unit?.status ?? "missing", `${u.key}: today's words aren't checked`);
      const entries = files.differences[u.chapter]?.verses[u.key] ?? [];
      if (!entries.length && (!unit || unit.pairs.some(pairDiffers))) add("differences", c.n, "missing", `${u.key} has no differences`);
      for (const it of entries) {
        const common = "is" in it ? { id: it.is, note: files.common?.notes[it.is] } : undefined;
        const viaDraftNote = common?.note?.status === "draft";
        const problems = [
          ...(it.status === "draft" ? [`a difference in ${u.key} is a draft`] : []),
          ...(viaDraftNote ? [`the common note ${common.id}, used in ${u.key}, is a draft`] : []),
        ];
        add("differences", c.n, viaDraftNote ? "draft" : it.status, ...problems);
      }
    }
  }
  for (const id of need.story) {
    const s = files.story?.sections.find((x) => x.id === id);
    add("story sections", null, s?.status ?? "missing", `the story section ${id} is ${s ? "a draft" : "missing"}`);
  }
  return out;
}

/** How many of each kind of item are in each status, or missing. */
export function tally(files: ContentFiles, need: Need): Tally {
  const t = Object.fromEntries(KINDS.map((k) => [k, { draft: 0, "ai-checked": 0, checked: 0, missing: 0 }])) as Tally;
  for (const i of items(files, need)) t[i.kind][i.status]++;
  return t;
}

/** The share of items that have passed (AI-checked or checked), of all that the chapters need, as a percentage. */
export function shareChecked(t: Tally): number {
  let passed = 0;
  let all = 0;
  for (const c of Object.values(t)) {
    passed += c["ai-checked"] + c.checked;
    all += c["ai-checked"] + c.checked + c.draft + c.missing;
  }
  return all ? (passed * 100) / all : 0;
}

/** The report: which chapters it covers, one line per kind, then the share of notes checked to one decimal place. */
export function formatReport(t: Tally, through: number): string {
  const lines = KINDS.map((k) => `${k}  ai-checked ${t[k]["ai-checked"]}  checked ${t[k].checked}  draft ${t[k].draft}  missing ${t[k].missing}`);
  return [`Chapters 1 to ${through} and the story:`, ...lines, `Notes checked: ${shareChecked(t).toFixed(1)}%`].join("\n");
}

/**
 * One line per gap in the chapters `from` to `to`, and in the story, which always counts: `null` for the chapters checks
 * the story alone.
 */
export function gateProblems(files: ContentFiles, need: Need, chapters: { from: number; to: number } | null): string[] {
  const lines = items(files, need)
    .filter((i) => isDraftOrMissing(i.status))
    .filter((i) => i.chapter === null || (chapters !== null && i.chapter >= chapters.from && i.chapter <= chapters.to))
    .flatMap((i) => i.problems);
  return [...new Set(lines)];
}
