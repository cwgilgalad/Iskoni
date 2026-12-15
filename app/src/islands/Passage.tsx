// Verses of a manuscript as a lesson's example shows them: a link to them on the reading screen, the verse numbers,
// the words in the learner's spelling, and the words the lesson is about marked.
import { Fragment } from "preact";
import { useEffect, useState } from "preact/hooks";
import { groupsInRange, readingLabel } from "../lib/course";
import { chapterFiles, DataError as LoadError, getJson } from "../lib/data";
import { readUrl } from "../lib/refs";
import type { Settings } from "../lib/settings";
import { oldShown } from "../lib/shown";
import type { Catalog, OldChapter, Passage as Verses } from "../lib/types";
import Cu from "./Cu";
import DataError from "./DataError";

type State = { status: "loading" } | { status: "failed"; error: unknown } | { status: "ready"; ch: OldChapter };

type Props = { passage: Verses; catalog: Catalog; spelling: Settings["spelling"] };

export default function Passage({ passage, catalog, spelling }: Props) {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const chapter = catalog.chapters.find((c) => c.key === passage.c);

  useEffect(() => {
    let live = true;
    setState({ status: "loading" });
    const path = chapter && chapterFiles(chapter).old;
    (path ? getJson<OldChapter>(path) : Promise.reject(new LoadError(`treebank/old/${passage.c}`, false)))
      .then((ch) => live && setState({ status: "ready", ch }))
      .catch((error) => live && setState({ status: "failed", error }));
    return () => {
      live = false;
    };
  }, [attempt]);

  const to = passage.to ?? passage.from;
  const label = readingLabel({ chapter: passage.c, from: passage.from, to, ms: passage.ms }, catalog);
  const marked = new Set(passage.mark ?? []);
  return (
    <div class="verses">
      <p class="ref">
        <a href={readUrl({ chapter: passage.c, verse: passage.from, ms: passage.ms })}>
          {label}, {catalog.texts[passage.ms]?.title ?? passage.ms}
        </a>
      </p>
      {state.status === "loading" && <p class="soft">Loading…</p>}
      {state.status === "failed" && <DataError error={state.error} onRetry={() => setAttempt((a) => a + 1)} />}
      {state.status === "ready" && (
        <p class="text">
          {groupsInRange(state.ch, passage.ms, passage.from, to).map((g) => (
            <Fragment key={g.w[0]?.id}>
              {g.refs[0] && <sup class="vn">{g.refs[0].slice(g.refs[0].lastIndexOf(".") + 1)}</sup>}
              {g.w.map((w) => (
                <Fragment key={w.id}>
                  {w.b}
                  {marked.has(w.id) ? (
                    <mark>
                      <Cu text={oldShown(w, spelling)} />
                    </mark>
                  ) : (
                    <Cu text={oldShown(w, spelling)} />
                  )}
                  {w.a ?? " "}
                </Fragment>
              ))}
            </Fragment>
          ))}
        </p>
      )}
    </div>
  );
}
