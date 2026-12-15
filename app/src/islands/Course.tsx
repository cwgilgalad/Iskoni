// The course page: the four parts and their chapters in the classic order, the steps done in each chapter written so far,
// and where to go on. Chapters 13–30 are listed, marked "Later", until they are written.
import { useEffect, useState } from "preact/hooks";
import { loadOutline, nextChapter, STEPS, stepsDone } from "../lib/course";
import { openProgress, PAGE_ONLY, type ChapterProgress } from "../lib/progress";
import { chapterUrl } from "../lib/refs";
import type { CourseOutline } from "../lib/types";
import DataError from "./DataError";
import Inline from "./Inline";

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];
const OFFLINE_COURSE = "The course isn't saved on this device yet. Connect to the internet to open it.";

type State =
  | { status: "loading" }
  | { status: "failed"; error: unknown }
  | { status: "ready"; outline: CourseOutline; done: ChapterProgress[]; kept: "device" | "page" };

export default function Course() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    setState({ status: "loading" });
    (async () => {
      const [outline, progress] = await Promise.all([loadOutline(), openProgress()]);
      const done = await progress.chapters();
      if (live) setState({ status: "ready", outline, done, kept: progress.kept });
    })().catch((error) => live && setState({ status: "failed", error }));
    return () => {
      live = false;
    };
  }, [attempt]);

  if (state.status === "loading") return <p class="soft" aria-live="polite">Loading…</p>;
  if (state.status === "failed") {
    return <DataError error={state.error} onRetry={() => setAttempt((a) => a + 1)} offlineText={OFFLINE_COURSE} />;
  }
  const { outline, done, kept } = state;
  const by = new Map(done.map((c) => [c.n, c]));
  const next = nextChapter(outline, done);
  return (
    <div class="course">
      {kept === "page" && <p class="soft">{PAGE_ONLY}</p>}
      {next !== undefined && (
        <p class="continue">
          <a href={chapterUrl(next)}>Continue with chapter {next}</a>
        </p>
      )}
      {outline.parts.map((part) => (
        <section key={part.n} aria-labelledby={`part-${part.n}`}>
          <h2 id={`part-${part.n}`}>
            Part {ROMAN[part.n - 1]} · <Inline text={part.title} />
          </h2>
          <ol class="chapters">
            {outline.chapters
              .filter((c) => c.part === part.n)
              .map((c) => (
                <li key={c.n}>
                  {c.stage === 1 ? (
                    <a href={chapterUrl(c.n)}>
                      {c.n}. <Inline text={c.title} />
                    </a>
                  ) : (
                    <span>
                      {c.n}. <Inline text={c.title} />
                    </span>
                  )}
                  <span class="soft"> · {c.stage === 1 ? `${stepsDone(by.get(c.n)).size} of ${STEPS.length} steps` : "Later"}</span>
                </li>
              ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
