// The course page: the four parts and their chapters in the classic order, the steps done in each chapter written so far,
// and where to go on. Chapters 13–30 are listed, marked "Later", until they are written. A learner who already reads
// Cyrillic can test out of Part I: its chapters' check questions asked together, and with 80% right its chapters are
// marked done and their words put into the review.
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { courseWordCard } from "../lib/cards";
import { loadChapter, loadCourseWords, loadOutline, nextChapter, openThrough, STEPS, stepsDone } from "../lib/course";
import { loadCatalog } from "../lib/data";
import { score } from "../lib/exercise";
import { openProgress, PAGE_ONLY, type ChapterProgress, type Progress, type StoredCard } from "../lib/progress";
import { chapterUrl, pageUrl } from "../lib/refs";
import { readSettings, settingsStore } from "../lib/settings";
import { isShown } from "../lib/status";
import type { Catalog, CourseOutline, CourseWords } from "../lib/types";
import DataError from "./DataError";
import { Series, type Asked } from "./Exercise";
import Inline from "./Inline";
import { useReturn } from "./useReturn";

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];
const OFFLINE_COURSE = "The course isn't saved on this device yet. Connect to the internet to open it.";
const OFFLINE_TEST = "Testing out needs files that aren't saved on this device yet. Connect to the internet and try again.";
/** The share of questions right that tests out of Part I. */
const PASS = 0.8;

type State =
  | { status: "loading" }
  | { status: "failed"; error: unknown }
  | { status: "ready"; outline: CourseOutline; done: ChapterProgress[]; progress: Progress };

/** Part I's chapters, and their check questions shown, each with its chapter. */
type PartOne = { chapters: number[]; items: Asked[] };

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const chaptersLabel = (ns: number[]) =>
  ns.length === 1 ? `chapter ${ns[0]}` : `chapters ${ns.slice(0, -1).join(", ")} and ${ns[ns.length - 1]}`;

/** Part I's chapters and their check questions, when every one of them has some to ask. */
async function partOne(outline: CourseOutline): Promise<PartOne | undefined> {
  const chapters = outline.chapters.filter((c) => c.part === 1 && c.n <= openThrough(outline)).map((c) => c.n);
  const files = await Promise.all(chapters.map((n) => loadChapter(n)));
  const items = files.map((f, i) => (f?.check ?? []).filter((x) => isShown(x)).map((item) => ({ item, n: chapters[i] })));
  return chapters.length && items.every((list) => list.length) ? { chapters, items: items.flat() } : undefined;
}

/** The way into the story of the language, which needs only its own file, so it shows whatever state the course is in. */
function StoryLink() {
  return (
    <p class="story-link">
      <a href={pageUrl("story/")}>The story of the language</a>
    </p>
  );
}

export default function Course() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [part, setPart] = useState<PartOne>();
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    let live = true;
    setState({ status: "loading" });
    (async () => {
      const [outline, progress] = await Promise.all([loadOutline(), openProgress()]);
      const done = await progress.chapters();
      if (live) setState({ status: "ready", outline, done, progress });
      // Without Part I's checks, the course simply doesn't offer the test
      const one = await partOne(outline).catch(() => undefined);
      if (live) setPart(one);
    })().catch((error) => live && setState({ status: "failed", error }));
    return () => {
      live = false;
    };
  }, [attempt]);
  // Come back to, it shows the steps done since
  useReturn(() => {
    if (state.status !== "ready") return;
    state.progress.chapters().then((done) => setState((s) => (s.status === "ready" ? { ...s, done } : s)), () => undefined);
  });

  if (state.status === "loading") {
    return (
      <>
        <StoryLink />
        <p class="soft" aria-live="polite">Loading…</p>
      </>
    );
  }
  if (state.status === "failed") {
    return (
      <>
        <StoryLink />
        <DataError error={state.error} onRetry={() => setAttempt((a) => a + 1)} offlineText={OFFLINE_COURSE} />
      </>
    );
  }
  const { outline, done, progress } = state;
  const by = new Map(done.map((c) => [c.n, c]));
  const next = nextChapter(outline, done);
  const open = openThrough(outline);
  const kept = progress.kept === "page" && <p class="soft">{PAGE_ONLY}</p>;

  if (testing && part) {
    return (
      <div class="course">
        {kept}
        <TestOut
          part={part}
          outline={outline}
          progress={progress}
          onBack={() => {
            setTesting(false);
            setAttempt((a) => a + 1);
          }}
        />
      </div>
    );
  }

  const partDone = part?.chapters.every((n) => stepsDone(by.get(n)).size === STEPS.length);
  return (
    <div class="course">
      {kept}
      {next !== undefined && (
        <p class="continue">
          <a href={chapterUrl(next)}>Continue with chapter {next}</a>
        </p>
      )}
      <StoryLink />
      {outline.parts.map((p) => (
        <section key={p.n} aria-labelledby={`part-${p.n}`}>
          <h2 id={`part-${p.n}`}>
            Part {ROMAN[p.n - 1]} · <Inline text={p.title} />
          </h2>
          {p.n === 1 && part && !partDone && (
            <p class="test-out">
              Already read Cyrillic?{" "}
              <button type="button" class="link" onClick={() => setTesting(true)}>
                Test out of Part I
              </button>
            </p>
          )}
          <ol class="chapters">
            {outline.chapters
              .filter((c) => c.part === p.n)
              .map((c) => (
                <li key={c.n}>
                  {c.n <= open ? (
                    <a href={chapterUrl(c.n)}>
                      {c.n}. <Inline text={c.title} />
                    </a>
                  ) : (
                    <span>
                      {c.n}. <Inline text={c.title} />
                    </span>
                  )}
                  <span class="soft"> · {c.n <= open ? `${stepsDone(by.get(c.n)).size} of ${STEPS.length} steps` : "Later"}</span>
                </li>
              ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

type TestProps = { part: PartOne; outline: CourseOutline; progress: Progress; onBack: () => void };

type Ended =
  | { passed: false; right: number; of: number }
  | { passed: true; right: number; of: number; words: number; next: number | undefined }
  | { passed: true; right: number; of: number; failed: true };

/** Testing out of Part I: its check questions together, then the result, and Part I marked done with 80% right. */
function TestOut({ part, outline, progress, onBack }: TestProps) {
  const [ready, setReady] = useState<{ catalog: Catalog; words: CourseWords } | { error: unknown }>();
  const [attempt, setAttempt] = useState(0);
  const [ended, setEnded] = useState<Ended>();
  const heading = useRef<HTMLHeadingElement>(null);
  const result = useRef<HTMLParagraphElement>(null);
  const need = Math.ceil(PASS * part.items.length);
  const spelling = readSettings(settingsStore()).spelling;

  useEffect(() => {
    let live = true;
    Promise.all([loadCatalog(), loadCourseWords()])
      .then(([catalog, words]) => live && setReady({ catalog, words }))
      .catch((error) => live && setReady({ error }));
    return () => {
      live = false;
    };
  }, [attempt]);
  // The heading takes focus as the test opens, so its terms are read first; the result as it ends
  useLayoutEffect(() => {
    heading.current?.focus();
  }, []);
  useLayoutEffect(() => {
    if (ended) result.current?.focus();
  }, [ended]);

  const end = async (results: boolean[]) => {
    const s = score(results);
    if (s.right < need || !ready || "error" in ready) return setEnded({ passed: false, ...s });
    try {
      const now = Date.now();
      const words = part.chapters.flatMap((n) => (ready.words.chapters[String(n)] ?? []).map((w) => ({ w, n })));
      const have = new Set((await progress.cards()).map((c) => c.id));
      const fresh = new Map<string, StoredCard>();
      for (const { w, n } of words) if (!have.has(`w:${w.l}`) && !fresh.has(`w:${w.l}`)) fresh.set(`w:${w.l}`, courseWordCard(w, n, "test", now));
      await progress.putCards([...fresh.values()]);
      for (const n of part.chapters) await progress.changeChapter(n, { out: now });
      setEnded({ passed: true, ...s, words: new Set(words.map(({ w }) => w.l)).size, next: nextChapter(outline, await progress.chapters()) });
    } catch {
      setEnded({ passed: true, ...s, failed: true });
    }
  };

  return (
    <section class="testing" aria-labelledby="testing-out">
      <h2 id="testing-out" tabIndex={-1} ref={heading}>
        Testing out of Part I
      </h2>
      {!ended && (
        <p>
          {count(part.items.length, "question", "questions")} from {chaptersLabel(part.chapters)}. With {need} right, Part I is marked
          done.
        </p>
      )}
      {!ended &&
        (ready === undefined ? (
          <p class="soft">Loading…</p>
        ) : "error" in ready ? (
          <DataError error={ready.error} onRetry={() => setAttempt((a) => a + 1)} offlineText={OFFLINE_TEST} />
        ) : (
          <Series
            items={part.items}
            noun="Question"
            part="check"
            catalog={ready.catalog}
            spelling={spelling}
            focus={false}
            onEnd={(results) => void end(results)}
          />
        ))}
      {ended && !ended.passed && (
        <>
          <p class="result" tabIndex={-1} ref={result}>
            Part I is worth doing: you got {ended.right} of {ended.of}.
          </p>
          <p class="go">
            <a href={chapterUrl(part.chapters[0])}>Start with chapter {part.chapters[0]}</a>
          </p>
        </>
      )}
      {ended && ended.passed && "failed" in ended && (
        <p class="result" tabIndex={-1} ref={result}>
          You got {ended.right} of {ended.of} right, but Part I couldn't be marked done on this device. Try again.
        </p>
      )}
      {ended && ended.passed && "words" in ended && (
        <>
          <p class="result" tabIndex={-1} ref={result}>
            You got {ended.right} of {ended.of} right. Part I is marked done, and its {ended.words} words are in your review.
          </p>
          {ended.next !== undefined && (
            <p class="go">
              <a href={chapterUrl(ended.next)}>Continue with chapter {ended.next}</a>
            </p>
          )}
        </>
      )}
      <button type="button" class="secondary" onClick={onBack}>
        Back to the course
      </button>
    </section>
  );
}
