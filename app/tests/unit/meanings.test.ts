// Our meanings of dictionary words: which one shows, and what the gloss says about it.
import { expect, test } from "vitest";
import { glossFor, meaningsNote, shownMeaning } from "../../src/lib/meanings";
import { DODSON, type GreekFact } from "../../src/lib/notes";
import type { Meanings } from "../../src/lib/types";

const FATHER = "L18ab257755"; // отьць
const LORD = "Lab8811847c"; // господь
const ai = { by: "ai" as const, refs: ["a published grammar"], date: "2026-12-16", hash: "0123456789abcdef" };
const meanings: Meanings = {
  schema: 1,
  words: {
    [FATHER]: { short: "father", status: "ai-checked", checked: ai },
    [LORD]: { short: "lord", status: "draft" },
  },
};
const greek: GreekFact = { form: "πάτερ", lemma: "πατήρ", brief: "father, Father, ancestor", how: "linked" };

test("a checked meaning is shown instead of the Greek one, with its status", () => {
  const ours = shownMeaning(meanings, FATHER, false);
  expect(ours).toBe(meanings.words[FATHER]);
  expect(glossFor(ours, greek)).toEqual({ parts: [{ text: "father" }], label: "Not yet checked by a specialist", ours });
  // with no Greek at all, ours still shows
  expect(glossFor(ours, undefined).parts).toEqual([{ text: "father" }]);
});

test("a draft meaning shows only in the review build", () => {
  expect(shownMeaning(meanings, LORD, false)).toBeUndefined();
  const ours = shownMeaning(meanings, LORD, true);
  expect(ours).toBe(meanings.words[LORD]);
  expect(glossFor(ours, greek).label).toBe("Draft: not checked");
  // a word with no meaning, and meanings that couldn't be fetched, show none
  expect(shownMeaning(meanings, "L0000000000", true)).toBeUndefined();
  expect(shownMeaning(undefined, FATHER, true)).toBeUndefined();
});

test("without a meaning of ours, the Greek one shows with Dodson's label", () => {
  expect(glossFor(undefined, greek)).toEqual({
    parts: [{ text: "Greek " }, { text: "πάτερ", lang: "grc" }, { text: " (" }, { text: "πατήρ", lang: "grc" }, { text: ")" }, { text: ": father, Father, ancestor" }],
    label: DODSON,
  });
  // Greek without a Dodson meaning has no label, and no Greek says so
  expect(glossFor(undefined, { lemma: "πατήρ", how: "usually" }).label).toBeUndefined();
  expect(glossFor(undefined, undefined)).toEqual({ parts: [{ text: "No meaning yet." }] });
});

test("a view of our meanings says how they were checked, once", () => {
  const checked = meanings.words[FATHER];
  expect(meaningsNote([checked])).toBe("Meanings: Not yet checked by a specialist");
  expect(meaningsNote([checked, checked])).toBe("Meanings: Not yet checked by a specialist");
  expect(meaningsNote([checked, { short: "lord", status: "draft" }])).toBe("Meanings: Not yet checked by a specialist");
  // nothing shown, nothing said
  expect(meaningsNote([])).toBeUndefined();
});
