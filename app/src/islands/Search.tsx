// Search, named in the address (search/?q=отче): a Slavonic word in any spelling finds the dictionary
// words that have it and the verses of today's text that have it, and a reference such as "Mt 6:9"
// finds the verse. The catalog, the dictionary and our wording load with the page; each first
// letter's search keys load when a search needs them.
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { getJson, loadCatalog, loadLexicon, searchShard } from "../lib/data";
import { times } from "../lib/forms";
import { loadWording, type Wording } from "../lib/grammar";
import { headword } from "../lib/notes";
import { chapterLabel, pageUrl, parseRefQuery, readUrl, refLabel } from "../lib/refs";
import {
  findReference,
  findVerses,
  findWords,
  MAX_WORDS,
  noSuchChapter,
  psalmsByHebrew,
  searchKey,
  type ReferenceHit,
  type WordHit,
} from "../lib/search";
import type { CatalogChapter, SearchShard } from "../lib/types";
import Cu from "./Cu";
import DataError from "./DataError";
import Keyboard from "./Keyboard";
import { useLazy } from "./useLazy";

/** How many verses of today's text a search lists before "Show all". */
const FIRST_VERSES = 100;

const OFFLINE_SEARCH =
  "Search needs a file that isn't saved for offline use. Connect to the internet and try again, or download the dictionary and search for offline reading.";

type Shards = { letter: string; words: SearchShard; verses: SearchShard };

/** Keeps the query in the address without adding to the history, so a reload or a shared link keeps the search. */
function keepAddress(query: string) {
  const url = pageUrl(`search/${query ? `?${new URLSearchParams({ q: query })}` : ""}`);
  if (url === location.pathname + location.search) return;
  try {
    history.replaceState(history.state, "", url);
  } catch {
    // Safari refuses many address changes in a short time; the next change catches up
  }
}

const count = (n: number, thing: string) => `${n.toLocaleString("en")} ${thing}${n === 1 ? "" : "s"}`;

function verseLabel(found: { chapter: CatalogChapter; verse?: number }): string {
  return found.verse === undefined ? chapterLabel(found.chapter) : refLabel(`${found.chapter.key}.${found.verse}`);
}

export default function Search() {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [allFor, setAllFor] = useState<string>();
  const box = useRef<HTMLInputElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const common = useLazy(() => Promise.all([loadCatalog(), loadLexicon(), loadWording()]), true);
  const [shards, setShards] = useState<Shards>();
  const [shardError, setShardError] = useState<unknown>();
  const [attempt, setAttempt] = useState(0);

  // what the reader typed before the page ran, else the address's query
  useEffect(() => {
    const q = box.current?.value || new URLSearchParams(location.search).get("q");
    if (q) setQuery(q);
  }, []);

  const trimmed = query.trim();
  useEffect(() => {
    document.title = trimmed ? `${trimmed} · Search · Iskoni` : "Search · Iskoni";
    const timer = setTimeout(() => keepAddress(trimmed), 300);
    return () => clearTimeout(timer);
  }, [trimmed]);

  // a reference isn't searched as a word: no word has digits
  const isReference = parseRefQuery(query) !== null;
  const key = isReference ? "" : searchKey(query);
  const letter = key ? searchShard(key) : undefined;
  useEffect(() => {
    setShardError(undefined);
    if (!letter || shards?.letter === letter) return;
    let live = true;
    Promise.all([getJson<SearchShard>(`treebank/search/${letter}.json`), getJson<SearchShard>(`ponomar/search/${letter}.json`)]).then(
      ([words, verses]) => live && setShards({ letter, words, verses }),
      (e) => live && setShardError(e),
    );
    return () => {
      live = false;
    };
  }, [letter, attempt]);

  const [catalog, lexicon, wd] = common.value ?? [];
  const reference = catalog ? findReference(query, catalog.chapters) : null;
  const ready = shards !== undefined && shards.letter === letter;
  // the finders fold the query themselves: folding a key again can change it
  const words = useMemo(
    () => (ready && lexicon && key ? findWords(query, lexicon, shards.words) : []),
    [ready, lexicon, key, query, shards],
  );
  const verses = ready && key ? findVerses(query, shards.verses) : [];
  const error = common.error ?? (letter ? shardError : undefined);

  // what the search found, said in the status line; a found verse is said only to screen readers,
  // since its link is right below
  let said = "";
  let hidden = "";
  if (!trimmed || error) said = "";
  else if (isReference && !catalog) said = "Searching…";
  else if (reference) hidden = "chapter" in reference ? `${verseLabel(reference)}. Press Enter to open it.` : noSuchChapter(reference.missing, catalog!.chapters);
  else if (!key) said = "Type at least two letters.";
  else if (!ready || !common.value) said = "Searching…";
  else if (!words.length && !verses.length)
    said = `Nothing found for “${trimmed}”. ${
      /\s/.test(trimmed) ? "Search looks for one word at a time." : "Search takes a Slavonic word, in any spelling, or a verse such as Mt 6:9."
    }`;
  else
    said = `${[words.length ? count(words.length, "dictionary word") : "", verses.length ? `${count(verses.length, "verse")} of today's text` : ""]
      .filter(Boolean)
      .join(" and ")}.`;

  const submit = (e: Event) => {
    e.preventDefault();
    keepAddress(trimmed);
    if (reference && "chapter" in reference) location.assign(readUrl({ chapter: reference.chapter.key, verse: reference.verse }));
  };
  const closeLetters = () => {
    setOpen(false);
    toggle.current?.focus();
  };

  return (
    <div class="search">
      <h1>Search</h1>
      <form role="search" class="search-form" action={pageUrl("search/")} onSubmit={submit}>
        <label for="q">Search for a word or a verse</label>
        <p id="q-hint" class="hint soft">
          A Slavonic word in any spelling, with or without its marks, or a verse such as Mt 6:9 or <span lang="cu" class="typed">Пс 50:3</span>.
        </p>
        <div class="box">
          <input
            id="q"
            ref={box}
            type="search"
            name="q"
            value={query}
            onInput={(e) => setQuery(e.currentTarget.value)}
            autocomplete="off"
            spellcheck={false}
            enterKeyHint="search"
            aria-describedby="q-hint"
          />
          <button
            type="button"
            ref={toggle}
            class="letters-toggle"
            aria-expanded={open}
            aria-controls={open ? "letters" : undefined}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setOpen((o) => !o)}
          >
            Slavonic letters
          </button>
        </div>
        {open && box.current && <Keyboard id="letters" target={box.current} onClose={closeLetters} />}
      </form>
      <p role="status" class="search-status">
        {said}
        <span class="visually-hidden">{hidden}</span>
      </p>
      {error !== undefined && (
        <DataError
          error={error}
          offlineText={OFFLINE_SEARCH}
          onRetry={() => {
            common.retry();
            setAttempt((a) => a + 1);
          }}
        />
      )}
      {reference && catalog && <VerseResult reference={reference} chapters={catalog.chapters} />}
      {words.length > 0 && wd && <WordResults hits={words} wd={wd} />}
      {verses.length > 0 && catalog && (
        <TodayResults
          refs={verses}
          all={allFor === key}
          onAll={() => setAllFor(key)}
          source={`${catalog.texts.elis.title} (${catalog.texts.elis.date})`}
        />
      )}
    </div>
  );
}

function VerseResult({ reference, chapters }: { reference: ReferenceHit<CatalogChapter>; chapters: readonly CatalogChapter[] }) {
  const typed = "chapter" in reference ? reference.chapter.key : reference.missing;
  const n = Number(typed.slice(typed.indexOf(" ") + 1));
  // most English Bibles number the psalms as the Hebrew does: offer that psalm too
  const english = typed.startsWith("PS ") ? psalmsByHebrew(n, chapters) : [];
  return (
    <section class="results" aria-labelledby="found-verse">
      <h2 id="found-verse">Verse</h2>
      {"chapter" in reference ? (
        <p>
          <a href={readUrl({ chapter: reference.chapter.key, verse: reference.verse })}>{verseLabel(reference)}</a>
        </p>
      ) : (
        <p>{noSuchChapter(reference.missing, chapters)}</p>
      )}
      {english.some((c) => c.key !== typed) && (
        <p class="soft">
          If you meant Psalm {n} as most English Bibles number it, that's{" "}
          {english.map((c, i) => (
            <>
              {i > 0 && " and "}
              <a href={readUrl({ chapter: c.key })}>{chapterLabel(c)}</a>
            </>
          ))}{" "}
          here.
        </p>
      )}
    </section>
  );
}

function WordResults({ hits, wd }: { hits: WordHit[]; wd: Wording }) {
  const exact = hits.filter((h) => h.exact);
  const rest = hits.filter((h) => !h.exact);
  return (
    <section class="results" aria-labelledby="found-words">
      <h2 id="found-words">Dictionary words</h2>
      {exact.length > 0 && <WordList hits={exact} wd={wd} />}
      {rest.length > 0 && (
        <>
          <h3>Words that start the same</h3>
          <WordList hits={rest} wd={wd} />
        </>
      )}
      {hits.length === MAX_WORDS && <p class="soft">Only the first {MAX_WORDS} are listed: type more letters to narrow the search.</p>}
    </section>
  );
}

function WordList({ hits, wd }: { hits: WordHit[]; wd: Wording }) {
  return (
    <ul class="hits">
      {hits.map(({ lemma, entry }) => {
        const hw = headword(entry);
        return (
          <li key={lemma}>
            <a href={pageUrl(`word/?l=${encodeURIComponent(lemma)}`)}>
              <Cu text={hw.text} />
              {hw.homograph && <sup>{hw.homograph}</sup>}
            </a>{" "}
            <span class="soft">
              {wd.pos[entry.p] ?? entry.p} · {entry.freq ? times(entry.freq) : "in today's text only"}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

type TodayProps = { refs: string[]; all: boolean; onAll: () => void; source: string };

function TodayResults({ refs, all, onAll, source }: TodayProps) {
  const list = useRef<HTMLUListElement>(null);
  const opened = useRef(false);
  const shown = all ? refs : refs.slice(0, FIRST_VERSES);
  // "Show all" goes away once pressed: focus moves to the first verse it showed
  useEffect(() => {
    if (all && opened.current) list.current?.children[FIRST_VERSES]?.querySelector("a")?.focus();
    opened.current = false;
  }, [all]);
  return (
    <section class="results" aria-labelledby="found-today">
      <h2 id="found-today">Today's text</h2>
      <p class="soft">Verses of the {source} with this word.</p>
      <ul class="refs" ref={list}>
        {shown.map((ref) => {
          const dot = ref.lastIndexOf(".");
          return (
            <li key={ref}>
              <a href={readUrl({ chapter: ref.slice(0, dot), verse: Number(ref.slice(dot + 1)), today: true })}>{refLabel(ref)}</a>
            </li>
          );
        })}
      </ul>
      {shown.length < refs.length && (
        <button
          type="button"
          class="more-verses"
          onClick={() => {
            opened.current = true;
            onAll();
          }}
        >
          Show all {refs.length.toLocaleString("en")} verses
        </button>
      )}
    </section>
  );
}
