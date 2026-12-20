// A dictionary word's page, named in the address (word/?l=L18ab257755): its headword, part of speech,
// count and rank, the Greek it translates, its forms, and every place it occurs. Everything is
// fetched at run time, so the page itself holds no data.
import { useEffect, useMemo, useState } from "preact/hooks";
import { getJson, loadCatalog, loadGreekLexicon, loadLexicon, shardOf } from "../lib/data";
import { formTables, frequency } from "../lib/forms";
import { loadWording, type Wording } from "../lib/grammar";
import { loadMeanings, MEANINGS_FILE, shownMeaning } from "../lib/meanings";
import { DODSON, greekKey, greekText, headword, UNSETTLED } from "../lib/notes";
import { pageUrl } from "../lib/refs";
import { headwordText, loadHeadwords } from "../lib/today";
import { DEFAULTS, readSettings, settingsStore } from "../lib/settings";
import type { Catalog, FormsShard, GreekLexicon, LexiconEntry, MeaningEntry, Occurrences as OccurrencesFile } from "../lib/types";
import Cu from "./Cu";
import DataError from "./DataError";
import FormsTable from "./FormsTable";
import Inline from "./Inline";
import Occurrences from "./Occurrences";
import ReportLinks from "./ReportLinks";
import StatusLine from "./StatusLine";

const LEMMA_ID = /^L[0-9a-f]{10}$/;
const OFFLINE_WORD =
  "This word's page isn't saved for offline reading yet. Connect to the internet to open it, or download the dictionary and search for offline reading.";

type Loaded = {
  id: string;
  entry: LexiconEntry;
  catalog: Catalog;
  glex: GreekLexicon;
  wd: Wording;
  forms: [string, string, number][];
  occ: [string, string][];
  /** Our meaning of the word, if there is one and it is shown. */
  ours?: MeaningEntry;
  /** Today's headword as printed, once its word is checked. */
  todays?: string;
};
type State = { status: "loading" } | { status: "missing" } | { status: "failed"; error: unknown } | { status: "ready"; data: Loaded };

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default function Dictionary() {
  const [id, setId] = useState<string | null>();
  const [spelling, setSpelling] = useState(DEFAULTS.spelling);
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  // The address and the spelling setting are read in the browser, once
  useEffect(() => {
    setSpelling(readSettings(settingsStore()).spelling);
    const l = new URLSearchParams(location.search).get("l");
    setId(l && LEMMA_ID.test(l) ? l : null);
  }, []);

  useEffect(() => {
    if (id === undefined) return;
    if (id === null) {
      setState({ status: "missing" });
      return;
    }
    let live = true;
    setState({ status: "loading" });
    (async () => {
      try {
        const lex = await loadLexicon();
        const entry = lex.entries[id];
        if (!entry) {
          if (live) setState({ status: "missing" });
          return;
        }
        const shard = shardOf(id);
        const [catalog, glex, wd, forms, occ, meanings, todays] = await Promise.all([
          loadCatalog(),
          loadGreekLexicon(),
          loadWording(),
          getJson<FormsShard>(`treebank/forms/${shard}.json`),
          getJson<OccurrencesFile>(`treebank/occ/${shard}.json`),
          loadMeanings().catch(() => undefined), // ours is optional: the Greek meaning shows without it
          // today's headword is optional too: without it, or until its word is checked, only the old one shows
          loadHeadwords().then((h) => headwordText(h, id)).catch(() => undefined),
        ]);
        if (live) {
          setState({ status: "ready", data: { id, entry, catalog, glex, wd, forms: forms.forms[id] ?? [], occ: occ.occ[id] ?? [], ours: shownMeaning(meanings, id), todays } });
        }
      } catch (error) {
        if (live) setState({ status: "failed", error });
      }
    })();
    return () => {
      live = false;
    };
  }, [id, attempt]);

  const data = state.status === "ready" ? state.data : undefined;
  const hw = useMemo(() => (data ? headword(data.entry) : undefined), [data]);
  const tables = useMemo(() => (data ? formTables(data.entry.p, data.forms, data.wd) : []), [data]);

  useEffect(() => {
    if (hw) document.title = `${hw.settled ? hw.text : capital(UNSETTLED)} · Iskoni`;
    else if (state.status === "missing") document.title = "No such dictionary word · Iskoni";
  }, [state, hw]);

  if (state.status === "loading") return <p class="soft" role="status">Loading…</p>;
  if (state.status === "missing") {
    return (
      <article class="dictionary">
        <h1>No such dictionary word</h1>
        <p>
          This address doesn't name a word in the dictionary. <a href={pageUrl("search/")}>Search the dictionary</a>.
        </p>
      </article>
    );
  }
  if (state.status === "failed") {
    return (
      <article class="dictionary">
        <h1>Dictionary</h1>
        <DataError error={state.error} onRetry={() => setAttempt((a) => a + 1)} offlineText={OFFLINE_WORD} />
      </article>
    );
  }

  const { entry, catalog, glex, wd, occ, ours, todays } = state.data;
  const head = hw!;
  const usually = entry.usually;
  const greek = entry.greek ?? [];
  const brief = (lemma: string) => glex.entries[greekKey(lemma)]?.brief;
  return (
    <article class="dictionary">
      <h1 class="headword">
        {head.settled ? (
          <>
            <Cu text={head.text} />
            {head.homograph && <sup>{head.homograph}</sup>}
          </>
        ) : (
          capital(UNSETTLED)
        )}
      </h1>
      {todays && (
        <p class="todays">
          Today's books: <Cu text={todays} />
        </p>
      )}
      {!head.settled && (
        <p class="soft">The treebank hasn't settled this word's dictionary form yet. Its forms and the places it occurs are below.</p>
      )}
      <p class="pos">{wd.pos[entry.p] ?? entry.p}</p>
      <p class="freq">{frequency(entry.freq, entry.rank)}</p>
      {(ours || usually) && (
        <div class="meaning">
          {ours && (
            <>
              <p class="ours">
                <span class="lab">Meaning</span>: {ours.short}
              </p>
              <StatusLine item={ours} path={MEANINGS_FILE} />
              {ours.more && (
                <p class="more-meaning">
                  <Inline text={ours.more} />
                </p>
              )}
            </>
          )}
          {usually && (
            <>
              <p class="usually">
                Usually translates Greek <span lang="grc">{greekText(usually)}</span>
                {brief(usually) && `: ${brief(usually)}`}
              </p>
              {brief(usually) && <p class="src">{DODSON}</p>}
            </>
          )}
        </div>
      )}
      {greek.length > 0 && (
        <section>
          <h2>The Greek words it translates</h2>
          <ul class="greek-list">
            {greek.map(([lemma, n]) => (
              <li>
                <span lang="grc">{greekText(lemma)}</span> <span class="n">{n}</span>
                {brief(lemma) && <span class="gloss"> · {brief(lemma)}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
      {tables.length > 0 && (
        <section>
          <h2>Forms</h2>
          {tables.map((t) => (
            <FormsTable table={t} />
          ))}
        </section>
      )}
      {entry.src ? (
        <p class="soft">Its dictionary form is from Codex Suprasliensis, an old manuscript that this app doesn't show.</p>
      ) : (
        <section>
          <h2>Where it occurs</h2>
          <Occurrences occ={occ} catalog={catalog} spelling={spelling} />
        </section>
      )}
      <footer class="page-report">
        <ReportLinks
          report={{
            what: "dictionary word",
            where: "Dictionary",
            // a page showing our meaning also names our file of meanings, to correct it
            ids: ours ? [state.data.id, MEANINGS_FILE] : [state.data.id],
            shown: head.settled ? head.text : capital(UNSETTLED),
            page: location.href,
          }}
        />
      </footer>
    </article>
  );
}
