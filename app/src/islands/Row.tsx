// One row of the reading screen: what every layer has for the same verses. The verse label comes
// first, then the old words (or, where no manuscript has the verse, a note and today's text), then
// "Show translation", then today's line when Today's text is on.
import { Fragment } from "preact";
import { useState } from "preact/hooks";
import type { Level } from "../lib/levels";
import { shownMeaning } from "../lib/meanings";
import { differencesOf } from "../lib/differences";
import { interlinearGreek } from "../lib/notes";
import { rowName } from "../lib/refs";
import { srcLabel, type Row as RowData } from "../lib/rows";
import type { Settings } from "../lib/settings";
import { oldShown } from "../lib/shown";
import { oldWordsById } from "../lib/today";
import type { ElisWord, Lexicon, Manuscript, Meanings, OldChapter, OldWord } from "../lib/types";
import Differences, { type RowDifferences } from "./Differences";
import Word from "./Word";

/** The word a reader opened: an old word with its manuscript, or a word of today's text. */
export type WordTarget = { kind: "old"; word: OldWord; ms: Manuscript } | { kind: "today"; word: ElisWord };

export const GAP_NOTE = "No old text survives for this verse in the data. Today's text is shown instead.";
export const TODAY_LABEL = "Today's service books (1751)";

type Props = {
  chapter: string;
  row: RowData;
  index: number;
  /** The manuscript's title and date, on the row where the manuscript read changes. */
  source?: string;
  /** On a row the chosen manuscript lacks: its title, the other's, and the address that reads the other. */
  lacking?: { title: string; other: string; href: string };
  spelling: Settings["spelling"];
  showToday: boolean;
  interlinear: boolean;
  old?: OldChapter;
  lex?: Lexicon;
  /** Our meanings, once fetched: under a word of Interlinear, a meaning of ours replaces the Greek. */
  meanings?: Meanings;
  englishTitle: string;
  greekTitle: string;
  highlight: boolean;
  selected?: string;
  /** How well the learner knows each dictionary word they have a word card for, by lemma id. */
  levels?: ReadonlyMap<string, Level>;
  /** The numbered differences between this row's old verses and today's, once their files have been fetched. */
  differences?: RowDifferences;
  /** A manuscript's title, for a note that says which manuscript the differences compare. */
  titleOf?: (ms: string) => string;
  /** The row's address, which a report of a difference names. */
  page?: string;
  onOpen: (target: WordTarget, row: RowData) => void;
};

/** The text after a word, as what clings to it (punctuation) and the space that follows. */
export function trailing(after = ""): [string, string] {
  const m = /^(.*?)(\s*)$/su.exec(after)!;
  return [m[1], m[2]];
}

export default function Row(p: Props) {
  const { row } = p;
  const [open, setOpen] = useState(false);
  const [listed, setListed] = useState(false);
  // a verse with no old text is read in today's text; a line only today's text has waits for the switch
  const todayShown = row.today.length > 0 && (p.showToday || (row.refs.length > 0 && !row.old));
  const translated = row.english.length > 0 || row.greek.length > 0;
  if (!row.old && !row.gap && !row.lacks && !translated && !todayShown) return null;

  const trId = `tr${p.index}`;
  const own = srcLabel(row.today.flatMap((u) => u.src));
  const diffs = todayShown && p.differences?.shown.length ? p.differences : undefined;

  const oldWord = (w: OldWord, ms: Manuscript) => {
    const button = (
      <Word id={w.id} text={oldShown(w, p.spelling)} selected={p.selected === w.id} level={p.levels?.get(w.l)}
        onOpen={() => p.onOpen({ kind: "old", word: w, ms }, row)} />
    );
    if (!p.interlinear) return <>{w.b}{button}{w.a}</>;
    const ours = shownMeaning(p.meanings, w.l);
    const greek = ours || !p.old ? undefined : interlinearGreek(w, p.old, p.lex);
    const [cling, space] = trailing(w.a);
    return (
      <>
        <span class="il">
          <span>{w.b}{button}{cling}</span>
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

  const oldLine = row.old && (
    <p class="old" lang="cu">
      {row.old.groups.map((g, gi) => (
        <Fragment key={gi}>
          {gi > 0 && " "}
          {g.w.map((w) => <Fragment key={w.id}>{oldWord(w, row.old!.ms)}</Fragment>)}
        </Fragment>
      ))}
    </p>
  );

  const todayLine = todayShown && (
    <div class="today">
      <p class="label">{TODAY_LABEL}{own && own !== row.label ? ` [${own}]` : ""}</p>
      <p class="text" lang="cu">
        {row.today.map((u, ui) => (
          <Fragment key={ui}>
            {ui > 0 && " "}
            {u.w.map((w) => (
              <Fragment key={w.id}>
                {w.b}
                <Word id={w.id} text={w.f} selected={p.selected === w.id}
                  differences={diffs && listed ? differencesOf(w.id, diffs.shown).map((d) => d.n) : undefined}
                  onOpen={() => p.onOpen({ kind: "today", word: w }, row)} />
                {diffs && listed && differencesOf(w.id, diffs.shown).length > 0 && (
                  <sup class="dn" aria-hidden="true">{differencesOf(w.id, diffs.shown).map((d) => d.n).join(",")}</sup>
                )}
                {w.a}
              </Fragment>
            ))}
          </Fragment>
        ))}
      </p>
      {diffs && (
        <Differences
          chapter={p.chapter}
          label={row.label}
          id={`d${p.index}`}
          differences={diffs}
          viewing={row.old?.ms}
          title={p.titleOf ?? ((ms) => ms)}
          olds={oldWordsById(p.old)}
          todays={new Map(row.today.flatMap((u) => u.w).map((w) => [w.id, w]))}
          spelling={p.spelling}
          page={p.page ?? ""}
          open={listed}
          onToggle={() => setListed(!listed)}
        />
      )}
    </div>
  );

  return (
    <div class={p.highlight ? "row hl" : "row"} role="group" aria-label={rowName(p.chapter, row.label)} id={`r${p.index}`}>
      <span class={row.refs.length ? "vn" : "vn own"} aria-hidden="true">{row.label}</span>
      <div class="vt">
        {p.lacking && (
          <p class="lacks">
            {p.lacking.title} lacks this verse. <a href={p.lacking.href} tabIndex={-1}>Read it in {p.lacking.other}</a>
          </p>
        )}
        {p.source && <p class="source">{p.source}</p>}
        {oldLine}
        {row.gap && <p class="gap-note">{GAP_NOTE}</p>}
        {!row.old && todayLine}
        {translated && (
          <button type="button" class="reveal" tabIndex={-1} aria-expanded={open} aria-controls={open ? trId : undefined}
            onClick={() => setOpen(!open)}>
            {open ? "Hide translation" : "Show translation"}
          </button>
        )}
        {open && (
          <div class="tr" id={trId}>
            {row.english.length > 0 && (
              <p><span class="label">{p.englishTitle}</span>{row.english.map((v) => v.t).join(" ")}</p>
            )}
            {row.greek.length > 0 && (
              <p><span class="label">{p.greekTitle}</span><span lang="grc">{row.greek.map((v) => v.t).join(" ")}</span></p>
            )}
          </div>
        )}
        {row.old && todayLine}
      </div>
    </div>
  );
}
