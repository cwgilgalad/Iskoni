// The daily review: the cards due today and today's new cards, one at a time, after the approved mockup
// (docs/design/site/mockups/chapter-review-v1.html). Each answer is saved before the next card shows, so the learner
// can stop at any card. A card's chapter is loaded when the card comes up, once per chapter. A card that can't be
// shown (its word is gone from the data, or a form card's chapter can't be fetched) is skipped and kept, and the end
// says how many couldn't be shown for want of their chapter, and why.
import { Fragment } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { remindToSave } from "../lib/backup";
import { cardFace, unshownNote, type Face } from "../lib/cards";
import { chapterFiles, DataError as LoadError, getJson, loadCatalog, loadGreekLexicon, loadLexicon } from "../lib/data";
import { loadWording, type Wording } from "../lib/grammar";
import { loadMeanings, MEANINGS_FILE } from "../lib/meanings";
import type { Part } from "../lib/notes";
import { openProgress, PAGE_ONLY, type Progress, type StoredCard } from "../lib/progress";
import { pageUrl } from "../lib/refs";
import { durationLabel, grade, intervalLabel, minutesFor, nextDue, nextInSession, preview, todaysQueue } from "../lib/schedule";
import { readSettings, settingsStore, type Settings } from "../lib/settings";
import { statusParts } from "../lib/status";
import type { Catalog, CourseOutline, GreekLexicon, Lexicon, Meanings, OldChapter } from "../lib/types";
import Cu from "./Cu";
import DataError from "./DataError";
import Head from "./Head";
import ReportLinks from "./ReportLinks";
import { useReturn } from "./useReturn";

const OFFLINE_REVIEW =
  "The dictionary isn't saved on this device yet, so your review can't be shown. Connect to the internet and try again.";

/** Without the outline, a card's source doesn't name the chapter whose reading it came from. */
const NO_OUTLINE: CourseOutline = { schema: 1, open: 0, parts: [], chapters: [] };

/** `meanings` are ours, and none when they can't be fetched: the cards then show the Greek meaning. */
type Data = { lex: Lexicon; glex: GreekLexicon; wd: Wording; catalog: Catalog; outline: CourseOutline; meanings?: Meanings; settings: Settings };
/** Today's session: the cards still in it, the cards shown so far, and how many it has; and how many it left out
 * because their chapter couldn't be loaded, and whether any of those for being offline. */
type Session = { left: StoredCard[]; seen: Set<string>; total: number; unshown: number; offline: boolean };
type Phase =
  | { at: "loading" }
  | { at: "failed"; error: unknown }
  | { at: "start"; count: number; next?: number; stopped: boolean }
  // `answer` holds when each answer would bring the card back, once the answer is shown
  | { at: "card"; card: StoredCard; face: Face; seen: number; total: number; answer?: { missed: string; got: string } }
  // `remind` holds when the end reminds the learner to save their progress to a file
  | { at: "done"; next?: number; remind: boolean; shown: number; unshown: number; offline: boolean };

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Whether the end of this review reminds the learner to save their progress to a file, recording that it did. */
async function reminding(p: Progress, cards: number, now: number): Promise<boolean> {
  try {
    const remind = remindToSave(cards, await p.meta<number>("exported"), await p.meta<number>("reminded"), now);
    if (remind) await p.setMeta("reminded", now);
    return remind;
  } catch {
    return false; // a reminder that can't be recorded would come back every day
  }
}
const parts = (ps: Part[]) => ps.map((p, i) => (p.lang ? <span key={i} lang={p.lang}>{p.text}</span> : p.text));

export default function Review() {
  const [phase, setPhase] = useState<Phase>({ at: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [focusKey, setFocusKey] = useState(0);
  const store = useRef<Progress | undefined>(undefined);
  const data = useRef<Data | undefined>(undefined);
  const session = useRef<Session>({ left: [], seen: new Set(), total: 0, unshown: 0, offline: false });
  const busy = useRef(false);
  const shown = useRef(phase);
  shown.current = phase;
  const askRef = useRef<HTMLParagraphElement>(null);
  const ansRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLParagraphElement>(null);

  /** Whether a card's word is still in the data: a card whose word is gone is kept, and left out. */
  const known = (c: StoredCard) => !!data.current?.lex.entries[c.lemma];

  /** Before the start: today's cards, counted, and when the next card is due if there are none. */
  const startPhase = (cards: StoredCard[], stopped: boolean): Phase => {
    const now = Date.now();
    if (!data.current) return { at: "start", count: 0, stopped };
    const { due, fresh } = todaysQueue(cards, now, data.current.settings.newPerDay, known);
    session.current = { left: [...due, ...fresh], seen: new Set(), total: due.length + fresh.length, unshown: 0, offline: false };
    return { at: "start", count: due.length + fresh.length, next: nextDue(cards, now, known), stopped };
  };

  // The cards on the device, and what their faces need when there are any
  useEffect(() => {
    let live = true;
    setPhase({ at: "loading" });
    (async () => {
      const progress = await openProgress();
      store.current = progress;
      const cards = await progress.cards();
      if (cards.length) {
        const [lex, glex, wd, catalog, outline, meanings] = await Promise.all([
          loadLexicon(),
          loadGreekLexicon(),
          loadWording(),
          loadCatalog(),
          getJson<CourseOutline>("course/outline.json", "content").catch(() => NO_OUTLINE),
          loadMeanings().catch(() => undefined),
        ]);
        data.current = { lex, glex, wd, catalog, outline, meanings, settings: readSettings(settingsStore()) };
      }
      if (live) setPhase(startPhase(cards, false));
    })().catch((error) => live && setPhase({ at: "failed", error }));
    return () => {
      live = false;
    };
  }, [attempt]);

  // Come back to before the start or after the end, perhaps on the next day, it offers the cards of now. The end stays
  // while there are none, and while it says why some couldn't be shown.
  useReturn(() => {
    if ((phase.at !== "start" && phase.at !== "done") || busy.current || !store.current) return;
    void store.current.cards().then((cards) => {
      const phase = shown.current;
      if ((phase.at !== "start" && phase.at !== "done") || busy.current) return;
      if (cards.length && !data.current) return setAttempt((a) => a + 1);
      if (data.current) data.current.settings = readSettings(settingsStore());
      const fresh = startPhase(cards, phase.at === "start" && phase.stopped);
      if (phase.at === "start" || (fresh.at === "start" && fresh.count && !phase.unshown)) setPhase(fresh);
    }, () => undefined);
  });

  /** The old words of a chapter, fetched once: none when the data has no such chapter, and why when its file can't be
   * fetched. */
  const chapterOf = async (key: string): Promise<OldChapter | LoadError | undefined> => {
    const c = data.current!.catalog.chapters.find((x) => x.key === key);
    const path = c && chapterFiles(c).old;
    if (!path) return undefined;
    return getJson<OldChapter>(path).catch((error: unknown) => (error instanceof LoadError ? error : new LoadError(path, false)));
  };

  /** Shows the session's next card that has a face, or the end. */
  const advance = async () => {
    const s = session.current;
    const d = data.current!;
    for (;;) {
      const now = Date.now();
      const card = nextInSession(s.left, now);
      if (!card) {
        const cards = await store.current!.cards();
        setPhase({ at: "done", next: nextDue(cards, now, known), remind: await reminding(store.current!, cards.length, now),
          shown: s.seen.size, unshown: s.unshown, offline: s.offline });
        break;
      }
      const got = card.ctx ? await chapterOf(card.ctx.c) : undefined;
      const chapter = got instanceof LoadError ? undefined : got;
      const face = cardFace(card, { lex: d.lex, glex: d.glex, wd: d.wd, outline: d.outline, meanings: d.meanings, chapter, spelling: d.settings.spelling });
      if (face) {
        s.seen.add(card.id);
        setPhase({ at: "card", card, face, seen: s.seen.size, total: s.total });
        break;
      }
      // a card without a face is skipped, kept, and left out of the count; the end says why, if its chapter couldn't
      // be loaded
      if (got instanceof LoadError) {
        s.unshown += 1;
        s.offline ||= got.offline;
      }
      s.left = s.left.filter((c) => c !== card);
      s.total -= 1;
    }
    setFocusKey((k) => k + 1);
  };

  const start = () => {
    if (busy.current) return;
    busy.current = true;
    advance()
      .catch((error) => setPhase({ at: "failed", error }))
      .finally(() => (busy.current = false));
  };

  const reveal = () => {
    if (phase.at !== "card" || phase.answer) return;
    const now = Date.now();
    const p = preview(phase.card, now);
    setPhase({ ...phase, answer: { missed: intervalLabel(now, p.missed), got: intervalLabel(now, p.got) } });
    setFocusKey((k) => k + 1);
  };

  const answer = async (got: boolean) => {
    if (phase.at !== "card" || !phase.answer || busy.current) return;
    busy.current = true;
    try {
      const graded = grade(phase.card, got, Date.now());
      await store.current!.putCards([graded]); // saved before the next card shows
      session.current.left = session.current.left.map((c) => (c.id === graded.id ? graded : c));
      await advance();
    } catch (error) {
      setPhase({ at: "failed", error });
    } finally {
      busy.current = false;
    }
  };

  const stop = async () => {
    if (busy.current) return;
    try {
      setPhase(startPhase(await store.current!.cards(), true));
      setFocusKey((k) => k + 1);
    } catch (error) {
      setPhase({ at: "failed", error });
    }
  };

  // Focus moves to the new card's question, to the answer once shown, and to what the end or a stop says, as soon
  // as it is drawn
  useLayoutEffect(() => {
    if (!focusKey) return;
    const el = phase.at === "card" ? (phase.answer ? ansRef.current : askRef.current) : endRef.current;
    el?.focus();
  }, [focusKey]);

  // The keys: Space or Enter shows the answer (where focus isn't on a control of its own), 1 is "Missed it", 2 "Got it".
  // The listener reads the latest render, so a key pressed as soon as the answer shows counts.
  const latest = useRef({ phase, reveal, answer });
  latest.current = { phase, reveal, answer };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const { phase, reveal, answer } = latest.current;
      if (phase.at !== "card" || e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return;
      const on = e.target instanceof Element ? e.target : null;
      if (on?.closest("input, textarea, select, [contenteditable]")) return;
      if (!phase.answer) {
        if ((e.key === " " || e.key === "Enter") && !on?.closest("button, a")) {
          e.preventDefault();
          reveal();
        }
      } else if (e.key === "1" || e.key === "2") {
        e.preventDefault();
        void answer(e.key === "2");
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  if (phase.at === "loading") return <p class="soft" aria-live="polite">Loading…</p>;
  if (phase.at === "failed") {
    return <DataError error={phase.error} onRetry={() => setAttempt((a) => a + 1)} offlineText={OFFLINE_REVIEW} />;
  }
  const kept = store.current?.kept === "page" && <p class="soft">{PAGE_ONLY}</p>;

  if (phase.at === "start") {
    return (
      <div class="review">
        {kept}
        {phase.stopped && (
          <p class="stopped" tabIndex={-1} ref={endRef}>
            Stopped. Every answer so far is saved.
          </p>
        )}
        {phase.count > 0 ? (
          <>
            <p class="count soft">
              {plural(phase.count, "card")} today · about {plural(minutesFor(phase.count), "minute")}
            </p>
            <button type="button" class="primary" onClick={start}>
              Start
            </button>
          </>
        ) : (
          <>
            <p>Nothing to review today.</p>
            {phase.next !== undefined && <p class="soft">The next card is due in {durationLabel(Date.now(), phase.next)}.</p>}
            <p class="soft">
              Words join your review when you finish a chapter's New words step in <a href={pageUrl("course/")}>the course</a>, or
              tap words while <a href={pageUrl("")}>reading</a>.
            </p>
          </>
        )}
      </div>
    );
  }

  if (phase.at === "done") {
    return (
      <div class="review">
        {kept}
        {/* when no card could be shown, the end says only why */}
        {(phase.shown > 0 || !phase.unshown) && (
          <p class="done" tabIndex={-1} ref={endRef}>
            Done for today.
          </p>
        )}
        {phase.unshown > 0 && (
          <p class="done" tabIndex={-1} ref={phase.shown > 0 ? undefined : endRef}>
            {unshownNote(phase.unshown, phase.offline)}
          </p>
        )}
        {phase.next !== undefined && <p class="soft">The next card is due in {durationLabel(Date.now(), phase.next)}.</p>}
        {phase.remind && (
          <p class="remind">
            Your progress lives only in this browser. Save it to a file now and then, in{" "}
            <a href={`${pageUrl("settings/")}#your-progress`}>Settings</a>.
          </p>
        )}
        <p class="go">
          <a href={pageUrl("course/")}>Go on with the course</a>
        </p>
      </div>
    );
  }

  const { card, face, answer: labels } = phase;
  const marked = face.line?.find((p) => p.marked)?.text;
  // a draft meaning of ours, in the review build, names the file to correct
  const fix = face.ours ? statusParts(face.ours, MEANINGS_FILE).fix : undefined;
  return (
    <div class="review">
      {kept}
      <div class="rbar">
        <span class="soft">
          {phase.seen} of {phase.total}
        </span>
        <button type="button" class="quiet" onClick={() => void stop()}>
          Stop for now
        </button>
      </div>
      <div class="rcard">
        {card.kind === "w" && (
          <p class="hw">
            <Head hw={face.headword} />
          </p>
        )}
        {face.line && (
          <p class="ctx">
            {face.line.map((p, i) => (
              <Fragment key={i}>
                {i > 0 && " "}
                {p.marked ? (
                  <mark>
                    <Cu text={p.text} />
                  </mark>
                ) : p.text === "…" ? (
                  "…"
                ) : (
                  <Cu text={p.text} />
                )}
              </Fragment>
            ))}
          </p>
        )}
        <p class="ask" tabIndex={-1} ref={askRef}>
          {face.ask}
        </p>
        {!labels ? (
          <button type="button" class="primary" aria-keyshortcuts="Space Enter" onClick={reveal}>
            Show answer
          </button>
        ) : (
          <div class="ans" tabIndex={-1} ref={ansRef}>
            <p class="meaning">{parts(face.meaning)}</p>
            {face.label && (
              <p class="src">
                {face.label}
                {face.ours && fix && (
                  <>
                    {" · Correct it in "}
                    <a href={fix.href}>{fix.path}</a>
                  </>
                )}
              </p>
            )}
            {face.grammar && <p class="grammar">{face.grammar}</p>}
            {card.kind === "f" && (
              <p class="dict">
                from <Head hw={face.headword} />
              </p>
            )}
            {face.source && <p class="src">{face.source}</p>}
            <div class="grade">
              <button type="button" aria-keyshortcuts="1" onClick={() => void answer(false)}>
                Missed it <small>{labels.missed}</small>
              </button>
              <button type="button" aria-keyshortcuts="2" onClick={() => void answer(true)}>
                Got it <small>{labels.got}</small>
              </button>
            </div>
            <ReportLinks
              report={{
                what: "review card",
                where: "Daily review",
                // a card whose meaning is ours also names our file of meanings, to correct it
                ids: [card.lemma, ...(card.ctx ? [card.ctx.t] : []), ...(face.ours ? [MEANINGS_FILE] : [])],
                shown: marked ?? face.headword.text,
                page: location.href,
              }}
            />
          </div>
        )}
      </div>
      <p class="keys soft">Keys: Space shows the answer, 1 is Missed it, 2 is Got it.</p>
    </div>
  );
}
