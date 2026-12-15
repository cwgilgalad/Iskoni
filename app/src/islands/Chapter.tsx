// A chapter's page (chapter/?n=3&s=lesson), after the approved mockup (docs/design/site/mockups/chapter-review-v1.html):
// its part, title and church use, its five steps with those done marked, and the step shown, which the address names,
// so Back works. The chapter's own file (content/course/NN.json) holds its lesson, exercises and check; while it isn't
// written those steps say so, and the new words and the reading, which come from the data and the outline, work all
// the same.
import { useEffect, useState } from "preact/hooks";
import { findWord, formCard } from "../lib/cards";
import { loadChapter, loadCourseWords, loadOutline, plainText, readingLabel, STEPS, stepsDone, type Step } from "../lib/course";
import { chapterFiles, getJson, loadCatalog } from "../lib/data";
import { openProgress, PAGE_ONLY, type ChapterProgress, type Progress, type StoredCard } from "../lib/progress";
import { chapterUrl, pageUrl, readUrl } from "../lib/refs";
import { readSettings, settingsStore, type Settings } from "../lib/settings";
import { stepNote } from "../lib/status";
import type { Catalog, CourseChapter, CourseOutline, CourseWord, Manuscript, OldChapter, OutlineChapter } from "../lib/types";
import DataError from "./DataError";
import Inline from "./Inline";
import Lesson from "./Lesson";
import Words from "./Words";

const NAMES: Readonly<Record<Step, string>> = {
  lesson: "Lesson",
  words: "New words",
  reading: "Reading",
  exercises: "Exercises",
  check: "Chapter check",
};
const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];
const OFFLINE_LESSON = "This lesson isn't saved on this device yet. Connect to the internet to open it.";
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

  useEffect(() => {
    if (state.status === "ready") document.title = `${plainText(state.base.chapter.title)} · Chapter ${state.base.chapter.n} · Iskoni`;
    else if (state.status === "missing") document.title = "No such chapter · Iskoni";
  }, [state]);

  if (!address || state.status === "loading") return <p class="soft" aria-live="polite">Loading…</p>;
  const { n, step } = address;
  if (state.status === "failed") return <DataError error={state.error} onRetry={() => setAttempt((a) => a + 1)} />;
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

  /** Marks a step done, on the device. */
  const mark = async (s: "lesson" | "words" | "reading") => {
    const next = { ...cp, [s]: Date.now() };
    await progress.putChapter(next);
    setCp(next);
  };

  const fileReady = file.status === "ready" ? file.file : undefined;
  const lessonShown = fileReady?.lesson && stepNote([fileReady.lesson]);
  const lines: Record<Step, string> = {
    lesson: file.status === "loading" ? "…" : file.status === "failed" ? "Couldn't be loaded" : (lessonShown ?? "Being written"),
    words: `${count(words.length, "word", "words")}, the most common first`,
    reading: chapter.readings.map((r) => readingLabel(r, catalog)).join(" and "),
    exercises: "Being written",
    check: "Being written",
  };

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

  if (chapter.stage !== 1) {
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
              done={done.has("lesson")}
              onDone={() => void mark("lesson")}
            />
          ))}
        {shown === "words" && <Words n={n} words={words} progress={progress} done={done.has("words")} onDone={() => mark("words")} />}
        {shown === "reading" && (
          <Reading
            n={n}
            chapter={chapter}
            catalog={catalog}
            file={file}
            onRetry={() => setFileAttempt((a) => a + 1)}
            progress={progress}
            done={done.has("reading")}
            onDone={() => mark("reading")}
          />
        )}
        {shown === "exercises" && <p>This chapter's exercises are being written.</p>}
        {shown === "check" && <p>This chapter's check is being written.</p>}
      </section>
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

/** The reading: a link to each passage on the reading screen, and "Mark as read", which adds the chapter's forms to review. */
function Reading({ n, chapter, catalog, file, onRetry, progress, done, onDone }: ReadingProps) {
  const [busy, setBusy] = useState(false);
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
    } catch {
      setSaid("This reading couldn't be marked read: its words couldn't be loaded or saved. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div class="reading-step">
      <ul class="readings">
        {chapter.readings.map((r) => (
          <li key={`${r.chapter}:${r.from ?? ""}`}>
            <a href={readUrl({ chapter: r.chapter, ...(r.from !== undefined ? { verse: r.from } : {}), ms: r.ms })}>
              {readingLabel(r, catalog)}
            </a>
            {r.name && (
              <>
                {" "}
                <Inline text={r.name} />
              </>
            )}
          </li>
        ))}
      </ul>
      {chapter.note && (
        <p class="soft">
          <Inline text={chapter.note} />
        </p>
      )}
      {done ? (
        <p>You marked this reading read.</p>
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
    </div>
  );
}
