// A chapter's new words: the words of its readings no earlier chapter taught, most common first, each with its headword,
// part of speech and the Greek it usually translates. "Add these N words to my review" adds a word card for each word
// not yet in the review, marks the step done, and shows the way on to the reading.
import { useEffect, useState } from "preact/hooks";
import { courseWordCard, lemmaMeaning } from "../lib/cards";
import { loadGreekLexicon, loadLexicon } from "../lib/data";
import { loadWording, type Wording } from "../lib/grammar";
import { glossFor, loadMeanings, meaningsNote, shownMeaning } from "../lib/meanings";
import { headword } from "../lib/notes";
import type { Progress } from "../lib/progress";
import { pageUrl } from "../lib/refs";
import type { CourseWord, GreekLexicon, Lexicon, Meanings } from "../lib/types";
import DataError from "./DataError";
import Head from "./Head";
import WayOn from "./WayOn";

const OFFLINE_WORDS =
  "The dictionary isn't saved on this device yet, so this chapter's words can't be shown. Connect to the internet and try again.";

/** `meanings` are ours, and none when they can't be fetched: every word then shows the Greek meaning. */
type Data = { lex: Lexicon; glex: GreekLexicon; wd: Wording; had: Set<string>; meanings?: Meanings };
type State = { status: "loading" } | { status: "failed"; error: unknown } | { status: "ready"; data: Data };

type Props = { n: number; words: CourseWord[]; progress: Progress; done: boolean; onDone: () => Promise<void> };

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default function Words({ n, words, progress, done, onDone }: Props) {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [ended, setEnded] = useState(false);
  const [said, setSaid] = useState("");

  useEffect(() => {
    let live = true;
    setState({ status: "loading" });
    Promise.all([loadLexicon(), loadGreekLexicon(), loadWording(), progress.cards(), loadMeanings().catch(() => undefined)])
      .then(([lex, glex, wd, cards, meanings]) => live && setState({ status: "ready", data: { lex, glex, wd, had: new Set(cards.map((c) => c.id)), meanings } }))
      .catch((error) => live && setState({ status: "failed", error }));
    return () => {
      live = false;
    };
  }, [attempt]);

  if (state.status === "loading") return <p class="soft">Loading…</p>;
  if (state.status === "failed") return <DataError error={state.error} onRetry={() => setAttempt((a) => a + 1)} offlineText={OFFLINE_WORDS} />;
  const { lex, glex, wd, had, meanings } = state.data;
  const missing = words.filter((w) => !had.has(`w:${w.l}`));
  // each word's meaning: ours where one is shown, else the Greek it usually translates
  const glosses = words.map((w) => glossFor(shownMeaning(meanings, w.l), lemmaMeaning(w.l, lex, glex)));
  const ours = glosses.flatMap((g) => (g.ours ? [g.ours] : []));
  const greeks = glosses.some((g) => !g.ours);

  const add = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const have = new Set((await progress.cards()).map((c) => c.id));
      const now = Date.now();
      const fresh = words.filter((w) => !have.has(`w:${w.l}`)).map((w) => courseWordCard(w, n, "words", now));
      await progress.putCards(fresh);
      await onDone();
      setState({ status: "ready", data: { ...state.data, had: new Set([...have, ...fresh.map((c) => c.id)]) } });
      const already = words.length - fresh.length;
      setSaid(
        fresh.length
          ? `Added ${count(fresh.length, "word", "words")} to your review.${already ? ` ${count(already, "was", "were")} there already.` : ""}`
          : `${count(words.length, "word was", "words were")} in your review already.`,
      );
      setEnded(true);
    } catch {
      setSaid("Your review couldn't be saved on this device. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div class="words-step">
      {!ours.length && <p class="soft">The meanings are the Greek each word usually translates, from Dodson's lexicon, not yet checked.</p>}
      {ours.length > 0 && <p class="soft">{meaningsNote(ours)}</p>}
      {ours.length > 0 && greeks && (
        <p class="soft">
          Where a word has no checked meaning yet, its meaning is the Greek it usually translates, from Dodson's lexicon, not yet checked.
        </p>
      )}
      <ol class="words">
        {words.map((w, i) => {
          const e = lex.entries[w.l];
          const meaning = lemmaMeaning(w.l, lex, glex);
          const gloss = glosses[i];
          return (
            <li key={w.l}>
              <a class="hw" href={pageUrl(`word/?l=${encodeURIComponent(w.l)}`)}>
                <Head hw={headword(e)} />
              </a>{" "}
              {e && <span class="pos soft">{wd.pos[e.p] ?? e.p}</span>}{" "}
              <span class="meaning">
                {gloss.ours ? (
                  gloss.ours.short
                ) : meaning ? (
                  <>
                    <span lang="grc">{meaning.lemma}</span>
                    {meaning.brief && `: ${meaning.brief}`}
                  </>
                ) : (
                  "No meaning yet."
                )}
              </span>
            </li>
          );
        })}
      </ol>
      {!done || missing.length ? (
        <button type="button" class="primary" disabled={busy} onClick={() => void add()}>
          Add these {words.length} words to my review
        </button>
      ) : (
        !said && <p>These {words.length} words are in your review.</p>
      )}
      <p class="said" role="status">
        {said}
      </p>
      {done && <WayOn n={n} to="reading" focus={ended} />}
    </div>
  );
}
