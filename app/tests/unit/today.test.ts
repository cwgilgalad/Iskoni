// A today's word's facts, from its unit of the links: the grammar, the pair and the unit's status.
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { fingerprint } from "../../scripts/fingerprint.mjs";
import { isShown } from "../../src/lib/status";
import { checkedHeadword, elisFileOf, oldWordsById, pairWording, todayFacts, todayFile, TODAY_README } from "../../src/lib/today";
import type { Headwords, LinksChapter, OldChapter } from "../../src/lib/types";

const FATHER = "L18ab257755";
const checked = { by: "ai" as const, refs: ["a published grammar"], date: "2026-12-16", hash: "0123456789abcdef" };
const links: LinksChapter = {
  schema: 1,
  chapter: "MATT 6",
  units: [
    {
      refs: ["MATT 6.9"],
      old: "zogr",
      pairs: [
        { o: ["zogr:1"], n: ["MATT.6.9:5"], t: "sound", by: "hand", s: 1 },
        { o: [], n: ["MATT.6.9:6"], t: "text", by: "hand", s: 1 },
      ],
      tags: {
        "MATT.6.9:5": { l: FATHER, p: "Nb", m: "-s---mv--i", from: "zogr:1", s: 1, t: "sound" },
        "MATT.6.9:6": { l: FATHER, p: "Nb", m: "-s---mn--i", s: 1, t: "text" },
      },
      status: "ai-checked",
      checked,
    },
    {
      refs: ["MATT 6.10"],
      old: "zogr",
      pairs: [{ o: ["zogr:2"], n: ["MATT.6.10:1"], t: "same", by: "rule", s: 1 }],
      tags: { "MATT.6.10:1": { l: FATHER, p: "Nb", m: "-s---mn--i", from: "zogr:2", s: 1, t: "same" } },
    },
  ],
};

test("a today's word's facts come from its unit: grammar, pair and status", () => {
  expect(todayFacts("MATT.6.9:5", links)).toEqual({
    tag: { l: FATHER, p: "Nb", m: "-s---mv--i" },
    pair: { t: "sound", o: ["zogr:1"] },
    unit: { status: "ai-checked", checked, key: "MATT 6.9", ms: "zogr", hand: true },
  });
  // a word with no old match has its own grammar and a pair with no old word
  expect(todayFacts("MATT.6.9:6", links)).toMatchObject({ tag: { m: "-s---mn--i" }, pair: { t: "text", o: [] } });
  // no unit holds the word, or no links to look in
  expect(todayFacts("MATT.6.99:1", links)).toBeUndefined();
  expect(todayFacts("MATT.6.9:5", undefined)).toBeUndefined();
});

test("a unit without hand work is a draft, hidden in the public build", () => {
  const facts = todayFacts("MATT.6.10:1", links)!;
  expect(facts.unit).toEqual({ status: "draft", key: "MATT 6.10", ms: "zogr", hand: false });
  // the carried grammar is still the facts' own, for the review build
  expect(facts.tag?.l).toBe(FATHER);
  expect(isShown(facts.unit, false)).toBe(false);
  expect(isShown(facts.unit, true)).toBe(true);
  // a unit whose hand work is still a draft is hidden the same way; a checked one shows
  const draft: LinksChapter = { ...links, units: [{ ...links.units[0], status: "draft", checked: undefined }] };
  expect(isShown(todayFacts("MATT.6.9:5", draft)!.unit, false)).toBe(false);
  expect(todayFacts("MATT.6.9:5", draft)!.unit.hand).toBe(true);
  expect(isShown(todayFacts("MATT.6.9:5", links)!.unit, false)).toBe(true);
});

test("the files a unit's status names", () => {
  expect(todayFile("MATT 6")).toBe("data-src/treebank/today/MATT/6.json");
  expect(todayFile("PS 50")).toBe("data-src/treebank/today/PS/50.json");
  expect(TODAY_README).toBe("data-src/treebank/today/README.md");
  expect(elisFileOf("MATT.6.9:5")).toBe("ponomar/elis/MATT/6.json");
});

test("a pair says how today's word and the old word are related", () => {
  for (const t of ["same", "marks", "sound"] as const) {
    expect(pairWording(t, "Codex Zographensis")).toEqual({ before: "The same word as ", after: " in Codex Zographensis", old: true });
  }
  expect(pairWording("forms", "Codex Zographensis")).toEqual({ before: "Another form of the same word as ", after: "", old: true });
  expect(pairWording("words", "Codex Zographensis")).toEqual({ before: "In Codex Zographensis: ", after: "", old: true });
  expect(pairWording("text", "Codex Zographensis")).toEqual({ before: "Not in Codex Zographensis", after: "", old: false });
});

test("today's headword is a checked one only", () => {
  const h: Headwords = { schema: 1, today: { [FATHER]: "MATT.6.9:5", L0000000001: "MATT.1.1:1" }, checked: [FATHER] };
  expect(checkedHeadword(h, FATHER)).toBe("MATT.6.9:5");
  expect(checkedHeadword(h, "L0000000001")).toBeUndefined();
  expect(checkedHeadword({ ...h, checked: [] }, FATHER)).toBeUndefined();
  expect(checkedHeadword(undefined, FATHER)).toBeUndefined();
  // a lemma listed as checked that has no headword shows none
  expect(checkedHeadword({ ...h, checked: ["L0000000002"] }, "L0000000002")).toBeUndefined();
});

test("the old words of a chapter are found by id with their manuscript", () => {
  const word = { id: "zogr:1", ms: "Ѡ҃че", rd: "Отьче", l: FATHER, p: "Nb", m: "-s---mv--i" };
  const old = { manuscripts: { zogr: [{ refs: ["MATT 6.9"], src: ["6:9"], w: [word] }] } } as unknown as OldChapter;
  expect(oldWordsById(old).get("zogr:1")).toEqual({ word, ms: "zogr" });
  expect(oldWordsById(undefined).size).toBe(0);
});

test("the end-to-end links fixture's check record is the unit's real fingerprint", () => {
  // the unit as the hand-made file holds it: its pairs and tags without what the build adds (by, s, from, and the
  // tag's type)
  const fixture = JSON.parse(readFileSync(new URL("../e2e/fixtures/links/MATT/6.json", import.meta.url), "utf8")) as LinksChapter;
  const unit = fixture.units.find((u) => u.refs[0] === "MATT 6.9")!;
  expect(unit.status).toBe("ai-checked");
  const hand = {
    pairs: unit.pairs.map(({ o, n, t }) => ({ o, n, t })),
    tags: Object.fromEntries(Object.entries(unit.tags!).map(([id, { l, p, m }]) => [id, { l, p, m }])),
  };
  expect(unit.checked!.hash).toBe(fingerprint(hand));
  // so a unit edited afterwards no longer matches its record
  expect(fingerprint({ ...hand, pairs: hand.pairs.slice(1) })).not.toBe(unit.checked!.hash);
});
