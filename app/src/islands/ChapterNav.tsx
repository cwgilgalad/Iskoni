// Links to the chapters before and after this one, in the catalog's order, across books.
import { adjacentChapters, chapterLabel, readUrl } from "../lib/refs";
import type { CatalogChapter } from "../lib/types";

export default function ChapterNav({ chapters, chapter }: { chapters: CatalogChapter[]; chapter: string }) {
  const { prev, next } = adjacentChapters(chapters, chapter);
  if (!prev && !next) return null;
  return (
    <nav class="chapters" aria-label="Chapters">
      {prev ? (
        <a href={readUrl({ chapter: prev.key })} rel="prev"><span aria-hidden="true">← </span>{chapterLabel(prev)}</a>
      ) : <span />}
      {next ? (
        <a href={readUrl({ chapter: next.key })} rel="next">{chapterLabel(next)}<span aria-hidden="true"> →</span></a>
      ) : <span />}
    </nav>
  );
}
