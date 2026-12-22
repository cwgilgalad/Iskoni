// The reading screen: a chapter of the Gospels or the Psalter, named in the address
// (read/?c=MATT.6&v=9&ms=marianus&today=1). It loads the catalog and the chapter's files at run
// time, lines the layers up into rows, and keeps one word of the passage in the Tab order: the arrow
// keys move between words, so the longest psalm isn't thousands of Tab presses. The learner's progress
// is loaded after the passage, by dynamic import: it draws each old word by how well they know it, and
// an old word they open joins their review.
import { Fragment } from "preact";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { loadChapter } from "../lib/course";
import { chapterFiles, getJson, loadCatalog, loadGreekLexicon, loadLexicon } from "../lib/data";
import { differencesOf, loadCommon, loadDifferences, loadDifferencesIndex, verseDifferences } from "../lib/differences";
import { loadWording } from "../lib/grammar";
import { handoutUrl, type Part } from "../lib/handout";
import type { Level } from "../lib/levels";
import { loadMeanings, MEANINGS_FILE, meaningsNote, shownMeaning } from "../lib/meanings";
import { chapterLabel, chapterUrl, pageUrl, readParams, readUrl, rowName, toParam, type ReadParams } from "../lib/refs";
import { buildRows, englishText, type Layers, type Row as RowData } from "../lib/rows";
import { oldShown } from "../lib/shown";
import { DEFAULTS, readSettings, settingsStore, writeSettings, type Settings } from "../lib/settings";
import { isShown } from "../lib/status";
import { loadHeadwords, loadLinks, todayFacts, todayFile } from "../lib/today";
import type { Catalog, CatalogChapter, CourseChapter, ElisChapter, Lexicon, Manuscript, OldChapter, PublicChapter } from "../lib/types";
import ChapterNav from "./ChapterNav";
import DataError from "./DataError";
import InterlinearKey from "./InterlinearKey";
import type { RowDifferences } from "./Differences";
import Guide, { placeGuides, type Numbered } from "./Guide";
import Note from "./Note";
import Row, { type WordTarget } from "./Row";
import Switches from "./Switches";
import TodayNote from "./TodayNote";
import { useLazy } from "./useLazy";
import { useReturn } from "./useReturn";
import WordNote from "./WordNote";

type Loaded = { catalog: Catalog; chapter: CatalogChapter; layers: Layers };
type State =
  | { status: "loading" }
  | { status: "missing" }
  | { status: "failed"; error: unknown }
  | { status: "ready"; data: Loaded };

// The passage's stops for the arrow keys: its words, its "Show translation" and "<k> differences" buttons and its links (a
// guide note's own and a list of differences' own links and buttons keep their place in the Tab order)
const ITEMS = "button.w, button.reveal, a[href]:not(.guide a):not(.differences a)";

const OFFLINE_LEXICON =
  "The dictionary isn't saved on this device yet, so Interlinear can't show the Greek a word usually translates. Connect to the internet and try again.";

const verseOf = (ref: string) => Number(ref.slice(ref.lastIndexOf(".") + 1));

export default function Reader() {
  const [params, setParams] = useState<ReadParams | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [note, setNote] = useState<{ target: WordTarget; row: RowData }>();
  const section = useRef<HTMLElement>(null);
  const passage = useRef<HTMLDivElement>(null);
  const current = useRef<HTMLElement | null>(null);
  const scrolled = useRef(false);
  const [levels, setLevels] = useState<ReadonlyMap<string, Level>>();
  const taps = useRef<Promise<void>>(Promise.resolve());

  // The address and the settings are read in the browser, once
  useEffect(() => {
    setSettings(readSettings(settingsStore()));
    setParams(readParams(location.search));
  }, []);

  // The chapter of the course the reading was opened from, for its guide notes; none when it can't be loaded
  const [course, setCourse] = useState<{ n: number; file: CourseChapter } | null>(null);
  useEffect(() => {
    const ch = params?.ch;
    setCourse(null);
    if (ch === undefined) return;
    let live = true;
    loadChapter(ch)
      .then((file) => live && file && setCourse({ n: ch, file }))
      .catch(() => {
        // the chapter's file can't be loaded: the passage reads without its guide notes
      });
    return () => {
      live = false;
    };
  }, [params?.ch]);

  // The learner's word cards, read once: each old word is drawn by how well its dictionary word is known
  useEffect(() => {
    let live = true;
    (async () => {
      const [{ openProgress }, { level }] = await Promise.all([import("../lib/progress"), import("../lib/schedule")]);
      const cards = await (await openProgress()).cards();
      if (live) setLevels(new Map(cards.filter((c) => c.kind === "w").map((c) => [c.lemma, level(c)])));
    })().catch(() => {
      // progress can't be read: every word is drawn as new
    });
    return () => {
      live = false;
    };
  }, []);

  const save = (patch: Partial<Settings>) => {
    // read again first, so what the learner chose meanwhile on the settings page is kept
    const next = { ...readSettings(settingsStore()), ...patch };
    writeSettings(next, settingsStore());
    setSettings(next);
  };
  // Come back to, it follows the settings chosen since
  useReturn(() => setSettings(readSettings(settingsStore())));

  useEffect(() => {
    if (!params) return;
    let live = true;
    setState({ status: "loading" });
    (async () => {
      try {
        const catalog = await loadCatalog();
        const chapter = catalog.chapters.find((c) => c.key === params.chapter);
        if (!chapter) {
          if (live) setState({ status: "missing" });
          return;
        }
        const files = chapterFiles(chapter);
        const [old, elis, pub] = await Promise.all([
          files.old ? getJson<OldChapter>(files.old) : undefined,
          files.elis ? getJson<ElisChapter>(files.elis) : undefined,
          files.public ? getJson<PublicChapter>(files.public) : undefined,
        ]);
        if (!live) return;
        setState({ status: "ready", data: { catalog, chapter, layers: { old, elis, pub } } });
        save({ last: toParam(chapter.key) }); // for "Continue reading"
      } catch (error) {
        if (live) setState({ status: "failed", error });
      }
    })();
    return () => {
      live = false;
    };
  }, [params === null, params?.chapter, attempt]);

  const data = state.status === "ready" ? state.data : undefined;

  useEffect(() => {
    if (data) document.title = `${chapterLabel(data.chapter)} · Iskoni`;
    else if (state.status === "missing") document.title = "No such chapter · Iskoni";
  }, [state]);

  // The dictionary is loaded when Interlinear needs the Greek a word usually translates, or a note
  // on an old word opens; the Greek lexicon and our grammar wording, when such a note opens
  const oldNote = note?.target.kind === "old";
  // The links between old and today's words are fetched when a note on one of today's words opens. Where its unit has
  // been checked the note is a full one, which needs the dictionary like an old word's; otherwise it is the short note.
  const todayNote = note?.target.kind === "today";
  const linksFile = data ? chapterFiles(data.chapter).links : undefined;
  const showToday = settings.today || !!params?.today;
  // The differences between old and today's words: with today's text shown, the index says whether this chapter has any,
  // and then its file, the common notes and the links (which say which manuscript the differences compare) are fetched.
  // Without any one of them, today's text shows without differences.
  const diffIndex = useLazy(loadDifferencesIndex, showToday && !!linksFile);
  const hasDifferences = !!data && !!diffIndex.value?.chapters.includes(data.chapter.key);
  const diffFile = useLazy(() => loadDifferences(data!.chapter.key), hasDifferences);
  const commonNotes = useLazy(loadCommon, hasDifferences);
  const links = useLazy(() => loadLinks(linksFile!), (todayNote || hasDifferences) && !!linksFile);
  const facts = todayNote && note ? todayFacts(note.target.word.id, links.value) : undefined;
  const fullToday = !!facts && isShown(facts.unit);
  const needsDictionary = oldNote || fullToday;
  const lexicon = useLazy<Lexicon>(loadLexicon, (settings.interlinear && !!data?.layers.old) || needsDictionary);
  const greekLexicon = useLazy(loadGreekLexicon, needsDictionary);
  // our meanings, where one is shown: under a word of Interlinear, and in a note on an old word or a checked word of
  // today's text. Without them the Greek meaning shows.
  const meanings = useLazy(loadMeanings, (settings.interlinear && !!data?.layers.old) || needsDictionary);
  const headwords = useLazy(loadHeadwords, fullToday);
  // the dictionary word of the note, whose meaning of ours a report names
  const notedL = note?.target.kind === "old" ? note.target.word.l : fullToday ? facts?.tag?.l : undefined;
  const ours = notedL ? shownMeaning(meanings.value, notedL) : undefined;
  const wording = useLazy(loadWording, needsDictionary);

  const rows = useMemo(
    () => (data ? buildRows(data.chapter, data.layers, { ms: params?.ms, english: settings.english }) : []),
    [data, params?.ms, settings.english],
  );

  // the meanings of ours that Interlinear prints on screen, said once
  const interlinearNote = useMemo(() => {
    if (!settings.interlinear || !meanings.value) return undefined;
    const printed = new Set(rows.flatMap((r) => r.old?.groups.flatMap((g) => g.w) ?? []).flatMap((w) => shownMeaning(meanings.value, w.l) ?? []));
    return meaningsNote([...printed]);
  }, [settings.interlinear, meanings.value, rows]);

  // the shown differences of each links unit, by the unit's first verse, and the unit each verse belongs to
  const differences = useMemo(() => {
    const byKey = new Map<string, RowDifferences>();
    const keyOf = new Map<string, string>();
    if (!diffFile.value || !commonNotes.value || !links.value) return { byKey, keyOf };
    for (const unit of links.value.units) {
      const key = unit.refs[0];
      const shown = verseDifferences(diffFile.value, commonNotes.value, key);
      if (!shown.length) continue;
      byKey.set(key, { key, shown, ms: unit.old, pairs: unit.pairs });
      for (const ref of unit.refs) keyOf.set(ref, key);
    }
    return { byKey, keyOf };
  }, [diffFile.value, commonNotes.value, links.value]);

  const guides = useMemo(
    () =>
      data && course
        ? placeGuides(rows, (course.file.guide ?? []).map((note, i) => ({ note, num: i + 1 })).filter((g) => isShown(g.note)), data.chapter.key)
        : new Map<number, Numbered[]>(),
    [data, rows, course],
  );

  const highlight = useMemo(() => {
    if (!data || params?.verse === undefined) return -1;
    const ref = `${data.chapter.key}.${params.verse}`;
    return rows.findIndex((r) => r.refs.includes(ref));
  }, [data, rows, params?.verse]);

  // v scrolls to its verse, once
  useEffect(() => {
    if (!data || scrolled.current) return;
    scrolled.current = true;
    if (highlight >= 0) document.getElementById(`r${highlight}`)?.scrollIntoView({ block: "center" });
  }, [data, highlight]);

  // One stop of the passage is in the Tab order: the one last used, or else the highlighted verse's first
  const makeCurrent = (el: HTMLElement) => {
    const was = current.current;
    if (was && was !== el) was.tabIndex = -1;
    el.tabIndex = 0;
    current.current = el;
  };
  useLayoutEffect(() => {
    const root = passage.current;
    if (!root) return;
    const was = current.current;
    if (was && root.contains(was)) {
      was.tabIndex = 0;
      return;
    }
    // re-rendered (Interlinear wraps each word anew): find the same word again
    const id = was?.dataset.id;
    const start =
      (id ? root.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`) : null) ??
      (highlight >= 0 ? document.getElementById(`r${highlight}`)?.querySelector<HTMLElement>(ITEMS) : null) ??
      root.querySelector<HTMLElement>(ITEMS);
    if (start) makeCurrent(start);
  });

  const onFocusIn = (e: FocusEvent) => {
    const stop = (e.target as HTMLElement).closest<HTMLElement>(ITEMS);
    if (stop && passage.current?.contains(stop)) makeCurrent(stop);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const root = passage.current;
    const from = e.target as HTMLElement;
    if (!root || e.altKey || e.ctrlKey || e.metaKey || !from.matches(ITEMS)) return;
    const stops = Array.from(root.querySelectorAll<HTMLElement>(ITEMS));
    const i = stops.indexOf(from);
    let to: HTMLElement | null | undefined;
    if (e.key === "ArrowRight") to = stops[i + 1];
    else if (e.key === "ArrowLeft") to = stops[i - 1];
    else if (e.key === "Home") to = stops[0];
    else if (e.key === "End") to = stops[stops.length - 1];
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      // to the first stop of the next or previous verse
      const rowEls = Array.from(root.querySelectorAll<HTMLElement>(".row"));
      const step = e.key === "ArrowDown" ? 1 : -1;
      for (let k = rowEls.indexOf(from.closest<HTMLElement>(".row")!) + step; !to && k >= 0 && k < rowEls.length; k += step) {
        to = rowEls[k].querySelector<HTMLElement>(ITEMS);
      }
    } else return;
    e.preventDefault();
    if (to) {
      makeCurrent(to);
      to.focus();
    }
  };

  // An old word opened joins the review as its dictionary word, once, while the setting is on. The card
  // on the device decides "once", and the saves run one after another, so a tap never resets a card.
  const addTapped = (target: WordTarget, chapterKey: string) => {
    if (target.kind !== "old" || !settings.tapped) return;
    const { word, ms } = target;
    taps.current = taps.current
      .then(async () => {
        const [{ openProgress }, { cardForTap }, lex] = await Promise.all([
          import("../lib/progress"),
          import("../lib/cards"),
          loadLexicon(),
        ]);
        const progress = await openProgress();
        const had = await progress.card(`w:${word.l}`);
        const card = cardForTap(word, chapterKey, ms, lex, (id) => id === had?.id, Date.now());
        if (card) await progress.putCards([card]);
      })
      .catch(() => {
        // the dictionary isn't saved on this device yet, or storage is refused: the word isn't added
      });
  };
  const onOpen = (target: WordTarget, row: RowData) => {
    setNote({ target, row });
    if (data) addTapped(target, data.chapter.key);
  };
  const open = useRef(note);
  open.current = note;
  // Escape and the close button send focus back to the word, as does a tap outside on nothing that takes focus
  const closeNote = useCallback((returnFocus: boolean) => {
    const id = open.current?.target.word.id;
    setNote(undefined);
    if (returnFocus && id) passage.current?.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
  }, []);

  // Opening the note on the old word a today's word matches replaces the note on today's word. A word that isn't in
  // the passage (the other manuscript is read) can't be opened.
  const oldOpener = (id: string): (() => void) | undefined => {
    for (const row of rows) {
      for (const g of row.old?.groups ?? []) {
        const word = g.w.find((w) => w.id === id);
        if (word && row.old) return () => onOpen({ kind: "old", word, ms: row.old!.ms }, row);
      }
    }
    return undefined;
  };

  const replaceAddress = (p: ReadParams) => {
    if (p.chapter) history.replaceState(history.state, "", readUrl({ chapter: p.chapter, verse: p.verse, ms: p.ms, ch: p.ch, today: p.today }));
  };
  const change = (patch: Partial<Settings>) => {
    save(patch);
    // switching Today's text off overrides an address that asked for it
    if (patch.today === false && params?.today) {
      const next = { ...params, today: false };
      setParams(next);
      replaceAddress(next);
    }
  };
  const chooseMs = (ms: Manuscript | undefined) => {
    if (!params) return;
    const next = { ...params, ms };
    setParams(next);
    replaceAddress(next);
  };

  if (state.status === "loading") return <p class="soft" aria-live="polite">Loading…</p>;
  if (state.status === "missing") {
    return (
      <section class="reader">
        <h1>No such chapter</h1>
        <p>
          This address doesn't name a chapter of the Gospels or the Psalter. <a href={pageUrl("")}>Choose one on the home page</a>.
        </p>
      </section>
    );
  }
  if (state.status === "failed") {
    return (
      <section class="reader">
        <h1>{params?.chapter ? chapterLabel({ key: params.chapter }) : "Reading"}</h1>
        <DataError error={state.error} onRetry={() => setAttempt((a) => a + 1)} />
      </section>
    );
  }

  const { catalog, chapter, layers } = state.data;
  const texts = catalog.texts;
  const titleOf = (id: string) => texts[id]?.title ?? id;
  const ms = params?.ms && chapter.old.includes(params.ms) ? params.ms : undefined;
  let lastMs: Manuscript | undefined;
  // a reading opened from the course leads back to its chapter, before the passage and after it: it opens at its first verse
  const back = params?.ch !== undefined && (
    <p class="back">
      <a href={chapterUrl(params.ch, "reading")}>Back to chapter {params.ch} of the course</a>
    </p>
  );

  return (
    <section class="reader" ref={section}>
      {back}
      <h1>{chapterLabel(chapter)}</h1>
      <Switches
        spelling={settings.spelling}
        today={showToday}
        interlinear={settings.interlinear}
        onChange={change}
        manuscripts={chapter.old.map((id) => ({ id, title: titleOf(id) }))}
        ms={ms}
        onMs={chooseMs}
      />
      <p class="make-handout">
        <a
          href={handoutUrl({
            chapter: chapter.key,
            from: params?.verse,
            to: params?.verse,
            parts: ["old", ...(showToday ? ["today" as Part] : []), ...(settings.interlinear ? ["il" as Part] : [])],
            ms,
          })}
        >
          Make a handout
        </a>
      </p>
      {settings.interlinear && layers.old && (
        <p class="legend">
          <InterlinearKey />
        </p>
      )}
      {interlinearNote && <p class="legend meanings-note">{interlinearNote}</p>}
      {settings.interlinear && !oldNote && lexicon.error !== undefined && (
        <DataError error={lexicon.error} onRetry={lexicon.retry} offlineText={OFFLINE_LEXICON} />
      )}
      <div class="passage" ref={passage} onKeyDown={onKeyDown} onFocusIn={onFocusIn}>
        {rows.map((row, index) => {
          let source: string | undefined;
          if (row.old && row.old.ms !== lastMs) {
            lastMs = row.old.ms;
            source = `${titleOf(lastMs)}, ${texts[lastMs]?.date ?? ""}`;
          }
          const lacking =
            row.lacks && row.old
              ? {
                  title: titleOf(row.lacks),
                  other: titleOf(row.old.ms),
                  href: readUrl({ chapter: chapter.key, verse: verseOf(row.refs[0]), ms: row.old.ms }),
                }
              : undefined;
          const rowDifferences = differences.byKey.get(row.refs.map((r) => differences.keyOf.get(r)).find((k) => k) ?? "");
          return (
            <Fragment key={row.refs.length ? row.refs.join(" ") : `own ${index} ${row.label}`}>
              <Row
                chapter={chapter.key}
                row={row}
                index={index}
                source={source}
                lacking={lacking}
                spelling={settings.spelling}
                showToday={showToday}
                interlinear={settings.interlinear}
                old={layers.old}
                lex={lexicon.value}
                meanings={meanings.value}
                englishTitle={titleOf(englishText(chapter.key, settings.english))}
                greekTitle={titleOf(chapter.key.startsWith("PS ") ? "grc-psalms" : "grc-gospels")}
                highlight={index === highlight}
                selected={note?.target.word.id}
                levels={levels}
                differences={rowDifferences}
                titleOf={titleOf}
                page={rowDifferences ? new URL(readUrl({ chapter: chapter.key, verse: row.refs.length ? verseOf(row.refs[0]) : undefined, ms }), location.href).href : undefined}
                onOpen={onOpen}
              />
              {guides.get(index)?.map((g) => (
                <Guide key={g.num} n={course!.n} note={g} old={layers.old} spelling={settings.spelling} page={location.href} />
              ))}
            </Fragment>
          );
        })}
      </div>
      {note && (
        <Note
          key={note.target.word.id}
          wordId={note.target.word.id}
          kind={note.target.kind}
          within={section}
          form={note.target.kind === "old" ? oldShown(note.target.word, settings.spelling) : note.target.word.f}
          report={{
            what: note.target.kind === "old" ? "word note" : "today's word note",
            where: rowName(chapter.key, note.row.label),
            // a note on a word of today's text that shows its unit's hand work also names the file and the unit; a note
            // whose meaning is ours also names our file of meanings and the dictionary word, to correct them
            ids: [
              note.target.word.id,
              ...(fullToday && facts?.unit.hand ? [todayFile(chapter.key), facts.unit.key] : []),
              ...(ours && notedL ? [notedL, MEANINGS_FILE] : []),
            ],
            shown: note.target.kind === "old" ? oldShown(note.target.word, settings.spelling) : note.target.word.f,
            page: new URL(readUrl({ chapter: chapter.key, verse: note.row.refs.length ? verseOf(note.row.refs[0]) : undefined, ms }), location.href).href,
          }}
          onClose={closeNote}
        >
          {note.target.kind === "old" && layers.old ? (
            <WordNote
              word={note.target.word}
              ms={note.target.ms}
              row={note.row}
              chapter={chapter.key}
              old={layers.old}
              texts={texts}
              spelling={settings.spelling}
              lex={lexicon}
              glex={greekLexicon}
              wording={wording}
              meanings={meanings}
            />
          ) : note.target.kind === "today" ? (
            <TodayNote
              word={note.target.word}
              texts={texts}
              chapter={chapter.key}
              links={linksFile ? links : undefined}
              facts={facts}
              differences={facts ? differencesOf(note.target.word.id, differences.byKey.get(facts.unit.key)?.shown ?? []) : []}
              lex={lexicon}
              glex={greekLexicon}
              wording={wording}
              meanings={meanings}
              headwords={headwords}
              old={layers.old}
              spelling={settings.spelling}
              oldOpener={oldOpener}
            />
          ) : null}
        </Note>
      )}
      {back}
      <ChapterNav chapters={catalog.chapters} chapter={chapter.key} />
    </section>
  );
}
