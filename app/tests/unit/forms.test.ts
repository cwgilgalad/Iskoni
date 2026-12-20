import { expect, test } from "vitest";
import { byChapter, formTables, frequency, ordinal } from "../../src/lib/forms";
import type { CatalogChapter } from "../../src/lib/types";
import { wording } from "./helpers";

const wd = wording();
const CASES = ["nominative", "accusative", "genitive", "dative", "instrumental", "locative", "vocative"];
const NUMBERS = ["singular", "dual", "plural"];

test("a noun's forms make a case-by-number table", () => {
  const tables = formTables("Nb", [
    ["отьць", "-s---mn--i", 17], ["отецъ", "-s---mn--i", 77], ["Отьче", "-s---mv--i", 4], ["отьче", "-s---mv--i", 20],
    ["отьци", "-p---mn--i", 9], ["отьци", "-s---ml--i", 5],
  ], wd);
  expect(tables).toHaveLength(1);
  const [t] = tables;
  expect(t.title).toBe("noun");
  expect(t.rows).toEqual(CASES);
  expect(t.cols).toEqual(NUMBERS);
  // the commoner spelling first
  expect(t.cells[0][0]).toEqual([["отецъ", 77], ["отьць", 17]]);
  expect(t.cells[6][0]).toEqual([["отьче", 20], ["Отьче", 4]]);
  expect(t.cells[5][0]).toEqual([["отьци", 5]]);
  expect(t.cells[0][2]).toEqual([["отьци", 9]]);
  expect(t.cells[6][1]).toEqual([]);
});

test("a verb's forms make one table per tense and mood", () => {
  const tables = formTables("V-", [
    ["глаголѭ", "1spia----i", 3], ["глаголеши", "2spia----i", 2], ["глаголетъ", "3spia----i", 9],
    ["глаголаахѫ", "3piia----i", 4], ["глагола", "3saia----i", 30], ["глаголахомъ", "1paia----i", 1],
    ["глаголи", "2spma----i", 2], ["глаголѣте", "2ppma----i", 1],
  ], wd);
  expect(tables.map((t) => t.title)).toEqual(["present", "imperfect", "aorist", "imperative"]);
  for (const t of tables) {
    expect(t.rows).toEqual(["1st person", "2nd person", "3rd person"]);
    expect(t.cols).toEqual(NUMBERS);
  }
  expect(tables[0].cells[2][0]).toEqual([["глаголетъ", 9]]);
  expect(tables[2].cells[0][2]).toEqual([["глаголахомъ", 1]]);
  expect(tables[3].cells[1][2]).toEqual([["глаголѣте", 1]]);
});

test("forms that fit no table are listed by their wording", () => {
  const tables = formTables("V-", [
    ["глаголати", "--pna----i", 46], ["глаголатъ", "---u--a--i", 2],
    ["глаголѭшта", "-dppamn-si", 6], ["г҃лѭштѧ", "-pppafn-si", 2], ["глаголѭщи", "-sppafn-si", 1],
    ["глаголѭштемъ", "-pppamd-si", 1], ["глаголѭштеи", "-pppamn-wi", 3],
    ["глаголетъ", "3spia----i", 9],
  ], wd);
  expect(tables.map((t) => t.title)).toEqual([
    "present", "present active participle, masculine", "present active participle, feminine", "Other forms",
  ]);
  const [, masc, fem, other] = tables;
  expect(masc.rows).toEqual(CASES);
  expect(masc.cols).toEqual(NUMBERS);
  expect(masc.cells[0][1]).toEqual([["глаголѭшта", 6]]);
  expect(masc.cells[3][2]).toEqual([["глаголѭштемъ", 1]]);
  // long and short forms share a cell
  expect(masc.cells[0][2]).toEqual([["глаголѭштеи", 3]]);
  expect(fem.cells[0][0]).toEqual([["глаголѭщи", 1]]);
  expect(fem.cells[0][2]).toEqual([["г҃лѭштѧ", 2]]);
  expect(other.rows).toEqual(["infinitive", "supine"]);
  expect(other.cols).toEqual([""]);
  expect(other.cells).toEqual([[[["глаголати", 46]]], [[["глаголатъ", 2]]]]);
});

test("adjectives get one table per gender", () => {
  const tables = formTables("A-", [
    ["добръ", "-s---mnpsi", 3], ["добрꙑи", "-s---mnpwi", 5], ["добра", "-s---fnpsi", 2], ["добро", "-s---nnpsi", 1],
    ["добрѣиши", "-s---mncsi", 1], ["добромь", "-s---oipsi", 1],
  ], wd);
  expect(tables.map((t) => t.title)).toEqual([
    "masculine", "feminine", "neuter", "masculine or neuter", "comparative, masculine",
  ]);
  for (const t of tables) expect(t.rows).toEqual(CASES);
  expect(tables[0].cells[0][0]).toEqual([["добрꙑи", 5], ["добръ", 3]]);
  expect(tables[3].cells[4][0]).toEqual([["добромь", 1]]);
});

test("an uninflected word's spellings make one list", () => {
  expect(formTables("R-", [["въ", "---------n", 500], ["Въ", "---------n", 30]], wd)).toEqual([
    { title: "Forms", rows: ["uninflected"], cols: [""], cells: [[[["въ", 500], ["Въ", 30]]]] },
  ]);
});

test("ranks read as ordinals, and a count in words", () => {
  expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 41, 101, 111, 112, 2873].map(ordinal)).toEqual([
    "1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "23rd", "41st", "101st", "111th", "112th", "2873rd",
  ]);
  expect(frequency(335, 41)).toBe("335 times · the 41st most common word");
  expect(frequency(2, 3)).toBe("twice · the 3rd most common word");
  expect(frequency(1, 2873)).toBe("once · the 2873rd most common word");
  expect(frequency(9000, 1)).toBe("9000 times · the most common word");
  expect(frequency(0, 4300)).toBe("in today's text, but not in this app's old texts");
});

test("occurrences are grouped by chapter in the canonical order", () => {
  const chapters = [{ key: "MATT 5" }, { key: "MATT 6" }, { key: "MATT 10" }, { key: "PS 9" }] as CatalogChapter[];
  const groups = byChapter([
    ["PS 9.3", "psal-sin:1"], ["MATT 10.2", "marianus:3"], ["MATT 6.9", "zogr:2"], ["MATT 6.4", "marianus:1"],
    ["MATT 6.9", "marianus:2"],
  ], chapters);
  expect(groups.map((g) => [g.chapter, g.items.length])).toEqual([["MATT 6", 3], ["MATT 10", 1], ["PS 9", 1]]);
  // in verse order, each manuscript's word kept
  expect(groups[0].items).toEqual([["MATT 6.4", "marianus:1"], ["MATT 6.9", "zogr:2"], ["MATT 6.9", "marianus:2"]]);
});
