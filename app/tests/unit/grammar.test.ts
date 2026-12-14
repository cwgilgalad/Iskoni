// Vitest's describe is named suite here: describe is the function under test.
import { describe as suite, expect, test } from "vitest";
import { describe, FIELDS, loadWording } from "../../src/lib/grammar";
import type { Catalog, OldChapter } from "../../src/lib/types";
import { hasData, mockFetch, readData, wording } from "./helpers";

const wd = wording();

test("grammar in plain words", () => {
  expect(describe("Nb", "-s---mv--i", wd)).toBe("noun · vocative singular");
  expect(describe("V-", "3siia----i", wd)).toBe("verb · 3rd person singular imperfect");
  expect(describe("V-", "3saia----i", wd)).toBe("verb · 3rd person singular aorist");
  expect(describe("V-", "3saip----i", wd)).toBe("verb · 3rd person singular aorist passive");
  expect(describe("V-", "2spma----i", wd)).toBe("verb · 2nd person singular imperative");
  expect(describe("V-", "--pna----i", wd)).toBe("verb · infinitive");
  expect(describe("V-", "-sppamn-si", wd))
    .toBe("verb · present active participle, nominative singular masculine, short form");
  expect(describe("A-", "-s---fdpwi", wd)).toBe("adjective · dative singular feminine, long form");
  expect(describe("A-", "-p---qccsi", wd)).toBe("adjective · genitive or dative plural masculine, feminine or neuter, short form, comparative");
  expect(describe("Pp", "1s---ma--i", wd)).toBe("personal pronoun · 1st person accusative singular");
  expect(describe("C-", "---------n", wd)).toBe("conjunction");
});

// The codes the treebank's annotation header lists: the same in every file read, Greek included
const HEADER: Record<string, string> = {
  person: "1 2 3 x",
  number: "s d p x",
  tense: "p i r s a u l f t x",
  mood: "i s m o n p d g u x y e f h t",
  voice: "a m p e x",
  gender: "m f n p o r q x",
  case: "n a o g c e d b i l v x z",
  degree: "p c s x z",
  strength: "w s t",
  inflection: "n i",
};
const PARTS_OF_SPEECH = "A- Df S- Ma Nb C- Pd F- Px N- I- Du Pi Mo Pp Pk Ps Pt R- Ne Py Pc Dq Pr G- V- X-";

test("every grammar code has wording", () => {
  expect(Object.keys(HEADER)).toEqual([...FIELDS]);
  for (const pos of PARTS_OF_SPEECH.split(" ")) expect(wd.pos[pos], pos).toMatch(/\S/);
  FIELDS.forEach((field, i) => {
    for (const code of HEADER[field].split(" ")) {
      expect(wd.values[field]?.[code], `${field} ${code}`).toMatch(/\S/);
      const morph = "----------".split("");
      morph[i] = code;
      for (const pos of ["V-", "A-"]) expect(describe(pos, morph.join(""), wd), `${field} ${code}`).not.toContain("?");
    }
  });
  expect(wd.genderless).toEqual(["Nb", "Ne", "Pp", "Pk"]);
});

test("a code with no wording shows as a question mark", () => {
  expect(describe("Q-", "----------", wd)).toBe("?");
  expect(describe("Nb", "-k---mv--i", wd)).toBe("noun · vocative ?");
});

test("the wording is fetched from our content", async () => {
  const { calls } = mockFetch(200, wd);
  expect(await loadWording()).toEqual(wd);
  expect(calls).toEqual(["/content/grammar/wording.json"]);
});

suite.skipIf(!hasData)("with the data", () => {
  test("every word's grammar has wording, Slavonic and Greek", () => {
    const seen = new Set<string>();
    for (const c of readData<Catalog>("catalog.json")!.chapters) {
      const [book, n] = c.key.split(" ");
      const ch = readData<OldChapter>(`treebank/old/${book}/${n}.json`);
      if (!ch) continue;
      for (const g of Object.values(ch.manuscripts).flat()) for (const w of g.w) seen.add(`${w.p} ${w.m}`);
      for (const t of Object.values(ch.greek ?? {})) seen.add(`${t.p} ${t.m}`);
    }
    expect(seen.size).toBeGreaterThan(500);
    const unworded = [...seen].filter((pm) => describe(pm.slice(0, 2), pm.slice(3), wd).includes("?"));
    expect(unworded).toEqual([]);
  });
});
