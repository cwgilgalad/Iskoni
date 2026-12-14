// Every place a dictionary word occurs, grouped by chapter with counts. Opening a chapter loads its
// old text and lists each verse with the word marked, linked to the verse in the reader.
import { useEffect, useMemo, useState } from "preact/hooks";
import { chapterFiles, getJson } from "../lib/data";
import { byChapter } from "../lib/forms";
import { chapterLabel, readUrl, refLabel } from "../lib/refs";
import { oldShown } from "../lib/shown";
import { translit } from "../lib/translit";
import type { Catalog, Manuscript, OldChapter } from "../lib/types";
import DataError from "./DataError";

type Spelling = "reading" | "manuscript";
type Props = { occ: [string, string][]; catalog: Catalog; spelling: Spelling };

export default function Occurrences({ occ, catalog, spelling }: Props) {
  const groups = useMemo(() => byChapter(occ, catalog.chapters), [occ, catalog]);
  return (
    <div class="occurrences">
      {groups.map((g) => (
        <Group key={g.chapter} chapter={g.chapter} items={g.items} catalog={catalog} spelling={spelling} />
      ))}
    </div>
  );
}

type GroupProps = { chapter: string; items: [string, string][]; catalog: Catalog; spelling: Spelling };

function Group({ chapter, items, catalog, spelling }: GroupProps) {
  const [open, setOpen] = useState(false);
  const [old, setOld] = useState<OldChapter>();
  const [error, setError] = useState<unknown>();
  const [attempt, setAttempt] = useState(0);
  const entry = catalog.chapters.find((c) => c.key === chapter);
  const file = entry && chapterFiles(entry).old;

  useEffect(() => {
    if (!open || old || !file) return;
    let live = true;
    setError(undefined);
    getJson<OldChapter>(file).then(
      (o) => live && setOld(o),
      (e) => live && setError(e),
    );
    return () => {
      live = false;
    };
  }, [open, old, file, attempt]);

  return (
    <details class="occ" onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}>
      <summary>
        <span class="ch">{chapterLabel(entry ?? { key: chapter })}</span> <span class="n">{items.length}</span>
      </summary>
      {open &&
        (error !== undefined ? (
          <DataError error={error} onRetry={() => setAttempt((a) => a + 1)} />
        ) : !old ? (
          <p class="soft" role="status">Loading…</p>
        ) : (
          <ul>
            {items.map(([ref, id]) => (
              <Item key={`${ref} ${id}`} chapter={chapter} reference={ref} id={id} old={old} catalog={catalog} spelling={spelling} />
            ))}
          </ul>
        ))}
    </details>
  );
}

type ItemProps = { chapter: string; reference: string; id: string; old: OldChapter; catalog: Catalog; spelling: Spelling };

function Item({ chapter, reference, id, old, catalog, spelling }: ItemProps) {
  const ms = id.slice(0, id.indexOf(":")) as Manuscript;
  const group = old.manuscripts[ms]?.find((g) => g.w.some((w) => w.id === id));
  const verse = Number(reference.slice(reference.lastIndexOf(".") + 1));
  // the reader reads this verse from its main manuscript; another's word opens that manuscript
  const href = readUrl({ chapter, verse, ms: old.primary[reference] === ms ? undefined : ms });
  const shown = group?.w.map((w) => ({ id: w.id, text: oldShown(w, spelling), b: w.b ?? "", a: w.a ?? "" }));
  return (
    <li>
      <a href={href}>{refLabel(reference)}</a> <span class="soft">· {catalog.texts[ms]?.title ?? ms}</span>
      {shown && (
        <p class="occ-text">
          <span lang="cu" aria-hidden="true">
            {shown.map((w) => (
              <>
                {w.b}
                {w.id === id ? <mark>{w.text}</mark> : w.text}
                {w.a}
              </>
            ))}
          </span>
          <span class="visually-hidden" lang="cu-Latn">
            {translit(shown.map((w) => w.b + w.text + w.a).join(""))}
          </span>
        </p>
      )}
    </li>
  );
}
