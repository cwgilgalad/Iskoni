import { describe, expect, test } from "vitest";
import { buildRows, srcLabel, type Layers } from "../../src/lib/rows";
import type {
  Catalog,
  CatalogChapter,
  ElisChapter,
  ElisUnit,
  Manuscript,
  OldChapter,
  OldGroup,
  PublicChapter,
  PublicVerse,
} from "../../src/lib/types";
import { hasData, readData } from "./helpers";

// Hand-written chapters, modeled on the real ones. Each item lists the canonical verses it holds
// (refs) and its own layer's verse numbers (src), which every layer writes its own way.

let words = 0;
function group(refs: string[], ms: Manuscript, src: string[] = refs): OldGroup {
  words += 1;
  return { refs, src, w: [{ id: `${ms}:${words}`, ms: "слово", rd: "слово", k: "слово", l: "L0000000000", p: "Nb", m: "-s---nn--i" }] };
}
const unit = (refs: string[], src: string[]): ElisUnit => ({ refs, src, w: [{ id: `${src[0]}:1`, f: "сло́во", k: "слово" }] });
const verse = (refs: string[], src: string[], t = src[0]): PublicVerse => ({ refs, src, t });
const read = (ms: Manuscript, refs: string[]): Record<string, Manuscript> => Object.fromEntries(refs.map((r) => [r, ms]));

function chapter(key: string, old: Manuscript[], gaps: string[] = []): CatalogChapter {
  return { key, verses: 0, old, gaps, files: { old: old.length > 0, links: old.length > 0, elis: true, public: true } };
}
function layers(key: string, parts: {
  primary?: Record<string, Manuscript>;
  manuscripts?: OldChapter["manuscripts"];
  units: ElisUnit[];
  texts: PublicChapter["texts"];
}): Layers {
  return {
    old: parts.manuscripts ? { schema: 1, chapter: key, primary: parts.primary ?? {}, manuscripts: parts.manuscripts } : undefined,
    elis: { schema: 1, chapter: key, units: parts.units },
    pub: { schema: 1, chapter: key, texts: parts.texts },
  };
}

const labels = (rows: { label: string }[]) => rows.map((r) => r.label);

// MARK 1.1-3: every layer has one item per verse
const m1 = (n: number) => `MARK 1.${n}`;
const mark1 = chapter("MARK 1", ["marianus", "zogr"]);
const mark1Layers = layers("MARK 1", {
  primary: read("marianus", [m1(1), m1(2), m1(3)]),
  manuscripts: {
    marianus: [1, 2, 3].map((n) => group([m1(n)], "marianus")),
    zogr: [1, 2, 3].map((n) => group([m1(n)], "zogr")),
  },
  units: [1, 2, 3].map((n) => unit([m1(n)], [`1.${n}`])),
  texts: {
    kjv: [1, 2, 3].map((n) => verse([m1(n)], [`1:${n}`], `KJV ${n}`)),
    web: [1, 2, 3].map((n) => verse([m1(n)], [`1:${n}`], `WEB ${n}`)),
    grc: [1, 2, 3].map((n) => verse([m1(n)], [`1:${n}`], `GRC ${n}`)),
  },
});

// PS 50.1-3: today's text joins the title's two verses; the modern translation joins three
const p50 = (n: number) => `PS 50.${n}`;
const ps50 = chapter("PS 50", ["psal-sin"]);
const ps50Layers = layers("PS 50", {
  primary: read("psal-sin", [p50(1), p50(2), p50(3)]),
  manuscripts: { "psal-sin": [1, 2, 3].map((n) => group([p50(n)], "psal-sin")) },
  units: [unit([p50(1), p50(2)], ["50.0"]), unit([p50(3)], ["50.1"])],
  texts: {
    brenton: [1, 2, 3].map((n) => verse([p50(n)], [`50:${n}`])),
    lxx2012: [verse([p50(1), p50(2), p50(3)], ["50:1"])],
    grc: [1, 2, 3].map((n) => verse([p50(n)], [`50:${n}`])),
  },
});

test("one row per verse when every layer agrees", () => {
  const rows = buildRows(mark1, mark1Layers, { english: "traditional" });
  expect(labels(rows)).toEqual(["1", "2", "3"]);
  expect(rows.map((r) => r.refs)).toEqual([[m1(1)], [m1(2)], [m1(3)]]);
  for (const r of rows) {
    expect([r.old!.groups.length, r.today.length, r.english.length, r.greek.length, r.gap]).toEqual([1, 1, 1, 1, false]);
  }
});

test("verses grouped in any layer share a row", () => {
  const rows = buildRows(ps50, ps50Layers, { english: "traditional" });
  expect(labels(rows)).toEqual(["1–2", "3"]);
  expect(rows[0].refs).toEqual([p50(1), p50(2)]);
  expect(rows[0].old!.groups.map((g) => g.refs)).toEqual([["PS 50.1"], ["PS 50.2"]]);
  expect(rows[0].today.map((u) => u.src)).toEqual([["50.0"]]);
  expect(rows[0].english.map((v) => v.src)).toEqual([["50:1"], ["50:2"]]);
});

test("a line with no canonical number keeps its place", () => {
  // PS 115: today's text opens with an Alleluia that has no canonical number
  const p115 = (n: number) => `PS 115.${n}`;
  const alleluia = buildRows(chapter("PS 115", ["psal-sin"]), layers("PS 115", {
    primary: read("psal-sin", [p115(1), p115(2)]),
    manuscripts: { "psal-sin": [1, 2].map((n) => group([p115(n)], "psal-sin")) },
    units: [unit([], ["115.0"]), unit([p115(1)], ["115.1"]), unit([p115(2)], ["115.2"])],
    texts: {
      brenton: [1, 2].map((n) => verse([p115(n)], [`115:${n}`])),
      grc: [1, 2].map((n) => verse([p115(n)], [`115:${n}`])),
    },
  }), { english: "traditional" });
  expect(labels(alleluia)).toEqual(["Title", "1", "2"]);
  expect(alleluia[0]).toMatchObject({ refs: [], old: null, english: [], greek: [], gap: false });
  expect(alleluia[0].today.map((u) => u.src)).toEqual([["115.0"]]);

  // PS 71: the translations and the Greek end with a line of their own, after verse 19
  const p71 = (n: number) => `PS 71.${n}`;
  const ps71 = layers("PS 71", {
    primary: read("psal-sin", [p71(18), p71(19)]),
    manuscripts: { "psal-sin": [18, 19].map((n) => group([p71(n)], "psal-sin")) },
    units: [18, 19].map((n) => unit([p71(n)], [`71.${n}`])),
    texts: {
      brenton: [...[18, 19].map((n) => verse([p71(n)], [`71:${n}`])), verse([], ["71:20"], "The hymns of David are ended.")],
      lxx2012: [...[18, 19].map((n) => verse([p71(n)], [`71:${n}`])), verse([], ["71:20"], "The prayers of David are ended.")],
      grc: [...[18, 19].map((n) => verse([p71(n)], [`71:${n}`])), verse([], ["71:20"], "GRC 71:20")],
    },
  });
  for (const [english, ended] of [["traditional", "The hymns of David are ended."], ["modern", "The prayers of David are ended."]] as const) {
    const rows = buildRows(chapter("PS 71", ["psal-sin"]), ps71, { english });
    expect(labels(rows)).toEqual(["18", "19", "20"]);
    expect(rows[2]).toMatchObject({ refs: [], old: null, today: [], gap: false });
    expect(rows[2].english.map((v) => v.t)).toEqual([ended]);
    expect(rows[2].greek.map((v) => v.t)).toEqual(["GRC 71:20"]);
  }

  // a manuscript's own line, after verse 19
  const line = group([], "psal-sin", ["PS 71.20"]);
  const own = buildRows(chapter("PS 71", ["psal-sin"]), layers("PS 71", {
    primary: read("psal-sin", [p71(18), p71(19)]),
    manuscripts: { "psal-sin": [group([p71(18)], "psal-sin"), group([p71(19)], "psal-sin"), line] },
    units: [18, 19].map((n) => unit([p71(n)], [`71.${n}`])),
    texts: {},
  }), { english: "traditional" });
  expect(labels(own)).toEqual(["18", "19", "20"]);
  expect(own[2]).toMatchObject({ refs: [], old: { ms: "psal-sin", groups: [line] }, today: [] });
});

test("a manuscript's own line shows with that manuscript", () => {
  const gospel = layers("MARK 1", {
    primary: read("marianus", [m1(1), m1(2)]),
    manuscripts: {
      marianus: [1, 2].map((n) => group([m1(n)], "marianus")),
      zogr: [group([m1(1)], "zogr"), group([m1(2)], "zogr"), group([], "zogr", ["MARK 1.3"])],
    },
    units: [1, 2].map((n) => unit([m1(n)], [`1.${n}`])),
    texts: {},
  });
  expect(labels(buildRows(mark1, gospel, { english: "traditional" }))).toEqual(["1", "2"]);
  const rows = buildRows(mark1, gospel, { ms: "zogr", english: "traditional" });
  expect(labels(rows)).toEqual(["1", "2", "3"]);
  expect(rows[2].old!.ms).toBe("zogr");
});

test("a title verse is labeled Title", () => {
  const p120 = (n: number) => `PS 120.${n}`;
  const rows = buildRows(chapter("PS 120", ["psal-sin"]), layers("PS 120", {
    primary: read("psal-sin", [p120(0), p120(1)]),
    manuscripts: { "psal-sin": [0, 1].map((n) => group([p120(n)], "psal-sin")) },
    units: [0, 1].map((n) => unit([p120(n)], [`120.${n}`])),
    texts: { brenton: [0, 1].map((n) => verse([p120(n)], [`120:${n}`])) },
  }), { english: "traditional" });
  expect(labels(rows)).toEqual(["Title", "1"]);

  // PS 10: today's text joins the title to verse 1
  const p10 = (n: number) => `PS 10.${n}`;
  const joined = buildRows(chapter("PS 10", ["psal-sin"]), layers("PS 10", {
    primary: read("psal-sin", [p10(0), p10(1), p10(2)]),
    manuscripts: { "psal-sin": [0, 1, 2].map((n) => group([p10(n)], "psal-sin")) },
    units: [unit([p10(0), p10(1)], ["10.1"]), unit([p10(2)], ["10.2"])],
    texts: {},
  }), { english: "traditional" });
  expect(labels(joined)).toEqual(["Title, 1", "2"]);
});

test("gap verses get a row with today's text and the gap flag", () => {
  const v = (n: number) => `MATT 1.${n}`;
  const rows = buildRows(chapter("MATT 1", [], [v(1), v(2)]), layers("MATT 1", {
    units: [1, 2].map((n) => unit([v(n)], [`1.${n}`])),
    texts: { kjv: [1, 2].map((n) => verse([v(n)], [`1:${n}`])), grc: [1, 2].map((n) => verse([v(n)], [`1:${n}`])) },
  }), { english: "traditional" });
  expect(labels(rows)).toEqual(["1", "2"]);
  for (const r of rows) expect([r.gap, r.old, r.today.length, r.english.length]).toEqual([true, null, 1, 1]);
});

// MATT 6.8-9: both manuscripts have both verses; the Lord's Prayer is read from Zographensis
const m6 = (n: number) => `MATT 6.${n}`;
const matt6 = chapter("MATT 6", ["marianus", "zogr"]);
const matt6Layers = layers("MATT 6", {
  primary: { [m6(8)]: "marianus", [m6(9)]: "zogr" },
  manuscripts: {
    marianus: [8, 9].map((n) => group([m6(n)], "marianus")),
    zogr: [8, 9].map((n) => group([m6(n)], "zogr")),
  },
  units: [8, 9].map((n) => unit([m6(n)], [`6.${n}`])),
  texts: { kjv: [8, 9].map((n) => verse([m6(n)], [`6:${n}`])) },
});

test("the chosen manuscript's words, or the one read for each verse", () => {
  const rows = buildRows(matt6, matt6Layers, { english: "traditional" });
  expect(rows.map((r) => r.old!.ms)).toEqual(["marianus", "zogr"]);
  expect(rows[1].old!.groups).toEqual([matt6Layers.old!.manuscripts.zogr[1]]);

  const chosen = buildRows(matt6, matt6Layers, { ms: "marianus", english: "traditional" });
  expect(chosen.map((r) => r.old!.ms)).toEqual(["marianus", "marianus"]);
  expect(chosen[1].old!.groups).toEqual([matt6Layers.old!.manuscripts.marianus[1]]);
  expect(chosen.map((r) => r.lacks)).toEqual([undefined, undefined]);
});

test("a verse the chosen manuscript lacks says which one has it", () => {
  const v = (n: number) => `MATT 5.${n}`;
  const rows = buildRows(chapter("MATT 5", ["marianus", "zogr"]), layers("MATT 5", {
    primary: { [v(23)]: "zogr", [v(24)]: "marianus" },
    manuscripts: { marianus: [group([v(24)], "marianus")], zogr: [23, 24].map((n) => group([v(n)], "zogr")) },
    units: [23, 24].map((n) => unit([v(n)], [`5.${n}`])),
    texts: {},
  }), { ms: "marianus", english: "traditional" });
  expect(rows[0]).toMatchObject({ label: "23", lacks: "marianus", gap: false });
  expect(rows[0].old!.ms).toBe("zogr");
  expect(rows[1].lacks).toBeUndefined();
  expect(rows[1].old!.ms).toBe("marianus");
});

test("a manuscript the chapter doesn't have is passed over", () => {
  const rows = buildRows(ps50, ps50Layers, { ms: "marianus", english: "traditional" });
  expect(rows.map((r) => [r.old!.ms, r.lacks])).toEqual([["psal-sin", undefined], ["psal-sin", undefined]]);
});

test("translations follow the English setting", () => {
  const texts = (english: "traditional" | "modern") =>
    buildRows(mark1, mark1Layers, { english }).map((r) => [...r.english, ...r.greek].map((v) => v.t));
  expect(texts("traditional")).toEqual([["KJV 1", "GRC 1"], ["KJV 2", "GRC 2"], ["KJV 3", "GRC 3"]]);
  expect(texts("modern")).toEqual([["WEB 1", "GRC 1"], ["WEB 2", "GRC 2"], ["WEB 3", "GRC 3"]]);

  // the Psalms' modern translation joins verses 1-3, so they share a row
  const modern = buildRows(ps50, ps50Layers, { english: "modern" });
  expect(labels(modern)).toEqual(["1–3"]);
  expect(modern[0].english.map((v) => v.src)).toEqual([["50:1"]]);
  expect(modern[0].greek).toHaveLength(3);
});

describe.skipIf(!hasData)("with the data", () => {
  const verseOf = (ref: string) => Number(ref.slice(ref.lastIndexOf(".") + 1));

  test("every verse and line of every chapter is in one row, in order", () => {
    const catalog = readData<Catalog>("catalog.json")!;
    for (const c of catalog.chapters) {
      const [book, n] = c.key.split(" ");
      const d: Layers = {
        old: readData<OldChapter>(`treebank/old/${book}/${n}.json`),
        elis: readData<ElisChapter>(`ponomar/elis/${book}/${n}.json`),
        pub: readData<PublicChapter>(`public/text/${book}/${n}.json`),
      };
      const gaps = new Set(c.gaps);
      for (const english of ["traditional", "modern"] as const) {
        const rows = buildRows(c, d, { english });
        const translation = d.pub!.texts[book === "PS" ? (english === "traditional" ? "brenton" : "lxx2012") : (english === "traditional" ? "kjv" : "web")];
        const at = `${c.key} (${english})`;
        const count = (layer: "today" | "english" | "greek") => rows.reduce((sum, r) => sum + r[layer].length, 0);
        expect(count("today"), at).toBe(d.elis!.units.length);
        expect(count("english"), at).toBe(translation.length);
        expect(count("greek"), at).toBe(d.pub!.texts.grc.length);

        const refs = rows.flatMap((r) => r.refs);
        expect(new Set(refs).size, at).toBe(refs.length);
        expect(refs.map(verseOf), at).toEqual(refs.map(verseOf).sort((a, b) => a - b));
        const items = [...d.elis!.units, ...translation, ...d.pub!.texts.grc, ...Object.values(d.old?.manuscripts ?? {}).flat()];
        expect(new Set(refs), at).toEqual(new Set(items.flatMap((i) => i.refs)));

        for (const r of rows) {
          for (const ref of r.refs) {
            if (d.old?.primary[ref]) expect(r.old, `${at} ${ref}`).not.toBeNull();
            if (gaps.has(ref)) expect([r.gap, r.old], `${at} ${ref}`).toEqual([true, null]);
          }
        }
      }
    }
  });
});

test("a line's own verse number reads like a row's label", () => {
  expect(srcLabel(["118.0", "118.1"])).toBe("Title, 1");
  expect(srcLabel(["50.0"])).toBe("Title");
  expect(srcLabel(["71:20"])).toBe("20");
  expect(srcLabel(["MATT 6.9"])).toBe("9");
  expect(srcLabel(["50:1", "50:2"])).toBe("1–2");
});
