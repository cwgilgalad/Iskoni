// Verses of a manuscript as a lesson's example shows them: a link to them on the reading screen, the verse numbers,
// the words in the learner's spelling, and the words the lesson is about marked. In a find exercise each word is a
// button to tap; once the learner has picked one, the answers and a wrong pick are marked, and none can be tapped.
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

/** Words to tap: what a tap does, and once answered, the word picked and the answers. */
export type Pick = { onPick: (t: string) => void; answered?: { picked: string; right: readonly string[] } | undefined };

type Props = {
  passage: Verses;
  catalog: Catalog;
  spelling: Settings["spelling"];
  pick?: Pick | undefined;
  /** Given the chapter once it is loaded. */
  onReady?: ((ch: OldChapter) => void) | undefined;
};

export default function Passage({ passage, catalog, spelling, pick, onReady }: Props) {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const chapter = catalog.chapters.find((c) => c.key === passage.c);

  useEffect(() => {
    let live = true;
    setState({ status: "loading" });
    const path = chapter && chapterFiles(chapter).old;
    (path ? getJson<OldChapter>(path) : Promise.reject(new LoadError(`treebank/old/${passage.c}`, false)))
      .then((ch) => {
        if (!live) return;
        setState({ status: "ready", ch });
        onReady?.(ch);
      })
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
              {g.w.map((w) => {
                const word = marked.has(w.id) ? (
                  <mark>
                    <Cu text={oldShown(w, spelling)} />
                  </mark>
                ) : (
                  <Cu text={oldShown(w, spelling)} />
                );
                return (
                  <Fragment key={w.id}>
                    <Between text={w.b ?? ""} />
                    {pick ? (
                      <button type="button" class={wordClass(w.id, pick)} disabled={!!pick.answered} onClick={() => pick.onPick(w.id)}>
                        {word}
                      </button>
                    ) : (
                      word
                    )}
                    <Between text={w.a ?? " "} />
                  </Fragment>
                );
              })}
            </Fragment>
          ))}
        </p>
      )}
    </div>
  );
}

/** What stands between two words: the scribe's points and marks, in the old text's font as the words are. */
function Between({ text }: { text: string }) {
  return text.trim() ? <span lang="cu">{text}</span> : <>{text}</>;
}

/** A word to tap, and once answered, whether it is an answer or the wrong pick. */
function wordClass(t: string, pick: Pick): string {
  const a = pick.answered;
  return a?.right.includes(t) ? "word right" : a?.picked === t ? "word wrong" : "word";
}
