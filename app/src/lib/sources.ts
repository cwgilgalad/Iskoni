// The sources page's rules: how a text's credits read, how the catalog's texts are grouped, and
// which file in the data gives a license's terms.
import type { CatalogText } from "./types";

export type CreditLine = { what: string; text: string };

/** Not credits: an address, the reference scheme, and a license's web address (its name is given). */
const LEFT_OUT = ["distributor-address", "reference-system", "electronic-text-license-url"];
/** The treebank's people and bodies, each with what they did. */
const TREEBANK: readonly [string, string][] = [
  ["principal", "principal investigator"],
  ["editor", "editor"],
  ["distributor", "distributor"],
  ["funder", "funder"],
];

/**
 * A treebank text's credits (from its source file) as a few lines: the printed edition, the
 * electronic text, the treebank, and who annotated and reviewed it. A credit the page doesn't know
 * keeps its own name, so nothing is dropped.
 */
export function creditLines(credits: Readonly<Record<string, string>>): CreditLine[] {
  const used = new Set(LEFT_OUT);
  const get = (key: string): string | undefined => {
    used.add(key);
    return credits[key]?.trim() || undefined;
  };
  // parts are joined with semicolons, since names and titles hold commas; a name given twice is written once
  const parts = (...xs: (string | undefined)[]) => [...new Set(xs.filter((x): x is string => !!x))].join("; ");
  const out: CreditLine[] = [];
  const add = (what: string, text: string | undefined) => {
    if (text) out.push({ what, text });
  };

  const editor = get("printed-text-editor");
  const title = get("printed-text-title");
  const edition = get("printed-text-edition");
  const place = get("printed-text-place");
  const publisher = get("printed-text-publisher");
  add("Printed edition", parts(editor, title, edition, place && publisher ? `${place}: ${publisher}` : (place ?? publisher), get("printed-text-date")));

  const license = get("electronic-text-license");
  add(
    "Electronic text",
    parts(
      get("electronic-text-editor"),
      get("electronic-text-title"),
      get("electronic-text-version"),
      get("electronic-text-publisher"),
      get("electronic-text-place"),
      get("electronic-text-date"),
      get("electronic-text-original-url"),
      license && `license: ${license}`,
    ),
  );

  const people = TREEBANK.map(([key, role]) => {
    const who = get(key);
    return who && `${who} (${role})`;
  });
  const date = get("date");
  add("Treebank", parts(...people, date && `dated ${date}`));
  add("Annotated by", get("annotator"));
  add("Reviewed by", get("reviewer"));

  for (const [key, value] of Object.entries(credits)) {
    if (used.has(key) || !value.trim()) continue;
    const words = key.replace(/-/g, " ");
    add(words.charAt(0).toUpperCase() + words.slice(1), value.trim());
  }
  return out;
}

const GROUPS: readonly [string, readonly string[]][] = [
  ["Old texts", ["marianus", "zogr", "psal-sin", "supr"]],
  ["Greek texts", ["greek-nt", "grc-gospels", "grc-psalms"]],
  ["Today's text", ["elis"]],
  ["Translations", ["kjv", "web", "brenton", "lxx2012"]],
];

export type TextGroup = { name: string; texts: [string, CatalogText][] };

/** The catalog's texts in the groups a reader looks for them in; a text no group names comes last. */
export function textGroups(texts: Readonly<Record<string, CatalogText>>): TextGroup[] {
  const placed = new Set(GROUPS.flatMap(([, ids]) => ids));
  const groups: TextGroup[] = GROUPS.map(([name, ids]) => ({
    name,
    texts: ids.filter((id) => Object.hasOwn(texts, id)).map((id): [string, CatalogText] => [id, texts[id]]),
  }));
  groups.push({ name: "Other texts", texts: Object.entries(texts).filter(([id]) => !placed.has(id)) });
  return groups.filter((g) => g.texts.length > 0);
}

/** The file under data/ that gives a license's terms, where the data has one. */
export function licenseFile(license: string): string | undefined {
  if (license === "CC BY-NC-SA 4.0") return "treebank/LICENSE.txt";
  if (license === "GPL-3.0") return "ponomar/LICENSE.txt";
  if (license.startsWith("Public domain")) return "public/README.txt";
  return undefined;
}
