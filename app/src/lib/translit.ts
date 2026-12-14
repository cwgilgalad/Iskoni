// A Latin reading of a Slavonic word, for screen readers and for readers who don't read Cyrillic yet:
// lower case, marks and titlos dropped, superscript letters read as fold reads them.
import { SUPERSCRIPTS } from "./fold";

const LATIN: Readonly<Record<string, string>> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", є: "e", ж: "ž",
  ѕ: "dz", ꙃ: "dz", з: "z", ꙁ: "z", и: "i", і: "i", ї: "i", ꙇ: "i", ꙉ: "đ",
  к: "k", л: "l", м: "m", н: "n", о: "o", ѻ: "o", ᲂ: "o", п: "p", р: "r", с: "s", т: "t",
  у: "u", ꙋ: "u", ѹ: "u", ф: "f", х: "x", ц: "c", ч: "č", ш: "š", щ: "št",
  ъ: "ŭ", ꙑ: "y", ы: "y", ь: "ĭ", ѣ: "ě", ю: "ju", ꙗ: "ja", ѥ: "je",
  ѧ: "ę", ꙙ: "ę", ѩ: "ję", ѫ: "ǫ", ѭ: "jǫ", ѯ: "ks", ѱ: "ps", ѳ: "th", ѵ: "ü",
  ѡ: "ō", ꙍ: "ō", ѽ: "ō", ѿ: "ot", я: "ja",
};

// Marks, and the two signs written for a dropped jer, which are letters to Unicode but marks to a reader.
const DROPPED = /[\p{Mn}\p{Me}ꙿⸯ]/gu;

export function translit(form: string): string {
  const letters = Array.from(form.normalize("NFD"), (c) => SUPERSCRIPTS[c] ?? c).join("")
    .replace(DROPPED, "")
    .toLowerCase()
    .replace(/[ѻᲂ]у/g, "у")
    .replaceAll("оу", "у");
  return Array.from(letters, (c) => LATIN[c] ?? c).join("").normalize("NFC");
}
