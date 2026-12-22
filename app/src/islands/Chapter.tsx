// A chapter's page (chapter/?n=3&s=lesson), after the approved mockup (docs/design/site/mockups/chapter-review-v1.html):
// its part, title and church use, its five steps with those done marked, and the step shown, which the address names,
// so Back works. The chapter's own file (content/course/NN.json) holds its lesson, exercises and check; while it isn't
// written those steps say so, and the new words and the reading, which come from the data and the outline, work all
// the same. A chapter the learner tested out of has every step done; each step still opens, to be done for itself.
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { findWord, formCard } from "../lib/cards";
import { loadChapter, loadCourseWords, loadOutline, openThrough, plainText, readingLabel, STEPS, stepsDone, type Step } from "../lib/course";
import { chapterFiles, getJson, loadCatalog } from "../lib/data";
import { score } from "../lib/exercise";
import { openProgress, PAGE_ONLY, type ChapterProgress, type Done, type Progress, type StoredCard } from "../lib/progress";
import { chapterUrl, pageUrl, readUrl } from "../lib/refs";
import { readSettings, settingsStore, type Settings } from "../lib/settings";
import { isShown, stepNote } from "../lib/status";
import type { Catalog, CourseChapter, CourseOutline, CourseWord, Exercise, Manuscript, OldChapter, OutlineChapter } from "../lib/types";
import Check from "./Check";
import DataError from "./DataError";
import { Series } from "./Exercise";
import Inline from "./Inline";
import Lesson from "./Lesson";
import { useReturn } from "./useReturn";
import WayOn from "./WayOn";
import Words from "./Words";

const NAMES: Readonly<Record<Step, string>> = {
  lesson: "Lesson",
  words: "New words",
  reading: "Reading",
  exercises: "Exercises",
  check: "Chapter check",
};
const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];
const OFFLINE_PAGE = "This chapter of the course isn't saved on this device yet. Connect to the internet to open it.";
const OFFLINE_LESSON = "This lesson isn't saved on this device yet. Connect to the internet to open it.";
const OFFLINE_EXERCISES = "This chapter's exercises aren't saved on this device yet. Connect to the internet to open them.";
const OFFLINE_CHECK = "This chapter's check isn't saved on this device yet. Connect to the internet to open it.";
const OFFLINE_FORMS =
  "This chapter's file isn't saved on this device yet, so its reading can't add its forms to your review. Connect to the internet and try again.";

type Base = {
  outline: CourseOutline;
  catalog: Catalog;
  chapter: OutlineChapter;
  words: CourseWord[];
  progress: Progress;
  settings: Settings;
  /** The step shown when the address names none: the first not done when the page opened. */
  first: Step;
};
type State = { status: "loading" } | { status: "failed"; error: unknown } | { status: "missing" } | { status: "ready"; base: Base };
type File = { status: "loading" } | { status: "failed"; error: unknown } | { status: "ready"; file: CourseChapter | null };

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const msOf = (t: string) => t.slice(0, t.indexOf(":")) as Manuscript;

/** The chapter and step the address names: chapter/?n=3&s=lesson. */
function fromAddress(): { n: number; step?: Step } {
  const q = new URLSearchParams(location.search);
  const n = Number(q.get("n"));
  const s = q.get("s");
  return { n: Number.isInteger(n) ? n : NaN, ...(STEPS.includes(s as Step) ? { step: s as Step } : {}) };
}

export default function Chapter() {
  const [address, setAddress] = useState<{ n: number; step?: Step }>();
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [file, setFile] = useState<File>({ status: "loading" });
  const [fileAttempt, setFileAttempt] = useState(0);
  const [cp, setCp] = useState<ChapterProgress>({ n: 0 });

  // The address is read once the page is in the browser
  useEffect(() => setAddress(fromAddress()), []);

  // The outline, the catalog, the chapter's words and the learner's progress
  useEffect(() => {
    if (!address) return;
    const { n } = address;
    let live = true;
    setState({ status: "loading" });
    (async () => {
      const [outline, catalog, course, progress] = await Promise.all([loadOutline(), loadCatalog(), loadCourseWords(), openProgress()]);
      const chapter = outline.chapters.find((c) => c.n === n);
      if (!chapter) return live && setState({ status: "missing" });
      const saved = (await progress.chapters()).find((c) => c.n === n) ?? { n };
      const done = stepsDone(saved);
      const first = STEPS.find((s) => !done.has(s)) ?? "lesson";
      const base = { outline, catalog, chapter, words: course.chapters[String(n)] ?? [], progress, settings: readSettings(settingsStore()), first };
      if (live) {
        setCp(saved);
        setState({ status: "ready", base });
      }
    })().catch((error) => live && setState({ status: "failed", error }));
    return () => {
      live = false;
    };
  }, [address, attempt]);

  // The chapter's own file: its lesson, exercises and check
  useEffect(() => {
    if (!address) return;
    let live = true;
    setFile({ status: "loading" });
    loadChapter(address.n)
      .then((f) => live && setFile({ status: "ready", file: f }))
      .catch((error) => live && setFile({ status: "failed", error }));
    return () => {
      live = false;
    };
  }, [address, fileAttempt]);

  // Come back to, it shows the steps done and the spelling chosen since
  useReturn(() => {
    if (state.status !== "ready") return;
    const { chapter, progress } = state.base;
    setState({ status: "ready", base: { ...state.base, settings: readSettings(settingsStore()) } });
    progress.chapters().then((all) => setCp(all.find((c) => c.n === chapter.n) ?? { n: chapter.n }), () => undefined);
  });

  useEffect(() => {
    if (state.status === "ready") document.title = `${plainText(state.base.chapter.title)} · Chapter ${state.base.chapter.n} · Iskoni`;
    else if (state.status === "missing") document.title = "No such chapter · Iskoni";
  }, [state]);

  if (!address || state.status === "loading") return <p class="soft" aria-live="polite">Loading…</p>;
  const { n, step } = address;
  if (state.status === "failed") {
    return <DataError error={state.error} onRetry={() => setAttempt((a) => a + 1)} offlineText={OFFLINE_PAGE} />;
  }
  if (state.status === "missing") {
    return (
      <div class="chapter">
        <h1>No such chapter</h1>
        <p>
          The course has no chapter {Number.isNaN(n) ? "of that number" : n}. <a href={pageUrl("course/")}>See all the chapters</a>.
        </p>
      </div>
    );
  }

  const { outline, catalog, chapter, words, progress, settings, first } = state.base;
  const part = outline.parts.find((p) => p.n === chapter.part);
  const done = stepsDone(cp);
  const now = STEPS.find((s) => !done.has(s));
  const shown = step ?? first;

  // A step's own record says what it shows, so a chapter tested out of still offers each step to be done for itself
  /** Marks a step done, on the device. */
  const mark = async (s: "lesson" | "words" | "reading") => {
    setCp(await progress.changeChapter(n, { [s]: Date.now() }));
  };
  /** Keeps the score of the exercises or the check, on the device. */
  const record = async (s: "exercises" | "check", d: Done) => {
    setCp(await progress.changeChapter(n, { [s]: d }));
  };

  const fileReady = file.status === "ready" ? file.file : undefined;
  const lessonShown = fileReady?.lesson && stepNote([fileReady.lesson]);
  const exercises = fileReady ? fileReady.exercises.filter((e) => isShown(e)) : [];
  const checks = fileReady ? fileReady.check.filter((e) => isShown(e)) : [];
  /** A step's line from its file: what it holds, or that it is loading, couldn't be loaded, or is being written. */
  const fileLine = (holds: string | undefined) =>
    file.status === "loading" ? "…" : file.status === "failed" ? "Couldn't be loaded" : (holds ?? "Being written");
  /** A scored step's line: its last score, or that the learner tested out of it. */
  const scored = (d: Done | undefined, otherwise: string) =>
    d ? `${d.right} of ${d.of} right` : cp.out !== undefined ? "Tested out" : otherwise;
  const lines: Record<Step, string> = {
    lesson: fileLine(lessonShown),
    words: `${count(words.length, "word", "words")}, the most common first`,
    reading: chapter.readings.map((r) => readingLabel(r, catalog)).join(" and "),
    exercises: scored(
      cp.exercises,
      fileLine(exercises.length === 1 ? "1 exercise, explained" : exercises.length ? `${exercises.length} exercises, each explained` : undefined),
    ),
    check: scored(cp.check, fileLine(checks.length ? `${count(checks.length, "question", "questions")}; you can move on either way` : undefined)),
  };
  const open = openThrough(outline);
  const later = outline.chapters.find((c) => c.n === n + 1 && c.n <= open)?.n;

  const header = (
    <>
      {progress.kept === "page" && <p class="soft">{PAGE_ONLY}</p>}
      <p class="bar soft">
        <span>
          Part {ROMAN[chapter.part - 1]} · {part && <Inline text={part.title} />}
        </span>
        <span>
          Chapter {n} of {outline.chapters.length}
        </span>
      </p>
      <h1>
        <Inline text={chapter.title} />
      </h1>
      {chapter.church && (
        <p class="church">
          Heard in church: <Inline text={chapter.church} />
        </p>
      )}
    </>
  );

  if (n > open) {
    return (
      <div class="chapter">
        {header}
        <p>
          This chapter comes later. <a href={pageUrl("course/")}>See the chapters written so far</a>.
        </p>
      </div>
    );
  }

  return (
    <div class="chapter">
      {header}
      <ol class="steps">
        {STEPS.map((s) => (
          <li key={s} class={done.has(s) ? "done" : s === now ? "now" : undefined}>
            <span class="dot" aria-hidden="true">
              {done.has(s) ? "✓" : s === now ? "●" : ""}
            </span>
            <span class="what">
              <a href={chapterUrl(n, s)} aria-current={s === shown ? "step" : undefined}>
                {NAMES[s]}
              </a>
              {done.has(s) && <span class="visually-hidden"> (done)</span>}
              <span class="line">{lines[s]}</span>
            </span>
          </li>
        ))}
      </ol>
      <section class="step" aria-labelledby="step-name">
        <h2 id="step-name">{NAMES[shown]}</h2>
        {shown === "lesson" &&
          (file.status === "loading" ? (
            <p class="soft">Loading…</p>
          ) : file.status === "failed" ? (
            <DataError error={file.error} onRetry={() => setFileAttempt((a) => a + 1)} offlineText={OFFLINE_LESSON} />
          ) : (
            <Lesson
              n={n}
              file={file.file}
              title={plainText(chapter.title)}
              catalog={catalog}
              spelling={settings.spelling}
              done={cp.lesson !== undefined}
              onDone={() => mark("lesson")}
            />
          ))}
        {shown === "words" && <Words n={n} words={words} progress={progress} done={cp.words !== undefined} onDone={() => mark("words")} />}
        {shown === "reading" && (
          <Reading
            n={n}
            chapter={chapter}
            catalog={catalog}
            file={file}
            onRetry={() => setFileAttempt((a) => a + 1)}
            progress={progress}
            done={cp.reading !== undefined}
            onDone={() => mark("reading")}
          />
        )}
        {(shown === "exercises" || shown === "check") &&
          (file.status === "loading" ? (
            <p class="soft">Loading…</p>
          ) : file.status === "failed" ? (
            <DataError
              error={file.error}
              onRetry={() => setFileAttempt((a) => a + 1)}
              offlineText={shown === "check" ? OFFLINE_CHECK : OFFLINE_EXERCISES}
            />
          ) : shown === "exercises" ? (
            exercises.length ? (
              <Exercises
                n={n}
                items={exercises}
                catalog={catalog}
                spelling={settings.spelling}
                done={cp.exercises}
                onDone={(d) => record("exercises", d)}
              />
            ) : (
              <p>This chapter's exercises are being written.</p>
            )
          ) : checks.length ? (
            <Check
              n={n}
              items={checks}
              next={later}
              catalog={catalog}
              spelling={settings.spelling}
              progress={progress}
              done={cp.check}
              onDone={(d) => record("check", d)}
            />
          ) : (
            <p>This chapter's check is being written.</p>
          ))}
      </section>
    </div>
  );
}

type ExercisesProps = {
  n: number;
  items: Exercise[];
  catalog: Catalog;
  spelling: Settings["spelling"];
  done: Done | undefined;
  onDone: (d: Done) => Promise<void>;
};

/** The exercises: asked at once until they are done, then the score, the way on, and "Do them again". */
function Exercises({ n, items, catalog, spelling, done, onDone }: ExercisesProps) {
  const [asking, setAsking] = useState<{ run: number; focus: boolean } | undefined>(done ? undefined : { run: 1, focus: false });
  const [result, setResult] = useState<{ d: Done; saved: boolean }>();
  const runs = useRef(1);
  const shown = useRef<HTMLParagraphElement>(null);
  const ended = result?.d;
  useLayoutEffect(() => {
    if (ended) shown.current?.focus();
  }, [ended]);

  const again = () => {
    setResult(undefined);
    setAsking({ run: ++runs.current, focus: true });
  };
  const end = (results: boolean[]) => {
    const d: Done = { at: Date.now(), ...score(results) };
    setAsking(undefined);
    setResult({ d, saved: true });
    onDone(d).catch(() => setResult((r) => (r?.d === d ? { d, saved: false } : r)));
  };

  if (asking) {
    return (
      <Series
        key={asking.run}
        items={items.map((item) => ({ item, n }))}
        noun="Exercise"
        part="exercises"
        catalog={catalog}
        spelling={spelling}
        focus={asking.focus}
        onEnd={end}
      />
    );
  }
  return (
    <div class="exercises-end">
      {result ? (
        <p class="result" tabIndex={-1} ref={shown}>
          You got {result.d.right} of {result.d.of} right.
        </p>
      ) : (
        done && (
          <p>
            You did these: {done.right} of {done.of} right.
          </p>
        )
      )}
      {result && !result.saved && <p>Your result couldn't be saved on this device.</p>}
      <WayOn n={n} to="check" />
      <button type="button" class="secondary" onClick={again}>
        Do them again
      </button>
    </div>
  );
}

type ReadingProps = {
  n: number;
  chapter: OutlineChapter;
  catalog: Catalog;
  file: File;
  onRetry: () => void;
  progress: Progress;
  done: boolean;
  onDone: () => Promise<void>;
};

/** The reading: a link to each passage on the reading screen, and "Mark as read", which adds the chapter's forms to review
 * and shows the way on to the exercises. */
function Reading({ n, chapter, catalog, file, onRetry, progress, done, onDone }: ReadingProps) {
  const [busy, setBusy] = useState(false);
  const [ended, setEnded] = useState(false);
  const [said, setSaid] = useState("");

  const markRead = async () => {
    if (busy || file.status !== "ready") return;
    setBusy(true);
    try {
      const have = new Set((await progress.cards()).map((c) => c.id));
      const now = Date.now();
      const fresh: StoredCard[] = [];
      for (const f of file.file?.forms ?? []) {
        if (have.has(`f:${f.t}`)) continue;
        const c = catalog.chapters.find((x) => x.key === f.c);
        const path = c && chapterFiles(c).old;
        const found = path ? findWord(await getJson<OldChapter>(path), msOf(f.t), f.t) : undefined;
        if (found) fresh.push(formCard({ c: f.c, t: f.t, ms: msOf(f.t) }, found.words[found.at].l, { from: "reading", chapter: n }, now));
      }
      await progress.putCards(fresh);
      await onDone();
      setSaid(fresh.length ? `Marked as read. Added ${count(fresh.length, "form", "forms")} to your review.` : "Marked as read.");
      setEnded(true);
    } catch {
      setSaid("This reading couldn't be marked read: its words couldn't be loaded or saved. Try again.");
    } finally {
      setBusy(false);
    }
  };

  /** The guide notes of a reading that are shown: those of this chapter's file for the same verses of the same manuscript. */
  const guideFor = (r: OutlineChapter["readings"][number]) =>
    (file.status === "ready" ? (file.file?.guide ?? []) : []).filter(
      (g) => isShown(g) && g.c === r.chapter && g.ms === r.ms && g.from === r.from && (g.to ?? g.from) === (r.to ?? r.from),
    );

  return (
    <div class="reading-step">
      <ul class="readings">
        {chapter.readings.map((r) => (
          <li key={`${r.chapter}:${r.from ?? ""}`}>
            <a href={readUrl({ chapter: r.chapter, ...(r.from !== undefined ? { verse: r.from } : {}), ms: r.ms, ch: n })}>
              {readingLabel(r, catalog)}
            </a>
            {r.name && (
              <>
                {" "}
                <Inline text={r.name} />
              </>
            )}
            {guideFor(r).map((g, i) => (
              <p key={i} class="guide-line">
                <strong>Guide:</strong> <Inline text={g.text} />
              </p>
            ))}
          </li>
        ))}
      </ul>
      {chapter.note && (
        <p class="soft">
          <Inline text={chapter.note} />
        </p>
      )}
      {done ? (
        !said && <p>You marked this reading read.</p>
      ) : file.status === "failed" ? (
        <DataError error={file.error} onRetry={onRetry} offlineText={OFFLINE_FORMS} />
      ) : (
        <button type="button" class="primary" disabled={busy || file.status !== "ready"} onClick={() => void markRead()}>
          Mark as read
        </button>
      )}
      <p class="said" role="status">
        {said}
      </p>
      {done && <WayOn n={n} to="exercises" focus={ended} />}
    </div>
  );
}
