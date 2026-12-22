import { afterEach, describe, expect, test, vi } from "vitest";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020";
import { chapterFiles, DataError, dataUrl, getJson, searchShard, shardOf } from "../../src/lib/data";
import { mockFetch } from "./helpers";

afterEach(() => vi.unstubAllGlobals());

test("a failed fetch says what failed", async () => {
  mockFetch(404);
  await expect(getJson("treebank/old/MATT/6.json"))
    .rejects.toMatchObject({ path: "treebank/old/MATT/6.json", status: 404, offline: false });
});

test("a fetch that can't reach the network is marked offline", async () => {
  vi.stubGlobal("fetch", async () => { throw new TypeError("Failed to fetch"); });
  const error = await getJson("treebank/old/MATT/7.json").catch((e) => e);
  expect(error).toBeInstanceOf(DataError);
  expect(error).toMatchObject({ path: "treebank/old/MATT/7.json", offline: true });
  vi.stubGlobal("navigator", { onLine: false });
  mockFetch(503);
  await expect(getJson("treebank/old/MATT/8.json")).rejects.toMatchObject({ offline: true, status: 503 });
});

test("each file is fetched once, but a failure can be retried", async () => {
  const ok = mockFetch(200, { schema: 1 });
  expect(await getJson("catalog.json")).toEqual({ schema: 1 });
  expect(await getJson("catalog.json")).toEqual({ schema: 1 });
  expect(ok.calls).toEqual(["/data/catalog.json"]);
  mockFetch(500);
  await expect(getJson("treebank/lexicon.json")).rejects.toBeInstanceOf(DataError);
  const retry = mockFetch(200, { entries: {} });
  expect(await getJson("treebank/lexicon.json")).toEqual({ entries: {} });
  expect(retry.calls).toEqual(["/data/treebank/lexicon.json"]);
});

describe("in the copy that opens from its folder", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  test("it reads only the content files it carries, so it asks for no script that isn't there", async () => {
    vi.stubEnv("PUBLIC_ISKONI_STANDALONE", "1");
    vi.stubEnv("PUBLIC_ISKONI_CONTENT", JSON.stringify(["course/outline.json"]));
    vi.resetModules(); // the modules read the copy's settings as they load
    // a folder that holds the outline's script and no other: a script that isn't there fails, as in a browser
    const asked: string[] = [];
    vi.stubGlobal("document", {
      createElement: () => ({ remove: () => undefined }),
      head: {
        append: (script: { src: string; onerror?: () => void }) => {
          asked.push(script.src);
          if (script.src !== "content/course/outline.js") queueMicrotask(() => script.onerror?.());
        },
      },
    });
    const copy = await import("../../src/lib/data");
    const missing = await copy.getJson("course/01.json", "content").catch((e) => e);
    expect(missing).toBeInstanceOf(copy.DataError);
    expect(missing).toMatchObject({ path: "course/01.json", offline: false });
    expect(asked).toEqual([]);
    // a file it carries is read from its script
    const outline = copy.getJson("course/outline.json", "content");
    expect(asked).toEqual(["content/course/outline.js"]);
    (globalThis as unknown as { __iskoniData: (key: string, value: unknown) => void })
      .__iskoniData("content/course/outline.js", { chapters: [] });
    expect(await outline).toEqual({ chapters: [] });
  });
});

test("files are found under the base path, in the data or our content", () => {
  expect(dataUrl("catalog.json")).toBe("/data/catalog.json");
  expect(dataUrl("grammar/wording.json", "content")).toBe("/content/grammar/wording.json");
});

test("a chapter's files are the ones the catalog says exist", () => {
  const files = { old: true, links: true, elis: true, public: false };
  expect(chapterFiles({ key: "MATT 6", verses: 34, old: ["marianus", "zogr"], gaps: [], files }))
    .toEqual({ old: "treebank/old/MATT/6.json", links: "treebank/links/MATT/6.json", elis: "ponomar/elis/MATT/6.json" });
  expect(chapterFiles({ key: "PS 50", hebrew: "51", verses: 21, old: [], gaps: [],
    files: { old: false, links: false, elis: true, public: true } }))
    .toEqual({ elis: "ponomar/elis/PS/50.json", public: "public/text/PS/50.json" });
});

test("chapterFiles names the links file", () => {
  const chapter = (key: string, links: boolean) => ({ key, verses: 34, old: [], gaps: [], files: { old: links, links, elis: true, public: true } }) as never;
  expect(chapterFiles(chapter("MATT 6", true)).links).toBe("treebank/links/MATT/6.json");
  expect(chapterFiles(chapter("PS 50", true)).links).toBe("treebank/links/PS/50.json");
  // a chapter with no links file (the gaps, or no old text) names none
  expect("links" in chapterFiles(chapter("MATT 1", false))).toBe(false);
});

test("shards are named as the pipeline names them", () => {
  expect(shardOf("L18ab257755")).toBe("18");
  expect(searchShard("отче")).toBe("о");
  expect(searchShard("яко")).toBe("я");
  expect(searchShard("ѿ")).toBe("_");
  expect(searchShard("1")).toBe("_");
  expect(searchShard("")).toBe("_");
});

const DATA = new URL("../../public/data/", import.meta.url);
const SCHEMAS = new URL("../../../pipeline/schemas/", import.meta.url);

describe.skipIf(!existsSync(new URL("catalog.json", DATA)))("the data matches its schemas", () => {
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  const check = (schema: string, file: string) => {
    const validate = ajv.compile(JSON.parse(readFileSync(new URL(`${schema}.schema.json`, SCHEMAS), "utf8")));
    const ok = validate(JSON.parse(readFileSync(new URL(file, DATA), "utf8")));
    expect(ok, `${file}: ${ajv.errorsText(validate.errors)}`).toBe(true);
  };
  test("the catalog", () => check("catalog", "catalog.json"));
  test("the dictionary and the Greek meanings", () => {
    check("lexicon", "treebank/lexicon.json");
    check("greek-lexicon", "treebank/greek-lexicon.json");
  });
  test("one chapter of each bundle kind", () => {
    check("old", "treebank/old/MATT/6.json");
    check("links", "treebank/links/MATT/6.json");
    check("elis", "ponomar/elis/MATT/6.json");
    check("public", "public/text/MATT/6.json");
  });
  test("a search shard of each layer and an occurrences shard", () => {
    check("search", "treebank/search/о.json");
    check("search", "ponomar/search/о.json");
    check("occurrences", `treebank/occ/${readdirSync(new URL("treebank/occ/", DATA))[0]}`);
  });
});
