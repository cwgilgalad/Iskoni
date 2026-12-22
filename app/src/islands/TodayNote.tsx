// The note on a word of today's text. Where its unit of today's words has been checked, it is a full note: the
// meaning, the dictionary form (today's headword where that is checked, otherwise the old one), the grammar, and the
// old word it matches, with how the unit was checked. Everywhere else, and whenever the links can't be fetched, it is
// the short note: the printed word, its written-out form where that is checked, and its source.
import { useState } from "preact/hooks";
import { TYPE_LABEL, type ShownDifference } from "../lib/differences";
import { describe, type Wording } from "../lib/grammar";
import { glossFor, MEANINGS_FILE, shownMeaning } from "../lib/meanings";
import { headword, UNSETTLED } from "../lib/notes";
import { pageUrl } from "../lib/refs";
import { oldShown, todayWrittenOut } from "../lib/shown";
import { isShown } from "../lib/status";
import { checkedHeadword, headwordText, oldWordsById, pairWording, TODAY_README, todayFile, usuallyFact, type TodayFacts } from "../lib/today";
import type { Catalog, ElisWord, GreekLexicon, Headwords, Lexicon, LinksChapter, Meanings, OldChapter } from "../lib/types";
import Cu from "./Cu";
import DataError from "./DataError";
import Inline from "./Inline";
import StatusLine from "./StatusLine";
import type { Lazy } from "./useLazy";
import { useLazy } from "./useLazy";
import { OFFLINE_NOTE, parts } from "./WordNote";

type Props = {
  word: ElisWord;
  texts: Catalog["texts"];
  chapter: string; // the chapter's key, "MATT 6"
  /** The links of the chapter, fetched when a note on one of today's words opens; none when the chapter has none. */
  links?: Lazy<LinksChapter>;
  /** The word's facts from its unit; none when the links hold none or aren't there. */
  facts?: TodayFacts;
  /** The differences the word belongs to, numbered as the verse's list numbers them. */
  differences?: ShownDifference[];
  lex: Lazy<Lexicon>;
  glex: Lazy<GreekLexicon>;
  wording: Lazy<Wording>;
  /** Our meanings: a note waits until they have been fetched or have failed, and without them shows the Greek meaning. */
  meanings: Lazy<Meanings>;
  /** Today's headwords: the same wait, and without them the old headword shows. */
  headwords: Lazy<Headwords>;
  old?: OldChapter;
  spelling: "reading" | "manuscript";
  /** What opens the note on an old word of the passage; none for a word that isn't in it. */
  oldOpener: (id: string) => (() => void) | undefined;
};

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The short note: what a word of today's text has had until its unit is checked. */
function ShortNote({ word, texts }: Pick<Props, "word" | "texts">) {
  const written = todayWrittenOut(word);
  const elis = texts.elis;
  return (
    <>
      {written && (
        <p class="dict">
          written out: <Cu text={written} />
        </p>
      )}
      <p class="src">
        {elis ? `${elis.title}, ${elis.date}` : "Elizabeth Bible, 1751"} (Ponomar project, {elis?.license ?? "GPL-3.0"})
      </p>
      <p class="soft">A full note on this word will appear once it has been checked.</p>
    </>
  );
}

export default function TodayNote(p: Props) {
  const { links, facts } = p;
  if (!links || links.error !== undefined) return <ShortNote word={p.word} texts={p.texts} />;
  if (links.value === undefined) return <p class="soft" role="status">Loading…</p>;
  if (!facts || !isShown(facts.unit)) return <ShortNote word={p.word} texts={p.texts} />;
  return <FullNote {...p} facts={facts} />;
}

function FullNote(p: Props & { facts: TodayFacts }) {
  const [more, setMore] = useState(false);
  const { word, texts, facts, chapter } = p;
  const l = facts.tag?.l;
  // today's headword as printed: its chapter's file is fetched only where the headword is checked
  const wantsHeadword = !!l && !!checkedHeadword(p.headwords.value, l);
  const printed = useLazy(async () => (await headwordText(p.headwords.value, l!)) ?? "", wantsHeadword);

  const failed = [p.lex, p.glex, p.wording].find((x) => x.error !== undefined);
  if (failed) {
    const retry = () => [p.lex, p.glex, p.wording].forEach((x) => x.error !== undefined && x.retry());
    return <DataError error={failed.error} onRetry={retry} offlineText={OFFLINE_NOTE} />;
  }
  const waiting = (x: Lazy<unknown>) => x.value === undefined && x.error === undefined;
  // our meanings and today's headwords are optional: a file that can't be fetched leaves the Greek meaning, or the old headword
  if (!p.lex.value || !p.glex.value || !p.wording.value || waiting(p.meanings) || waiting(p.headwords) || (wantsHeadword && waiting(printed))) {
    return <p class="soft" role="status">Loading…</p>;
  }
  const { lex, glex, wording: wd } = { lex: p.lex.value, glex: p.glex.value, wording: p.wording.value };

  const ours = l ? shownMeaning(p.meanings.value, l) : undefined;
  const gloss = l ? glossFor(ours, usuallyFact(l, lex, glex)) : undefined;
  const old = headword(l ? lex.entries[l] : undefined);
  const today = printed.value || undefined;
  const olds = oldWordsById(p.old);
  const pair = facts.pair;
  const wording = pair && pairWording(pair.t, texts[facts.unit.ms]?.title ?? facts.unit.ms);
  const written = todayWrittenOut(word);
  const elis = texts.elis;
  const detailId = `${word.id.replace(/[^\w-]/g, "-")}-more`;

  return (
    <>
      {gloss && <p class="gloss">{parts(gloss.parts)}</p>}
      {ours ? <StatusLine item={ours} path={MEANINGS_FILE} /> : gloss?.label && <p class="src">{gloss.label}</p>}
      {l && (
        <p class="dict">
          {today || old.settled ? (
            <>
              from{" "}
              <a href={pageUrl(`word/?l=${encodeURIComponent(l)}`)}>
                {today ? <Cu text={today} /> : <span class="oldw"><Cu text={old.text} /></span>}
                {!today && old.homograph && <sup>{old.homograph}</sup>}
              </a>
              {!today && " (old dictionary form)"}
            </>
          ) : (
            <a href={pageUrl(`word/?l=${encodeURIComponent(l)}`)}>{capital(UNSETTLED)}</a>
          )}
        </p>
      )}
      {facts.tag && <p class="grammar">{describe(facts.tag.p, facts.tag.m, wd)}</p>}
      {pair && wording && (
        <p class="pair">
          {wording.before}
          {wording.old &&
            pair.o.map((id, i) => {
              const found = olds.get(id);
              const open = p.oldOpener(id);
              return (
                <span key={id}>
                  {i > 0 && " "}
                  {found && open ? (
                    <button type="button" class="oldw" onClick={open}>
                      <Cu text={oldShown(found.word, p.spelling)} />
                      <span class="visually-hidden"> (opens its note)</span>
                    </button>
                  ) : (
                    found && (
                      <span class="oldw">
                        <Cu text={oldShown(found.word, p.spelling)} />
                      </span>
                    )
                  )}
                </span>
              );
            })}
          {wording.after}
        </p>
      )}
      {p.differences?.map((d) => (
        <p class="diff" key={d.at}>
          Difference {d.n} · {TYPE_LABEL[d.t]}: <Inline text={d.parts.map((part) => part.text).join(" ")} />
        </p>
      ))}
      <StatusLine item={facts.unit} path={facts.unit.hand ? todayFile(chapter) : TODAY_README} />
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
          {written && (
            <p class="line">
              <span class="lab">Written out</span> <Cu text={written} />
            </p>
          )}
          <div class="line">
            <span class="lab">Sources</span>
            <ul>
              <li>
                {elis ? `${elis.title}, ${elis.date}` : "Elizabeth Bible, 1751"} (Ponomar project, {elis?.license ?? "GPL-3.0"})
              </li>
              {facts.tag && <li>Grammar and dictionary form: carried across from the PROIEL/TOROT treebank's old word and checked by hand (CC BY-NC-SA 4.0)</li>}
              {ours && <li>Meaning: written for Iskoni from the Greek and the contexts (CC BY-SA 4.0)</li>}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
