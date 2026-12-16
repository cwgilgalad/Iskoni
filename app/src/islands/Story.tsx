// The story of the language (story/): each section that is shown, with its heading as the anchor of its id, its
// blocks as lessons show them, what its record says about how it was checked, and "Report a mistake". A section that
// is a draft shows only in the review build, so a story with none shown says it is being written. The file
// (content/story.json) and the catalog its examples read are fetched at run time.
import { useEffect, useState } from "preact/hooks";
import { plainText } from "../lib/course";
import { getJson, loadCatalog } from "../lib/data";
import { readSettings, settingsStore } from "../lib/settings";
import { isShown } from "../lib/status";
import type { Catalog, Story as StoryFile } from "../lib/types";
import DataError from "./DataError";
import Inline from "./Inline";
import LessonBlockView from "./LessonBlock";
import ReportLinks from "./ReportLinks";
import StatusLine from "./StatusLine";

/** The file the story is written in, which a draft's status line and a report name. */
export const STORY_FILE = "content/story.json";
const OFFLINE_STORY = "The story of the language isn't saved on this device yet. Connect to the internet to open it.";

type State = { status: "loading" } | { status: "failed"; error: unknown } | { status: "ready"; story: StoryFile; catalog: Catalog };

export default function Story() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const spelling = readSettings(settingsStore()).spelling;

  useEffect(() => {
    let live = true;
    setState({ status: "loading" });
    Promise.all([getJson<StoryFile>("story.json", "content"), loadCatalog()])
      .then(([story, catalog]) => live && setState({ status: "ready", story, catalog }))
      .catch((error) => live && setState({ status: "failed", error }));
    return () => {
      live = false;
    };
  }, [attempt]);

  // The address may name a section (story/#sounds), which isn't on the page until the file has arrived
  useEffect(() => {
    if (state.status === "ready" && location.hash.length > 1) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
  }, [state.status]);

  if (state.status === "loading") return <p class="soft" aria-live="polite">Loading…</p>;
  if (state.status === "failed") return <DataError error={state.error} onRetry={() => setAttempt((a) => a + 1)} offlineText={OFFLINE_STORY} />;
  const shown = state.story.sections.filter((s) => isShown(s));
  if (!shown.length) return <p>This chapter is being written.</p>;
  return (
    <div class="story">
      {shown.map((s) => (
        <section key={s.id} class="lesson" aria-labelledby={s.id}>
          <h2 id={s.id}>
            <Inline text={s.h} />
          </h2>
          {s.blocks.map((b, i) => (
            <LessonBlockView key={i} b={b} catalog={state.catalog} spelling={spelling} />
          ))}
          <StatusLine item={s} path={STORY_FILE} />
          <ReportLinks
            report={{
              what: "story section",
              where: `The story of the language, ${plainText(s.h)}`,
              ids: [STORY_FILE, s.id],
              shown: plainText(s.h),
              page: location.href,
            }}
          />
        </section>
      ))}
    </div>
  );
}
