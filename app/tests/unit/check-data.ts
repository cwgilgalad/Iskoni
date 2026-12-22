// What the course check reads, from the data the site serves (public/data, copied there by `npm run data`) and from
// our own content. Only for tests that run where there is data: see `hasData`.
import { existsSync, readFileSync } from "node:fs";
import type { ContentFiles, Need } from "../../src/lib/content-report";
import { courseNeed } from "../../src/lib/content-report";
import type { CheckData } from "../../src/lib/course-check";
import { chapterFiles } from "../../src/lib/data";
import { markKey } from "../../src/lib/fold";
import type { Catalog, CourseChapter, CourseOutline, CourseWords, DifferencesChapter, DifferencesCommon, ElisChapter, FormsShard, Lexicon, LinksChapter, Meanings, OldChapter, Story } from "../../src/lib/types";
import { readData, wording } from "./helpers";

/** One of our content files, content/<rel>. */
export function readContent<T>(rel: string): T {
  return JSON.parse(readFileSync(new URL(`../../../content/${rel}`, import.meta.url), "utf8")) as T;
}

// Every attested mark key: all of the data's old and Elizabeth Bible words, read once for all the tests of a file.
let keys: Set<string> | undefined;

/** The data the check reads, each chapter and shard of forms read once. */
export function checkData(): CheckData {
  const catalog = readData<Catalog>("catalog.json")!;
  const chapters = new Map<string, OldChapter | undefined>();
  const links = new Map<string, LinksChapter | undefined>();
  const elis = new Map<string, ElisChapter | undefined>();
  const shards = new Map<string, FormsShard["forms"] | undefined>();
  return {
    lexicon: readData<Lexicon>("treebank/lexicon.json")!,
    wording: wording(),
    catalog,
    outline: readContent<CourseOutline>("course/outline.json"),
    story: readContent<Story>("story.json"),
    chapter(c) {
      if (!chapters.has(c)) {
        const entry = catalog.chapters.find((x) => x.key === c);
        const path = entry && chapterFiles(entry).old;
        chapters.set(c, path ? readData<OldChapter>(path) : undefined);
      }
      return chapters.get(c);
    },
    links(c) {
      if (!links.has(c)) {
        const entry = catalog.chapters.find((x) => x.key === c);
        const path = entry && chapterFiles(entry).links;
        links.set(c, path ? readData<LinksChapter>(path) : undefined);
      }
      return links.get(c);
    },
    elis(c) {
      if (!elis.has(c)) {
        const entry = catalog.chapters.find((x) => x.key === c);
        const path = entry && chapterFiles(entry).elis;
        elis.set(c, path ? readData<ElisChapter>(path) : undefined);
      }
      return elis.get(c);
    },
    attested(key) {
      if (!keys) {
        const found = new Set<string>();
        for (const c of catalog.chapters) {
          const files = chapterFiles(c);
          const old = files.old && readData<OldChapter>(files.old);
          for (const ws of Object.values(old ? old.manuscripts : {})) {
            for (const g of ws) for (const w of g.w) found.add(markKey(w.rd)).add(markKey(w.ms));
          }
          const elis = files.elis && readData<ElisChapter>(files.elis);
          for (const u of elis ? elis.units : []) for (const w of u.w) found.add(markKey(w.f));
        }
        keys = found;
      }
      return keys.has(key);
    },
    forms(l) {
      const shard = l.slice(1, 3);
      if (!shards.has(shard)) shards.set(shard, readData<FormsShard>(`treebank/forms/${shard}.json`)?.forms);
      return shards.get(shard)?.[l];
    },
  };
}

/** How many chapters are open to learners. */
export const openChapters = (): number => readContent<CourseOutline>("course/outline.json").open;

/** What chapters 1 to `through` need, from the real data and outline. */
export function realNeed(through: number = openChapters(), d: CheckData = checkData()): Need {
  return courseNeed(d.outline, readData<CourseWords>("treebank/course.json")!, d.catalog, d.lexicon, d.links, through);
}

/** Our content file content/<rel> if there is one. */
function maybeContent<T>(rel: string): T | undefined {
  return existsSync(new URL(`../../../content/${rel}`, import.meta.url)) ? readContent<T>(rel) : undefined;
}

/** Every content file of ours that exists, and the links of the chapters `need` reads. */
export function contentFiles(need: Need, d: CheckData = checkData()): ContentFiles {
  const keys = [...new Set(need.chapters.flatMap((c) => c.units.map((u) => u.chapter)))];
  return {
    chapters: Object.fromEntries(need.chapters.map((c) => [c.n, maybeContent<CourseChapter>(`course/${String(c.n).padStart(2, "0")}.json`)])),
    meanings: maybeContent<Meanings>("meanings.json"),
    story: maybeContent<Story>("story.json"),
    common: maybeContent<DifferencesCommon>("differences/common.json"),
    differences: Object.fromEntries(keys.map((k) => [k, maybeContent<DifferencesChapter>(`differences/${k.replace(" ", "/")}.json`)])),
    links: Object.fromEntries(keys.map((k) => [k, d.links(k)])),
  };
}
