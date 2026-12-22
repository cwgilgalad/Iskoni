// The note on a word of an old manuscript: the short answer first (the form, what it means, its
// dictionary word, its grammar), then "More": the Greek in full, the manuscript, the verse, the other
// manuscript's word, the treebank's tag, and every source with its status.
import { useState } from "preact/hooks";
import { describe, type Wording } from "../lib/grammar";
import { glossFor, MEANINGS_FILE, shownMeaning } from "../lib/meanings";
import { editionOf, greekFact, headword, otherManuscript, ownNumbers, readingSource, UNSETTLED, type Part } from "../lib/notes";
import { pageUrl, rowName } from "../lib/refs";
import type { Row } from "../lib/rows";
import { oldShown } from "../lib/shown";
import type { Catalog, GreekLexicon, Lexicon, Manuscript, Meanings, OldChapter, OldWord } from "../lib/types";
import Cu from "./Cu";
import DataError from "./DataError";
import Inline from "./Inline";
import StatusLine from "./StatusLine";
import type { Lazy } from "./useLazy";

export const OFFLINE_NOTE =
  "The dictionary isn't saved on this device yet, so this note can't be shown. Connect to the internet and try again.";

type Props = {
  word: OldWord;
  ms: Manuscript;
  row: Row;
  chapter: string;
  old: OldChapter;
  texts: Catalog["texts"];
  spelling: "reading" | "manuscript";
  lex: Lazy<Lexicon>;
  glex: Lazy<GreekLexicon>;
  wording: Lazy<Wording>;
  /** Our meanings: a note waits until they have been fetched or have failed, and without them shows the Greek meaning. */
  meanings: Lazy<Meanings>;
};

export const parts = (ps: Part[]) => ps.map((p) => (p.lang ? <span lang={p.lang}>{p.text}</span> : p.text));
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default function WordNote(p: Props) {
  const [more, setMore] = useState(false);
  const failed = [p.lex, p.glex, p.wording].find((l) => l.error !== undefined);
  if (failed) {
    const retry = () => [p.lex, p.glex, p.wording].forEach((l) => l.error !== undefined && l.retry());
    return <DataError error={failed.error} onRetry={retry} offlineText={OFFLINE_NOTE} />;
  }
  const lex = p.lex.value;
  const glex = p.glex.value;
  const wd = p.wording.value;
  // our meanings are optional: a file that can't be fetched leaves the Greek meaning, with no error
  if (!lex || !glex || !wd || (!p.meanings.value && p.meanings.error === undefined)) return <p class="soft" role="status">Loading…</p>;

  const { word, ms, texts } = p;
  const titleOf = (id: string) => texts[id]?.title ?? id;
  const fact = greekFact(word, p.old, lex, glex, wd);
  const ours = shownMeaning(p.meanings.value, word.l);
  const gloss = glossFor(ours, fact);
  const hw = headword(lex.entries[word.l]);
  const wordPage = pageUrl(`word/?l=${encodeURIComponent(word.l)}`);
  const text = texts[ms];
  const edition = editionOf(text?.credits);
  const group = p.row.old?.groups.find((g) => g.w.some((x) => x.id === word.id));
  const own = group && ownNumbers(group);
  const other = otherManuscript(word, p.old, ms);
  const reading = readingSource(word, p.spelling, titleOf);
  const detailId = `${word.id.replace(/[^\w-]/g, "-")}-more`;

  return (
    <>
      <p class="gloss">{parts(gloss.parts)}</p>
      {ours ? <StatusLine item={ours} path={MEANINGS_FILE} /> : gloss.label && <p class="src">{gloss.label}</p>}
      <p class="dict">
        {hw.settled ? (
          <>
            from{" "}
            <a href={wordPage}>
              <Cu text={hw.text} />
              {hw.homograph && <sup>{hw.homograph}</sup>}
            </a>
          </>
        ) : (
          <a href={wordPage}>{capital(UNSETTLED)}</a>
        )}
      </p>
      <p class="grammar">{describe(word.p, word.m, wd)}</p>
      <button type="button" class="more" aria-expanded={more} aria-controls={more ? detailId : undefined} onClick={() => setMore(!more)}>
        More
      </button>
      {more && (
        <div class="detail" id={detailId}>
          {ours?.more && (
            <p class="line">
              <span class="lab">Meaning</span> <Inline text={ours.more} />
            </p>
          )}
          {fact && (
            <p class="line">
              <span class="lab">Greek</span>{" "}
              {fact.how === "linked" && fact.form ? (
                <>
                  <span lang="grc">{fact.form}</span>
                  {fact.form.normalize("NFC") !== fact.lemma.normalize("NFC") && (
                    <>
                      , from <span lang="grc">{fact.lemma}</span>
                    </>
                  )}
                </>
              ) : (
                <>
                  usually <span lang="grc">{fact.lemma}</span>
                </>
              )}
              {fact.grammar && ` · ${fact.grammar}`}
              {fact.strongs && ` · Strong's G${fact.strongs}`}
              {ours && fact.brief && ` · Dodson's lexicon: ${fact.brief}`}
            </p>
          )}
          <p class="line">
            <span class="lab">Manuscript</span> <Cu text={word.ms} /> · {titleOf(ms)}
            {text?.date && `, ${text.date}`}
          </p>
          {edition && (
            <p class="line">
              <span class="lab">Edition</span> {edition}
            </p>
          )}
          <p class="line">
            <span class="lab">Verse</span> {rowName(p.chapter, p.row.label)}
            {own && ` · ${titleOf(ms)} numbers it ${own}`}
          </p>
          {other && (
            <p class="line">
              <span class="lab">Other manuscript</span> {titleOf(other.ms)}: <Cu text={oldShown(other.word, p.spelling)} />
            </p>
          )}
          <p class="line">
            <span class="lab">Tag</span> <code>{`${word.p} ${word.m}`}</code>
          </p>
          <div class="line">
            <span class="lab">Sources</span>
            <ul>
              <li>Grammar, dictionary form and Greek link: PROIEL/TOROT treebank (CC BY-NC-SA 4.0)</li>
              {ours && <li>Meaning: written for Iskoni from the Greek and the contexts (CC BY-SA 4.0)</li>}
              {fact?.brief && <li>Greek meaning: Dodson's Greek–English lexicon (CC0), not yet checked</li>}
              {reading && <li>Reading spelling: {reading}</li>}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
