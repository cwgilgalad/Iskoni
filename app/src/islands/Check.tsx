// The chapter check, after the approved mockup (docs/design/site/mockups/chapter-review-v1.html): its questions one at
// a time, each explained like the exercises, then the score, the words missed (each in its form) put into the review,
// and the way on whatever the score: "you can move on either way". A missed word already in the review keeps its
// history and comes back today.
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { findWord } from "../lib/cards";
import { chapterFiles, getJson, loadLexicon } from "../lib/data";
import { addMissed, score, toReview } from "../lib/exercise";
import { headword, type Headword } from "../lib/notes";
import type { Done, Progress } from "../lib/progress";
import { chapterUrl, pageUrl, readUrl, refLabel } from "../lib/refs";
import type { Settings } from "../lib/settings";
import { oldShown } from "../lib/shown";
import type { Catalog, Exercise, Manuscript, OldChapter, OldWord, ReviewRef } from "../lib/types";
import Cu from "./Cu";
import { Series } from "./Exercise";
import Head from "./Head";

type Props = {
  n: number;
  items: Exercise[];
  /** The chapter to go on to, while the course has one written. */
  next: number | undefined;
  catalog: Catalog;
  spelling: Settings["spelling"];
  progress: Progress;
  /** The last time the check was done. */
  done: Done | undefined;
  onDone: (d: Done) => Promise<void>;
};

/** A word missed, as the end lists it: a dictionary word, or a form with the verse it comes from. */
type Missed =
  | { id: string; l: string; hw: Headword }
  | { id: string; text: string; c: string; ms: Manuscript; ref: string };

type Phase =
  | { at: "intro" }
  | { at: "asking"; run: number }
  | {
      at: "end";
      run: number;
      d: Done;
      refs: ReviewRef[];
      missed?: Missed[];
      /** Whether the missed words went into the review; undefined while they are going. */
      added?: boolean;
      saved: boolean;
    };

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const msOf = (t: string) => t.slice(0, t.indexOf(":")) as Manuscript;

/** A word of a chapter's manuscript, and the verse it is in; undefined where the data lacks it. */
async function wordAt(catalog: Catalog, c: string, t: string): Promise<{ w: OldWord; ref: string } | undefined> {
  const chapter = catalog.chapters.find((x) => x.key === c);
  const path = chapter && chapterFiles(chapter).old;
  const found = path ? findWord(await getJson<OldChapter>(path), msOf(t), t) : undefined;
  return found && { w: found.words[found.at], ref: found.ref };
}

export default function Check({ n, items, next, catalog, spelling, progress, done, onDone }: Props) {
  const [phase, setPhase] = useState<Phase>({ at: "intro" });
  const runs = useRef(0);
  const result = useRef<HTMLParagraphElement>(null);
  const ended = phase.at === "end" ? phase.run : 0;
  useLayoutEffect(() => {
    if (ended) result.current?.focus();
  }, [ended]);

  const start = () => setPhase({ at: "asking", run: ++runs.current });

  const end = async (results: boolean[]) => {
    const run = runs.current;
    const d: Done = { at: Date.now(), ...score(results) };
    const refs = toReview(items, results);
    // Each step's news is kept only while this run of the check is the one shown
    const update = (f: (p: Extract<Phase, { at: "end" }>) => Phase) =>
      setPhase((p) => (p.at === "end" && p.run === run ? f(p) : p));
    setPhase({ at: "end", run, d, refs, saved: true });
    onDone(d).catch(() => update((p) => ({ ...p, saved: false })));
    if (!refs.length) return;
    try {
      const lex = refs.some((r) => "l" in r) ? await loadLexicon() : undefined;
      const missed: Missed[] = [];
      for (const r of refs) {
        if ("l" in r) {
          const e = lex?.entries[r.l];
          if (e) missed.push({ id: `w:${r.l}`, l: r.l, hw: headword(e) });
        } else {
          const found = await wordAt(catalog, r.c, r.t);
          if (found) missed.push({ id: `f:${r.t}`, text: oldShown(found.w, spelling), c: r.c, ms: msOf(r.t), ref: found.ref });
        }
      }
      update((p) => ({ ...p, missed }));
      await addMissed(progress, refs, Date.now(), { chapter: n, lemmaOf: async (c, t) => (await wordAt(catalog, c, t))?.w.l });
      update((p) => ({ ...p, added: true }));
    } catch {
      update((p) => ({ ...p, added: false }));
    }
  };

  if (phase.at === "asking") {
    return (
      <Series
        key={phase.run}
        items={items.map((item) => ({ item, n }))}
        noun="Question"
        part="check"
        catalog={catalog}
        spelling={spelling}
        focus={true}
        onEnd={(results) => void end(results)}
      />
    );
  }

  if (phase.at === "intro") {
    return (
      <div class="check-intro">
        <p>{count(items.length, "question", "questions")}. You can move on whatever your score.</p>
        {done && (
          <p>
            Last time you got {done.right} of {done.of} right.
          </p>
        )}
        <button type="button" class="primary" onClick={start}>
          {done ? "Try the check again" : "Start the check"}
        </button>
      </div>
    );
  }

  const { d, refs, missed, added, saved } = phase;
  return (
    <div class="check-end">
      <p class="result" tabIndex={-1} ref={result}>
        You got {d.right} of {d.of} right.
      </p>
      {!saved && <p>Your result couldn't be saved on this device.</p>}
      {refs.length > 0 && (
        <section aria-labelledby="review-these">
          <h3 id="review-these">Review these</h3>
          {missed && (
            <ul class="missed">
              {missed.map((m) => (
                <li key={m.id}>
                  {"l" in m ? (
                    <a href={pageUrl(`word/?l=${encodeURIComponent(m.l)}`)}>
                      <Head hw={m.hw} />
                    </a>
                  ) : (
                    <>
                      <Cu text={m.text} />, <a href={verseUrl(m)}>{refLabel(m.ref)}</a>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
          {added === true && <p>They're in your review now.</p>}
          {added === false && <p>They couldn't be put into your review on this device. Try the check again.</p>}
        </section>
      )}
      <p class="go">
        {next === undefined ? <a href={pageUrl("course/")}>Back to the course</a> : <a href={chapterUrl(next)}>Go on to chapter {next}</a>}
      </p>
      <button type="button" class="secondary" onClick={start}>
        Try the check again
      </button>
    </div>
  );
}

/** The verse a missed form comes from, on the reading screen. */
function verseUrl(m: { c: string; ms: Manuscript; ref: string }): string {
  const verse = Number(m.ref.slice(m.ref.lastIndexOf(".") + 1));
  return readUrl({ chapter: m.c, ms: m.ms, ...(m.ref.startsWith(`${m.c}.`) && Number.isInteger(verse) ? { verse } : {}) });
}
