// Mark keys and search keys for Slavonic words: a port of the pipeline's
// iskoni_data/text/fold.py, table for table. pipeline/tests/vectors/fold.json pins both.
// markKey keeps the letters as written, without marks, case or graphic variants;
// fold also evens out sound changes, and is the key for search.

// Combining (superscript) letters -> the letters they stand for.
export const SUPERSCRIPTS: Readonly<Record<string, string>> = {
  "\u2de0": "\u0431", "\u2de1": "\u0432", "\u2de2": "\u0433", "\u2de3": "\u0434", "\u2de4": "\u0436", "\u2de5": "\u0437",
  "\u2de6": "\u043a", "\u2de7": "\u043b", "\u2de8": "\u043c", "\u2de9": "\u043d", "\u2dea": "\u043e", "\u2deb": "\u043f",
  "\u2dec": "\u0440", "\u2ded": "\u0441", "\u2dee": "\u0442", "\u2def": "\u0445", "\u2df0": "\u0446", "\u2df1": "\u0447",
  "\u2df2": "\u0448", "\u2df3": "\u0449", "\u2df4": "\u0473", "\u2df5": "\u0441\u0442", "\u2df6": "\u0430", "\u2df7": "\u0435",
  "\u2df8": "\ua649", "\u2df9": "\u0443", "\u2dfa": "\u0463", "\u2dfb": "\u044e", "\u2dfc": "\ua657", "\u2dfd": "\u0467",
  "\u2dfe": "\u046b", "\u2dff": "\u046d", "\ua674": "\u0454", "\ua675": "\u0456", "\ua676": "\u0457", "\ua677": "\u0443",
  "\ua678": "\u044a", "\ua679": "\u044b", "\ua67a": "\u044c", "\ua67b": "\u0461", "\ua69e": "\u0444", "\ua69f": "\u0454",
};

// Graphic variants of one letter, applied letter by letter, then ѿ -> от and оу -> у.
const VARIANTS: Record<string, string> = {
  "\u0461": "\u043e", "\u047b": "\u043e", "\ua64d": "\u043e", "\u1c82": "\u043e", "\ua64b": "\u0443", "\u0479": "\u0443",
  "\u1c88": "\u0443", "\u0454": "\u0435", "\u0456": "\u0438", "\u0457": "\u0438", "\ua647": "\u0438", "\ua651": "\u044b",
  "\ua641": "\u0437", "\ua643": "\u0455", "\u1c80": "\u0432", "\u1c81": "\u0434", "\u1c83": "\u0441", "\u1c84": "\u0442",
  "\u1c85": "\u0442", "\u1c86": "\u044a", "\u1c87": "\u0463",
};
const VARIANT_PAIRS: [string, string][] = [["\u047f", "\u043e\u0442"], ["\u043e\u0443", "\u0443"]];

// Sound changes evened out for search. ѵ is handled apart: в after а or е, otherwise и.
const SOUNDS: Record<string, string> = {
  "\u046b": "\u0443", "\u046d": "\u044e", "\u0467": "\u044f", "\u0469": "\u044f", "\ua657": "\u044f", "\u0465": "\u0435",
  "\u0463": "\u0435", "\u0473": "\u0444", "\u046f": "\u043a\u0441", "\u0471": "\u043f\u0441", "\u0455": "\u0437", "\ua649": "\u0433",
};

const translate = (s: string, table: Readonly<Record<string, string>>) => Array.from(s, (c) => table[c] ?? c).join("");

export function markKey(form: string): string {
  let s = translate(form.normalize("NFD"), SUPERSCRIPTS);
  s = s.replace(/[\p{Mn}\p{Me}]/gu, "");
  s = translate(s.toLowerCase(), VARIANTS);
  for (const [from, to] of VARIANT_PAIRS) s = s.replaceAll(from, to);
  return s.replace(/\P{L}/gu, "").normalize("NFC");
}

/** `fold` with ъ and ь kept. */
export function foldKeepingJers(form: string): string {
  const letters = Array.from(markKey(form));
  const s = letters.map((c, i) => (c === "ѵ" ? (i > 0 && "ае".includes(letters[i - 1]) ? "в" : "и") : c)).join("");
  return translate(s, SOUNDS).replaceAll("шт", "щ");
}

export function fold(form: string): string {
  return foldKeepingJers(form).replace(/[ъь]/g, "");
}
