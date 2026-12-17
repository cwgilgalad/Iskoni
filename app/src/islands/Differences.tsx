// The numbered differences of a verse, under today's line: a button that says how many there are, and, once opened, a
// numbered list. Each entry has its type, the old word and today's one when it holds a single pair, its explanation (with
// More where there is one), the section of the story that accounts for it, how it was checked, and "Report a mistake".
// The state of the list is the row's, which underlines and numbers today's words while it is open.
import { useState } from "preact/hooks";
import { pairOf, reportIds, statusOf, TYPE_LABEL, type ShownDifference } from "../lib/differences";
import { pageUrl, rowName } from "../lib/refs";
import { oldShown } from "../lib/shown";
import type { Settings } from "../lib/settings";
import type { ElisWord, LinksChapter, Manuscript, OldWord } from "../lib/types";
import Cu from "./Cu";
import Inline from "./Inline";
import ReportLinks from "./ReportLinks";
import StatusLine from "./StatusLine";

/** The differences of one row: those of its links unit, the unit's old manuscript, and its pairs. */
export type RowDifferences = {
  /** The links unit's first verse, "MATT 6.9": the key of its differences in the file. */
  key: string;
  shown: ShownDifference[];
  /** The manuscript the differences compare with today's text. */
  ms: Manuscript;
  pairs: LinksChapter["units"][number]["pairs"];
};

type Props = {
  chapter: string;
  /** The row's verse label, which a report names. */
  label: string;
  id: string;
  differences: RowDifferences;
  /** The manuscript on screen at this row, if any. */
  viewing?: Manuscript;
  /** A manuscript's title, as the catalog gives it. */
  title: (ms: string) => string;
  olds: ReadonlyMap<string, { word: OldWord; ms: Manuscript }>;
  todays: ReadonlyMap<string, ElisWord>;
  spelling: Settings["spelling"];
  page: string;
  open: boolean;
  onToggle: () => void;
};

/** "1 difference" or "<k> differences". */
export const countLabel = (k: number) => (k === 1 ? "1 difference" : `${k} differences`);

/** A section of the story as the link to it names it, from its id: "old-believers" is "Old believers". */
const sectionName = (id: string) => `${id.charAt(0).toUpperCase()}${id.slice(1).replace(/-/g, " ")}`;

function Entry({ d, p }: { d: ShownDifference; p: Props }) {
  const [more, setMore] = useState(false);
  const pair = pairOf(d, p.differences.pairs);
  const olds = pair?.o.flatMap((id) => p.olds.get(id)?.word ?? []);
  const todays = pair?.n.flatMap((id) => p.todays.get(id) ?? []);
  const moreId = `${p.id}-d${d.n}-more`;
  const { item, path } = statusOf(d, p.chapter);
  return (
    <li class="diff">
      <p class="dtype">
        <strong>{TYPE_LABEL[d.t]}</strong>
      </p>
      {olds && todays && olds.length > 0 && todays.length > 0 && (
        <p class="dpair">
          <span class="oldw">
            <Cu text={olds.map((w) => oldShown(w, p.spelling)).join(" ")} />
          </span>
          <span aria-hidden="true"> → </span>
          <span class="visually-hidden"> becomes </span>
          <span class="newt">
            <Cu text={todays.map((w) => w.f).join(" ")} />
          </span>
        </p>
      )}
      <p class="dtext">
        <Inline text={d.text} />
      </p>
      {d.more && (
        <>
          <button type="button" class="more" aria-expanded={more} aria-controls={more ? moreId : undefined} onClick={() => setMore(!more)}>
            More
          </button>
          {more && (
            <p class="detail" id={moreId}>
              <Inline text={d.more} />
            </p>
          )}
        </>
      )}
      <p class="dstory">
        <a href={pageUrl(`story/#${d.story}`)}>The story of the language: {sectionName(d.story)}</a>
      </p>
      <StatusLine item={item} path={path} />
      <ReportLinks
        report={{
          what: "difference",
          where: rowName(p.chapter, p.label),
          ids: reportIds(p.chapter, p.differences.key, d),
          shown: `${TYPE_LABEL[d.t]}: ${d.text}`,
          page: p.page,
        }}
      />
    </li>
  );
}

export default function Differences(p: Props) {
  const { shown, ms } = p.differences;
  if (!shown.length) return null;
  const listId = `${p.id}-differences`;
  return (
    <div class="differences">
      <button type="button" class="reveal" tabIndex={-1} aria-expanded={p.open} aria-controls={p.open ? listId : undefined} onClick={p.onToggle}>
        {countLabel(shown.length)}
      </button>
      {p.open && (
        <div id={listId}>
          {p.viewing && p.viewing !== ms && <p class="soft dnote">These differences compare {p.title(ms)} with today's text.</p>}
          <ol class="dlist">
            {shown.map((d) => (
              <Entry key={d.at} d={d} p={p} />
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
