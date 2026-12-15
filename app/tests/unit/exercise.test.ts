// Checking exercise answers, scoring, and what a missed check item adds to the review.
import { expect, test } from "vitest";
import { wordCard } from "../../src/lib/cards";
import {
  addMissed, answerKey, checkChoice, checkFind, checkTyped, score, selfGrade, toReview,
} from "../../src/lib/exercise";
import { openProgress } from "../../src/lib/progress";
import type { Exercise } from "../../src/lib/types";

const FATHER = "L18ab257755"; // отьць
const LORD = "Lab8811847c"; // господь
const NOW = Date.UTC(2026, 11, 15, 12);
const DAY = 86_400_000;

const typed = (answers: string[]): Extract<Exercise, { kind: "type" }> => ({
  id: "type-father", kind: "type", status: "ai-checked", prompt: "Type the vocative of отьць.",
  answers, why: "ц becomes ч before -е.", other: "The vocative of отьць ends in -е.",
  wrong: [{ text: "отьце", why: "Close: before -е, ц becomes ч." }, { text: "отьць", why: "That is the nominative." }],
});

test("an answer typed without marks, or with another form of a letter, is right", () => {
  expect(answerKey("Ѻ҆́тьче")).toBe("отьче");
  expect(answerKey("ѿ")).toBe("от");
  const ex = typed(["Отьче"]);
  expect(checkTyped(ex, "отьче")).toEqual({ right: true, why: "ц becomes ч before -е." });
  expect(checkTyped(ex, "ѻтьче")).toEqual({ right: true, why: "ц becomes ч before -е." });
  expect(checkTyped(ex, " Отьче ")).toMatchObject({ right: true });
  // the jers are kept: a form without its ъ or ь is another form, unless the exercise lists it
  expect(checkTyped(ex, "отче")).toMatchObject({ right: false });
  expect(checkTyped(typed(["Отьче", "отче"]), "отче")).toMatchObject({ right: true });
  // an ending is typed with or without its dash
  const ending = typed(["-и"]);
  expect(checkTyped(ending, "и")).toMatchObject({ right: true });
  expect(checkTyped(ending, "-и")).toMatchObject({ right: true });
});

test("a known wrong answer gets its own explanation, and any other the general one", () => {
  const ex = typed(["отьче"]);
  expect(checkTyped(ex, "Отьце")).toEqual({ right: false, why: "Close: before -е, ц becomes ч." });
  expect(checkTyped(ex, "отьць")).toEqual({ right: false, why: "That is the nominative." });
  expect(checkTyped(ex, "отьца")).toEqual({ right: false, why: "The vocative of отьць ends in -е." });
  expect(checkTyped(ex, "")).toEqual({ right: false, why: "The vocative of отьць ends in -е." });

  const find: Extract<Exercise, { kind: "find" }> = {
    id: "find-vocative", kind: "find", status: "ai-checked", prompt: "Tap a word in the vocative.",
    show: { c: "MATT 6", from: 9, ms: "zogr" }, answers: ["zogr:3523813", "zogr:3523814"], why: "Both call on the Father.",
    wrong: [{ t: "zogr:3523812", why: "вꙑ is nominative." }], other: "Look for the words that call.",
  };
  expect(checkFind(find, "zogr:3523814")).toEqual({ right: true, why: "Both call on the Father." });
  expect(checkFind(find, "zogr:3523812")).toEqual({ right: false, why: "вꙑ is nominative." });
  expect(checkFind(find, "zogr:3523815")).toEqual({ right: false, why: "Look for the words that call." });

  const translate: Extract<Exercise, { kind: "translate" }> = {
    id: "translate", kind: "translate", status: "ai-checked", prompt: "Translate.", show: { c: "MATT 6", from: 9, ms: "zogr" },
    model: "Our Father, who art in heaven", why: "иже еси: who art",
  };
  expect(selfGrade(translate, true)).toEqual({ right: true, why: "иже еси: who art" });
  expect(selfGrade(translate, false)).toEqual({ right: false, why: "иже еси: who art" });
});

test("each option explains itself", () => {
  const ex: Extract<Exercise, { kind: "choose" }> = {
    id: "vocative-of-lord", kind: "choose", status: "ai-checked", prompt: "The vocative of господь?",
    options: [{ text: "-е", why: "-е is for рабъ and богъ." }, { text: "-и", right: true, why: "Господи." }, { text: "-о", why: "-о is for жена." }],
  };
  expect(checkChoice(ex, 0)).toEqual({ right: false, why: "-е is for рабъ and богъ." });
  expect(checkChoice(ex, 1)).toEqual({ right: true, why: "Господи." });
  expect(checkChoice(ex, 2)).toEqual({ right: false, why: "-о is for жена." });
  const grammar: Extract<Exercise, { kind: "grammar" }> = {
    id: "form", kind: "grammar", status: "ai-checked", prompt: "What form?", show: { c: "MATT 6", from: 9, ms: "zogr", mark: ["zogr:3523813"] },
    options: [{ text: "vocative", grammar: { case: "vocative" }, right: true, why: "It calls." },
              { text: "nominative", grammar: { case: "nominative" }, why: "That would be отьць." }],
  };
  expect(checkChoice(grammar, 1)).toEqual({ right: false, why: "That would be отьць." });
});

test("a score of 7 of 10", () => {
  expect(score([true, true, false, true, true, false, true, true, false, true])).toEqual({ right: 7, of: 10 });
  expect(score([])).toEqual({ right: 0, of: 0 });
});

test("missed check items become review", async () => {
  const item = (id: string, review: object): Exercise => ({
    id, kind: "choose", status: "ai-checked", prompt: "?", options: [{ text: "a", right: true, why: "." }, { text: "b", why: "." }],
    review,
  } as Exercise);
  const items = [
    item("c1", { l: FATHER }),
    item("c2", { c: "MATT 6", t: "zogr:3523813" }),
    item("c3", { l: LORD }),
    item("c4", { l: FATHER }),
  ];
  expect(toReview(items, [false, true, false, true])).toEqual([{ l: FATHER }, { l: LORD }]);
  // what wasn't answered isn't missed, and a word missed twice is reviewed once
  expect(toReview(items, [false, false])).toEqual([{ l: FATHER }, { c: "MATT 6", t: "zogr:3523813" }]);
  expect(toReview(items, [false, true, true, false])).toEqual([{ l: FATHER }]);

  const p = await openProgress({ indexedDB: null, storage: null });
  const lord = { ...wordCard(LORD, { from: "words", chapter: 3 }, NOW - 9 * DAY), due: NOW + 3 * DAY, reps: 4, state: 2 as const };
  await p.putCards([lord]);
  const lemmaOf = async (c: string, t: string) => (c === "MATT 6" && t === "zogr:3523813" ? FATHER : undefined);
  const added = await addMissed(p, [{ l: FATHER }, { c: "MATT 6", t: "zogr:3523813" }, { l: LORD }, { c: "MATT 6", t: "zogr:1" }], NOW,
    { chapter: 3, lemmaOf });
  expect(added).toBe(3);
  const by = new Map((await p.cards()).map((c) => [c.id, c]));
  // a word not carded gets a new card from the check
  expect(by.get(`w:${FATHER}`)).toMatchObject({ kind: "w", lemma: FATHER, from: "check", chapter: 3, due: NOW, state: 0 });
  expect(by.get("f:zogr:3523813")).toMatchObject({
    kind: "f", lemma: FATHER, ctx: { c: "MATT 6", t: "zogr:3523813", ms: "zogr" }, from: "check", chapter: 3, due: NOW,
  });
  // a carded one keeps its history and comes back today
  expect(by.get(`w:${LORD}`)).toEqual({ ...lord, due: NOW });
  // a word the data can't find is left out
  expect(by.has("f:zogr:1")).toBe(false);
  expect(by.size).toBe(3);
});
