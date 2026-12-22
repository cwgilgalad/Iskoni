// Applies the second AI's verdicts to one of our content files. It changes nothing but statuses and check records:
// each item that passed becomes "ai-checked", with a record of the references checked against, the date, and the
// item's fingerprint, so that an item edited afterwards no longer matches its record. Items that failed are left as
// they are. It never replaces a specialist's check.
// Usage, from the repository root: node app/scripts/mark-checked.mjs <file> <verdicts.json>
// The items are named as in the file: a chapter's `lesson`, `guide:<n>` and exercise ids; a lemma id in meanings; a story
// section's id; a today's unit's first verse; and, in differences, "<verse> #<n>" ("MATT 6.9 #2") and "common:<id>".
// The verdicts file: {"date": "2027-01-04", "pass": {"<item>": ["<reference>", …]}, "fail": {"<item>": "<why>"}}
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { fingerprint } from "./fingerprint.mjs";

/** Why a verdicts file or an item can't be applied. Nothing is written when one is thrown. */
class Refusal extends Error {}

/**
 * The items of a chapter file by the names verdicts use: `lesson`, `guide:<n>` counting from 1, and each exercise's
 * and check item's id.
 */
function chapterItems(body) {
  const items = new Map([["lesson", body.lesson]]);
  (body.guide ?? []).forEach((g, i) => items.set(`guide:${i + 1}`, g));
  for (const e of [...(body.exercises ?? []), ...(body.check ?? [])]) items.set(e.id, e);
  return items;
}

/** The meanings of content/meanings.json, each named by its lemma id. */
function meaningItems(body) {
  return new Map(Object.entries(body.words));
}

/** The sections of content/story.json, each named by its id. */
function storyItems(body) {
  return new Map(body.sections.map((s) => [s.id, s]));
}

/** The units of a chapter's hand-made file of today's words (data-src/treebank/today), each named by its first verse. */
function unitItems(body) {
  return new Map(Object.entries(body.units));
}

/** The differences of a chapter's file (content/differences/<BOOK>/<n>.json), each named by its verse and its place there: "MATT 6.9 #2". */
function differenceItems(body) {
  const items = new Map();
  for (const [verse, list] of Object.entries(body.verses)) list.forEach((item, i) => items.set(`${verse} #${i + 1}`, item));
  return items;
}

/** The common notes of content/differences/common.json, each named by its id with "common:" before it. */
function commonItems(body) {
  return new Map(Object.entries(body.notes).map(([id, note]) => [`common:${id}`, note]));
}

const isRecord = (x) => !!x && typeof x === "object" && !Array.isArray(x);

/** The items of a content file by name, by the kind of file it is. */
function itemsOf(body) {
  if (body && typeof body === "object" && "lesson" in body && "exercises" in body) return chapterItems(body);
  if (body && typeof body === "object" && body.words && typeof body.words === "object" && !Array.isArray(body.words)) return meaningItems(body);
  if (body && typeof body === "object" && Array.isArray(body.sections)) return storyItems(body);
  if (body && typeof body === "object" && typeof body.chapter === "string" && body.units && typeof body.units === "object" && !Array.isArray(body.units)) return unitItems(body);
  if (isRecord(body) && typeof body.chapter === "string" && isRecord(body.verses)) return differenceItems(body);
  if (isRecord(body) && isRecord(body.notes)) return commonItems(body);
  throw new Refusal("this file is not a kind of content file that mark-checked knows");
}

/** The verdicts applied to the file's text: the new text, and the names of the items marked. */
export function mark(text, verdictsText) {
  let verdicts;
  try {
    verdicts = JSON.parse(verdictsText);
  } catch {
    throw new Refusal("the verdicts file isn't JSON");
  }
  if (typeof verdicts?.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(verdicts.date)) {
    throw new Refusal("the verdicts file needs a date, YYYY-MM-DD");
  }
  const pass = verdicts.pass ?? {};
  const fail = verdicts.fail ?? {};
  const body = JSON.parse(text);
  const items = itemsOf(body);
  for (const name of [...Object.keys(pass), ...Object.keys(fail)]) {
    if (!items.has(name)) throw new Refusal(`the file holds no item ${name}`);
  }
  for (const name of Object.keys(pass)) {
    const refs = pass[name];
    if (name in fail) throw new Refusal(`${name} is both passed and failed`);
    if (!Array.isArray(refs) || !refs.length || refs.some((r) => typeof r !== "string" || !r)) {
      throw new Refusal(`${name} needs the references it was checked against`);
    }
    if (items.get(name).status === "checked") throw new Refusal(`${name} was checked by a specialist, and an AI check never replaces that`);
  }
  for (const [name, refs] of Object.entries(pass)) {
    const item = items.get(name);
    item.status = "ai-checked";
    item.checked = { by: "ai", refs, date: verdicts.date, hash: fingerprint(item) };
  }
  return { text: `${JSON.stringify(body, null, 2)}\n`, marked: Object.keys(pass) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [file, verdicts] = process.argv.slice(2);
  if (!file || !verdicts) {
    console.error("usage: node app/scripts/mark-checked.mjs <file> <verdicts.json>");
    process.exit(1);
  }
  try {
    const { text, marked } = mark(readFileSync(resolve(file), "utf8"), readFileSync(resolve(verdicts), "utf8"));
    writeFileSync(resolve(file), text);
    console.log(marked.length ? `mark-checked: ${file}: marked ${marked.join(", ")} as ai-checked` : `mark-checked: ${file}: nothing passed`);
  } catch (e) {
    if (!(e instanceof Refusal) && e?.code !== "ENOENT" && !(e instanceof SyntaxError)) throw e;
    console.error(`mark-checked: ${e.message}`);
    process.exit(1);
  }
}
