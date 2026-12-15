// What the course check reads, from the data the site serves (public/data, copied there by `npm run data`) and from
// our own content. Only for tests that run where there is data: see `hasData`.
import { readFileSync } from "node:fs";
import type { CheckData } from "../../src/lib/course-check";
import { chapterFiles } from "../../src/lib/data";
import type { Catalog, CourseOutline, FormsShard, Lexicon, OldChapter } from "../../src/lib/types";
import { readData, wording } from "./helpers";

/** One of our content files, content/<rel>. */
export function readContent<T>(rel: string): T {
  return JSON.parse(readFileSync(new URL(`../../../content/${rel}`, import.meta.url), "utf8")) as T;
}

/** The data the check reads, each chapter and shard of forms read once. */
export function checkData(): CheckData {
  const catalog = readData<Catalog>("catalog.json")!;
  const chapters = new Map<string, OldChapter | undefined>();
  const shards = new Map<string, FormsShard["forms"] | undefined>();
  return {
    lexicon: readData<Lexicon>("treebank/lexicon.json")!,
    wording: wording(),
    catalog,
    outline: readContent<CourseOutline>("course/outline.json"),
    chapter(c) {
      if (!chapters.has(c)) {
        const entry = catalog.chapters.find((x) => x.key === c);
        const path = entry && chapterFiles(entry).old;
        chapters.set(c, path ? readData<OldChapter>(path) : undefined);
      }
      return chapters.get(c);
    },
    forms(l) {
      const shard = l.slice(1, 3);
      if (!shards.has(shard)) shards.set(shard, readData<FormsShard>(`treebank/forms/${shard}.json`)?.forms);
      return shards.get(shard)?.[l];
    },
  };
}
