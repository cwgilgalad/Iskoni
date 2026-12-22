// A handout: a passage to print or save as a PDF, named in the address
// (handout/?c=MATT.6&from=9&to=13&parts=old,today,il,tr,notes). The page offers its verses and parts;
// the spelling and the translation follow the settings. The credits of every text it uses always
// print, with the page's address, so anyone can make the same handout again.
import { Fragment } from "preact";
import { useEffect, useMemo, useState } from "preact/hooks";
import { chapterFiles, getJson, loadCatalog, loadGreekLexicon, loadLexicon } from "../lib/data";
import { describe, loadWording, type Wording } from "../lib/grammar";
import {
  chapterVerses,
  cutRange,
  handoutCredits,
  handoutParams,
  handoutUrl,
  listMeaning,
  passageLabel,
  PARTS,
  rowsInRange,
  showsToday,
  wordList,
  type HandoutParams,
  type Part,
} from "../lib/handout";
import { loadMeanings, shownMeaning } from "../lib/meanings";
import { greekFact, headword, interlinearGreek, UNSETTLED } from "../lib/notes";
import { chapterLabel, pageUrl, readUrl, rowName } from "../lib/refs";
import { buildRows, englishText, type Layers, type Row as RowData } from "../lib/rows";
import { DEFAULTS, readSettings, settingsStore, type Settings } from "../lib/settings";
import { oldShown } from "../lib/shown";
import type { Catalog, CatalogChapter, ElisChapter, GreekLexicon, Lexicon, Meanings, OldChapter, OldWord, PublicChapter } from "../lib/types";
import Cu from "./Cu";
import DataError from "./DataError";
import InterlinearKey from "./InterlinearKey";
import TableWrap from "./TableWrap";
import { GAP_NOTE, trailing } from "./Row";
import { useLazy, type Lazy } from "./useLazy";

type Loaded = { catalog: Catalog; chapter: CatalogChapter; layers: Layers };
type State = { status: "loading" } | { status: "missing" } | { status: "failed"; error: unknown } | { status: "ready"; data: Loaded };

const PART_NAMES: Readonly<Record<Part, string>> = {
  old: "Old text",
  today: "Today's text",
  il: "Interlinear",
  tr: "Translation",
  notes: "Word list",
};

const OFFLINE_WORDS =
  "The dictionary isn't saved on this device yet, so the word list can't be made. Connect to the internet and try again.";

/** A verse number typed in a box: nothing for an empty box, which means the chapter's end. */
const typedVerse = (value: string): number | undefined => (/^\d{1,4}$/.test(value.trim()) ? Number(value) : undefined);

export default function Handout() {
  const [params, setParams] = useState<HandoutParams | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  // The address and the settings are read in the browser, once
  useEffect(() => {
    setSettings(readSettings(settingsStore()));
    setParams(handoutParams(location.search));
  }, []);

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
        if (live) setState({ status: "ready", data: { catalog, chapter, layers: { old, elis, pub } } });
      } catch (error) {
        if (live) setState({ status: "failed", error });
      }
    })();
    return () => {
      live = false;
    };
  }, [params === null, params?.chapter, attempt]);

  const data = state.status === "ready" ? state.data : undefined;
  const rows = useMemo(
    () => (data ? buildRows(data.chapter, data.layers, { ms: params?.ms, english: settings.english }) : []),
    [data, params?.ms, settings.english],
  );
  const bounds = useMemo(() => chapterVerses(rows), [rows]);
  const range = bounds ? cutRange(bounds, params?.from, params?.to) : null;
  const chosen = useMemo(() => (range ? rowsInRange(rows, range.from, range.to) : []), [rows, range?.from, range?.to]);
  const parts = params?.parts ?? [];
  const has = (p: Part) => parts.includes(p);
  const hasOld = chosen.some((r) => r.old);

  // the dictionary for Interlinear's usual Greek and the word list; the Greek lexicon and our
  // grammar wording for the word list
  const lexicon = useLazy(loadLexicon, hasOld && (has("il") || has("notes")));
  const greekLexicon = useLazy(loadGreekLexicon, hasOld && has("notes"));
  const wording = useLazy(loadWording, hasOld && has("notes"));
  // our meanings, which Interlinear and the word list print in place of the Greek; without them the Greek shows
  const meanings = useLazy(loadMeanings, hasOld && (has("il") || has("notes")));

  const label = data && bounds && range ? passageLabel(data.chapter, range, bounds) : "No such verses";
  useEffect(() => {
    if (state.status === "missing") document.title = "No such chapter · Iskoni";
    else if (data) document.title = range ? `${label} · Handout · Iskoni` : "No such verses · Iskoni";
  }, [state, label, range === null]);

  if (state.status === "loading") return <p class="soft" aria-live="polite">Loading…</p>;
  if (state.status === "missing") {
    return (
      <section class="handout-page">
        <h1>No such chapter</h1>
        <p>
          This address doesn't name a chapter of the Gospels or the Psalter. <a href={pageUrl("")}>Choose one on the home page</a>.
        </p>
      </section>
    );
  }
  if (state.status === "failed") {
    return (
      <section class="handout-page">
        <h1>Handout</h1>
        <DataError error={state.error} onRetry={() => setAttempt((a) => a + 1)} />
      </section>
    );
  }

  const { catalog, chapter, layers } = state.data;
  const p = params!;
  const change = (patch: Partial<HandoutParams>) => {
    const next = { ...p, ...patch };
    setParams(next);
    history.replaceState(history.state, "", handoutUrl({ ...next, chapter: chapter.key }));
  };
  const english = englishText(chapter.key, settings.english);
  // the word list's Greek meanings are credited to Dodson only if it prints one, once it is known which it prints
  const dodson =
    !(has("notes") && hasOld && layers.old && lexicon.value && greekLexicon.value && wording.value) ||
    wordList(chosen, settings.spelling).some(
      ({ word }) => !shownMeaning(meanings.value, word.l) && !!greekFact(word, layers.old!, lexicon.value!, greekLexicon.value!, wording.value!)?.brief,
    );
  const credits = handoutCredits({ rows: chosen, parts, texts: catalog.texts, spelling: settings.spelling, english, meanings: meanings.value, dodson });
  const address = new URL(handoutUrl({ ...p, chapter: chapter.key }), location.href).href;
  // what each verse holds, said once at the top when there is more than one kind of line
  const lines = [
    has("old") && hasOld && "the old text",
    chosen.some((r) => showsToday(r, parts)) && "today's text",
    has("tr") && chosen.some((r) => r.english.length > 0) && "an English translation",
  ].filter((x): x is string => !!x);

  return (
    <article class="handout" aria-labelledby="handout-title">
      <h1 id="handout-title">{label}</h1>
      <form class="handout-controls" aria-label="What the handout holds" onSubmit={(e) => e.preventDefault()}>
        <p class="soft">
          A handout to print or save as a PDF. <a href={readUrl({ chapter: chapter.key, verse: range?.from })}>Back to {chapterLabel(chapter)}</a>
        </p>
        <fieldset>
          <legend>Verses</legend>
          <label>
            From verse{" "}
            <input
              type="number"
              inputMode="numeric"
              min={bounds?.first}
              max={bounds?.last}
              value={range?.from ?? p.from ?? ""}
              onChange={(e) => change({ from: typedVerse(e.currentTarget.value) })}
            />
          </label>
          <label>
            To verse{" "}
            <input
              type="number"
              inputMode="numeric"
              min={bounds?.first}
              max={bounds?.last}
              value={range?.to ?? p.to ?? ""}
              onChange={(e) => change({ to: typedVerse(e.currentTarget.value) })}
            />
          </label>
        </fieldset>
        <fieldset>
          <legend>On the handout</legend>
          {PARTS.map((part) => (
            <label key={part}>
              <input
                type="checkbox"
                checked={has(part)}
                onChange={(e) => change({ parts: e.currentTarget.checked ? [...parts, part] : parts.filter((x) => x !== part) })}
              />{" "}
              {PART_NAMES[part]}
            </label>
          ))}
        </fieldset>
        <button type="button" class="print" onClick={() => window.print()}>
          Print or save as PDF
        </button>
      </form>
      {range && bounds ? (
        <>
          {lines.length > 1 && <p class="key">In each verse: {lines.length === 2 ? lines.join(" and ") : `${lines.slice(0, -1).join(", ")} and ${lines[lines.length - 1]}`}.</p>}
          {has("il") && hasOld && (
            <p class="key">
              <InterlinearKey />
            </p>
          )}
          {has("il") && hasOld && lexicon.error !== undefined && <DataError error={lexicon.error} onRetry={lexicon.retry} offlineText={OFFLINE_WORDS} />}
          <div class="hverses">
            {chosen.map((row, i) => (
              <Verse key={row.refs.length ? row.refs.join(" ") : `own ${i} ${row.label}`} chapter={chapter.key} row={row} parts={parts}
                spelling={settings.spelling} old={layers.old} lex={lexicon.value} meanings={meanings.value} />
            ))}
          </div>
          {has("notes") && hasOld && layers.old && (
            <WordList rows={chosen} spelling={settings.spelling} old={layers.old} lex={lexicon} glex={greekLexicon} wd={wording} meanings={meanings.value} />
          )}
        </>
      ) : (
        <p class="no-verses">
          {bounds
            ? `${chapterLabel(chapter)} has ${bounds.first === 0 ? "a title and verses 1" : `verses ${bounds.first}`} to ${bounds.last}.`
            : `${chapterLabel(chapter)} has no verses in the data.`}
        </p>
      )}
      <footer class="credits">
        <h2>Sources</h2>
        {credits.length > 0 && (
          <ul>
            {credits.map((c, i) => (
              <li key={i}>
                <span class="what">{c.what}:</span> {c.text}
              </li>
            ))}
          </ul>
        )}
        <p>
          Made with Iskoni · <span class="address">{address}</span>
        </p>
      </footer>
    </article>
  );
}

type VerseProps = {
  chapter: string;
  row: RowData;
  parts: readonly Part[];
  spelling: Settings["spelling"];
  old?: OldChapter;
  lex?: Lexicon;
  meanings?: Meanings;
};

function Verse({ chapter, row, parts, spelling, old, lex, meanings }: VerseProps) {
  const showOld = parts.includes("old") && row.old !== null;
  const gap = parts.includes("old") && row.gap;
  const today = showsToday(row, parts);
  const tr = parts.includes("tr") && row.english.length > 0;
  if (!showOld && !gap && !today && !tr) return null;

  const oldWord = (w: OldWord) => {
    const shown = <Cu text={oldShown(w, spelling)} />;
    if (!parts.includes("il")) return <>{w.b}{shown}{w.a}</>;
    const ours = shownMeaning(meanings, w.l);
    const greek = ours || !old ? undefined : interlinearGreek(w, old, lex);
    const [cling, space] = trailing(w.a);
    return (
      <>
        <span class="il">
          <span>{w.b}{shown}{cling}</span>
          {ours && <small class="gk">{ours.short}</small>}
          {greek && (
            <small class="gk">
              {greek.how === "usually" && <span class="approx">≈ </span>}
              <span lang="grc">{greek.text}</span>
            </small>
          )}
        </span>
        {space}
      </>
    );
  };

  return (
    <div class="hv" role="group" aria-label={rowName(chapter, row.label)}>
      <span class={row.refs.length ? "vn" : "vn own"} aria-hidden="true">{row.label}</span>
      <div class="vt">
        {showOld && (
          <p class="old">
            {row.old!.groups.map((g, gi) => (
              <Fragment key={gi}>
                {gi > 0 && " "}
                {g.w.map((w) => <Fragment key={w.id}>{oldWord(w)}</Fragment>)}
              </Fragment>
            ))}
          </p>
        )}
        {gap && <p class="gap-note">{GAP_NOTE}</p>}
        {today && (
          <p class="today">
            {row.today.map((u, ui) => (
              <Fragment key={ui}>
                {ui > 0 && " "}
                {u.w.map((w) => (
                  <Fragment key={w.id}>{w.b}<Cu text={w.f} />{w.a}</Fragment>
                ))}
              </Fragment>
            ))}
          </p>
        )}
        {tr && <p class="tr">{row.english.map((v) => v.t).join(" ")}</p>}
      </div>
    </div>
  );
}

type WordListProps = {
  rows: readonly RowData[];
  spelling: Settings["spelling"];
  old: OldChapter;
  lex: Lazy<Lexicon>;
  glex: Lazy<GreekLexicon>;
  wd: Lazy<Wording>;
  meanings?: Meanings;
};

function WordList({ rows, spelling, old, lex, glex, wd, meanings }: WordListProps) {
  const failed = lex.error ?? glex.error ?? wd.error;
  const retry = () => [lex, glex, wd].forEach((l) => l.error !== undefined && l.retry());
  const ready = lex.value && glex.value && wd.value;
  const listed = wordList(rows, spelling);
  return (
    <section class="wordlist" aria-labelledby="wordlist-title">
      <h2 id="wordlist-title">Words</h2>
      {failed !== undefined ? (
        <DataError error={failed} onRetry={retry} offlineText={OFFLINE_WORDS} />
      ) : !ready ? (
        <p class="soft">Loading the word list…</p>
      ) : (
        <>
          <TableWrap labelledBy="wordlist-title">
            <table>
              <thead>
                <tr>
                  <th scope="col">Word</th>
                  <th scope="col">Dictionary form</th>
                  <th scope="col">Grammar</th>
                  <th scope="col">Greek and meaning</th>
                </tr>
              </thead>
              <tbody>
                {listed.map(({ word, shown }) => {
                  const hw = headword(lex.value!.entries[word.l]);
                  const ours = shownMeaning(meanings, word.l);
                  const meaning = ours ? [{ text: ours.short }] : listMeaning(greekFact(word, old, lex.value!, glex.value!, wd.value!));
                  return (
                    <tr key={word.id}>
                      <td>
                        <Cu text={shown} />
                      </td>
                      <td>
                        {hw.settled ? (
                          <>
                            <Cu text={hw.text} />
                            {hw.homograph && <sup>{hw.homograph}</sup>}
                          </>
                        ) : (
                          UNSETTLED
                        )}
                      </td>
                      <td>{describe(word.p, word.m, wd.value!)}</td>
                      <td>{meaning.map((m, i) => (m.lang ? <span key={i} lang={m.lang}>{m.text}</span> : m.text))}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TableWrap>
          {listed.some(({ word }) => !shownMeaning(meanings, word.l)) && (
            <p class="soft">
              Greek meanings: Dodson's Greek–English lexicon, not yet checked. ≈ marks the Greek the dictionary word usually translates, where the
              word isn't linked to the Greek text.
            </p>
          )}
        </>
      )}
    </section>
  );
}
