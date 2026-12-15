// Checking exercise answers, scoring, and putting what a check missed into the review. Every answer, right or wrong,
// gets an explanation: an option's own, a typed answer's from the file's list of answers and known wrong ones, a tap's
// from the file's list of words, or the exercise's general one.
import { formCard, wordCard } from "./cards";
import { markKey } from "./fold";
import type { Progress, StoredCard } from "./progress";
import type { Exercise, Manuscript, ReviewRef } from "./types";

/** What a typed answer is compared by: its letters as written, without marks, case or letter variants. The jers and
 * the old letters (ъ, ь, ѣ, ѫ, ѧ and the rest) are kept, so a form without them is another form. */
export const answerKey = markKey;

/** An answer's result, and the explanation it gets. */
export type Feedback = { right: boolean; why: string };

type Kind<K extends Exercise["kind"]> = Extract<Exercise, { kind: K }>;

/** A choice among options: a form to choose, a word's grammar, or its Greek. */
export function checkChoice(ex: Kind<"choose" | "grammar" | "greek">, i: number): Feedback {
  const o = ex.options[i];
  return { right: o.right === true, why: o.why };
}

/** A typed form: any of the accepted answers is right; a listed wrong one gets its own explanation, any other the
 * exercise's general one. */
export function checkTyped(ex: Kind<"type">, input: string): Feedback {
  const key = answerKey(input);
  if (key && ex.answers.some((a) => answerKey(a) === key)) return { right: true, why: ex.why };
  const known = key ? ex.wrong?.find((w) => answerKey(w.text) === key) : undefined;
  return { right: false, why: known?.why ?? ex.other };
}

/** A word tapped in the passage. */
export function checkFind(ex: Kind<"find">, t: string): Feedback {
  if (ex.answers.includes(t)) return { right: true, why: ex.why };
  return { right: false, why: ex.wrong?.find((w) => w.t === t)?.why ?? ex.other };
}

/** A translation the learner compared with the model answer themselves. */
export function selfGrade(ex: Kind<"translate">, same: boolean): Feedback {
  return { right: same, why: ex.why };
}

export function score(results: boolean[]): { right: number; of: number } {
  return { right: results.filter(Boolean).length, of: results.length };
}

const cardId = (r: ReviewRef) => ("l" in r ? `w:${r.l}` : `f:${r.t}`);

/** What the check items answered wrong put into the review, each word once. Items not answered aren't missed. */
export function toReview(items: Exercise[], results: boolean[]): ReviewRef[] {
  const seen = new Set<string>();
  return items.flatMap((e, i) => {
    if (results[i] !== false || !e.review || seen.has(cardId(e.review))) return [];
    seen.add(cardId(e.review));
    return [e.review];
  });
}

/**
 * Puts missed words into the review: a new card for each word not carded, and a carded one due now, so it comes back
 * today, its history kept. A form's card needs its dictionary word, which `lemmaOf` finds in the old text; a form it
 * can't find is left out. Returns how many cards are in the review for these words now.
 */
export async function addMissed(p: Progress, refs: ReviewRef[], now: number,
  o: { chapter?: number; lemmaOf: (c: string, t: string) => Promise<string | undefined> }): Promise<number> {
  const have = new Map((await p.cards()).map((c) => [c.id, c]));
  const put = new Map<string, StoredCard>();
  const at = o.chapter === undefined ? {} : { chapter: o.chapter };
  for (const r of refs) {
    const id = cardId(r);
    const old = have.get(id);
    if (old) put.set(id, { ...old, due: Math.min(old.due, now) });
    else if ("l" in r) put.set(id, wordCard(r.l, { from: "check", ...at }, now));
    else {
      const lemma = await o.lemmaOf(r.c, r.t);
      const ms = r.t.slice(0, r.t.indexOf(":")) as Manuscript;
      if (lemma) put.set(id, formCard({ c: r.c, t: r.t, ms }, lemma, { from: "check", ...at }, now));
    }
  }
  await p.putCards([...put.values()]);
  return put.size;
}
