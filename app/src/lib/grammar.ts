// Grammar in plain words. The treebanks tag each word with a part of speech ("Nb") and ten
// letters of morphology ("-s---mv--i"); our wording for each code is content/grammar/wording.json.
import { getJson } from "./data";

export type Wording = {
  pos: Record<string, string>;
  values: Record<string, Record<string, string>>;
  genderless: string[];
};

export const loadWording = () => getJson<Wording>("grammar/wording.json", "content");

/** The morphology string's ten positions, in order. */
export const FIELDS = [
  "person", "number", "tense", "mood", "voice", "gender", "case", "degree", "strength", "inflection",
] as const;
type Field = (typeof FIELDS)[number];

const LEFT_OUT = new Set(["-", "x", "z"]); // not given, uncertain, no case or degree
const FINITE = new Set(["i", "s", "m", "o", "e", "f", "h", "t"]); // the finite moods, single and combined
const VERBAL = new Set(["p", "d", "g"]); // participles, gerunds and gerundives: a verb that declines

/** "noun · vocative singular": the part of speech, then its forms' words, or "?" for a code we have no words for. */
export function describe(pos: string, morph: string, wd: Wording): string {
  const code = (f: Field) => morph[FIELDS.indexOf(f)] ?? "-";
  const say = (f: Field, ...unless: string[]): string | undefined => {
    const c = code(f);
    return LEFT_OUT.has(c) || unless.includes(c) ? undefined : (wd.values[f]?.[c] ?? "?");
  };
  const mood = code("mood");
  const gender = wd.genderless.includes(pos) ? undefined : say("gender");
  let groups: (string | undefined)[][];
  if (FINITE.has(mood)) {
    const tense = mood === "m" ? undefined : say("tense");
    groups = [[say("person"), say("number"), tense, say("mood", "i"), say("voice", "a")]];
  } else if (VERBAL.has(mood)) {
    groups = [[say("tense"), say("voice"), say("mood")], [say("case"), say("number"), gender], [say("strength")]];
  } else if (mood === "n" || mood === "u") {
    groups = [[say("mood")]];
  } else {
    groups = [[say("person"), say("case"), say("number"), gender], [say("strength")], [say("degree", "p")]];
  }
  const words = groups.map((g) => g.filter(Boolean).join(" ")).filter(Boolean).join(", ");
  const name = wd.pos[pos] ?? "?";
  return words ? `${name} · ${words}` : name;
}
