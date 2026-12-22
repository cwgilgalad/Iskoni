// scripts/mark-checked.mjs: it applies the second AI's verdicts to a content file, changing nothing but statuses and
// check records, each tied to its item's fingerprint.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { fingerprint } from "../../scripts/fingerprint.mjs";
import { tmpDir } from "./helpers";

const SCRIPT = fileURLToPath(new URL("../../scripts/mark-checked.mjs", import.meta.url));
const spec = { by: "specialist", name: "A. Specialist", refs: ["a grammar"], date: "2026-12-01", hash: "0123456789abcdef" };
const chapter = () => ({
  schema: 1,
  n: 3,
  lesson: { status: "draft", blocks: [{ p: "Отьче" }] },
  exercises: [{ id: "e1", kind: "choose", status: "draft", prompt: "Which?", options: [{ text: "a", right: true, why: "x" }, { text: "b", why: "y" }] }],
  check: [{ id: "c1", kind: "choose", status: "checked", checked: spec, prompt: "Which?", options: [{ text: "a", right: true, why: "x" }, { text: "b", why: "y" }] }],
});

/** Runs the script in a temporary folder that holds the chapter and the verdicts. */
function run(verdicts: unknown) {
  const dir = tmpDir({ "03.json": JSON.stringify(chapter(), null, 1), "verdicts.json": JSON.stringify(verdicts) });
  const run = spawnSync(process.execPath, [SCRIPT, "03.json", "verdicts.json"], { cwd: dir, encoding: "utf8" });
  return { run, text: readFileSync(join(dir, "03.json"), "utf8"), before: JSON.stringify(chapter(), null, 1) };
}

test("marking a chapter's items records the AI check with each item's fingerprint", () => {
  const { run: r, text } = run({ date: "2027-01-04", pass: { lesson: ["Ref A"] }, fail: { e1: "the option b is no mistake" } });
  expect(r.status, r.stderr).toBe(0);
  const body = JSON.parse(text);
  expect(body.lesson.status).toBe("ai-checked");
  expect(body.lesson.checked).toEqual({ by: "ai", refs: ["Ref A"], date: "2027-01-04", hash: fingerprint(chapter().lesson) });
  expect(body.exercises[0]).toEqual(chapter().exercises[0]);
  expect(body.check[0]).toEqual(chapter().check[0]);
  expect(text).toBe(`${JSON.stringify(body, null, 2)}\n`);
  expect(r.stdout).toContain("lesson");
});

test("an exercise and a check item are marked by id, with the hash of the item as it is", () => {
  const verdicts = { date: "2027-01-04", pass: { e1: ["Ref A", "Ref B"] } };
  const { run: r, text } = run(verdicts);
  expect(r.status, r.stderr).toBe(0);
  const e1 = JSON.parse(text).exercises[0];
  expect(e1.status).toBe("ai-checked");
  expect(e1.checked).toEqual({ by: "ai", refs: ["Ref A", "Ref B"], date: "2027-01-04", hash: fingerprint(chapter().exercises[0]) });
});

test("marking refuses an unknown item and never replaces a specialist's check", () => {
  for (const bad of [
    { date: "2027-01-04", pass: { e9: ["Ref A"] } },
    { date: "2027-01-04", pass: { lesson: ["Ref A"], c1: ["Ref A"] } },
    { date: "2027-01-04", pass: { lesson: ["Ref A"] }, fail: { e9: "no such item" } },
    { pass: { lesson: ["Ref A"] } },
    { date: "2027-01-04", pass: { lesson: [] } },
    { date: "2027-01-04", pass: { lesson: ["Ref A"] }, fail: { lesson: "also failed" } },
  ]) {
    const { run: r, text, before } = run(bad);
    expect(r.status, JSON.stringify(bad)).toBe(1);
    expect(r.stderr).not.toBe("");
    expect(text, JSON.stringify(bad)).toBe(before);
  }
});

test("guide notes are marked by number", () => {
  const guide = (c: string) => ({ c: "MATT 6", from: 9, to: 10, ms: "zogr", text: `Which word calls? ${c}`, status: "draft" });
  const body = { ...chapter(), guide: [guide("one"), { ...guide("two"), from: 11, to: 12 }] };
  const dir = tmpDir({
    "03.json": JSON.stringify(body, null, 1),
    "verdicts.json": JSON.stringify({ date: "2027-01-04", pass: { "guide:2": ["Ref A"] }, fail: { "guide:1": "its task has no answer" } }),
  });
  const r = spawnSync(process.execPath, [SCRIPT, "03.json", "verdicts.json"], { cwd: dir, encoding: "utf8" });
  expect(r.status, r.stderr).toBe(0);
  const out = JSON.parse(readFileSync(join(dir, "03.json"), "utf8"));
  expect(out.guide[0]).toEqual(body.guide[0]);
  expect(out.guide[1].status).toBe("ai-checked");
  expect(out.guide[1].checked).toEqual({ by: "ai", refs: ["Ref A"], date: "2027-01-04", hash: fingerprint(body.guide[1]) });
  expect(r.stdout).toContain("guide:2");
  // there is no third note
  const none = tmpDir({ "03.json": JSON.stringify(body), "verdicts.json": JSON.stringify({ date: "2027-01-04", pass: { "guide:3": ["Ref A"] } }) });
  expect(spawnSync(process.execPath, [SCRIPT, "03.json", "verdicts.json"], { cwd: none, encoding: "utf8" }).status).toBe(1);
});

test("meanings are marked by lemma id", () => {
  const FATHER = "L18ab257755";
  const file = { schema: 1, words: { [FATHER]: { short: "father", status: "draft" }, Lab8811847c: { short: "lord", status: "draft" } } };
  const dir = tmpDir({ "meanings.json": JSON.stringify(file, null, 1), "verdicts.json": JSON.stringify({ date: "2027-01-04", pass: { [FATHER]: ["Ref A"] }, fail: { Lab8811847c: "too narrow" } }) });
  const r = spawnSync(process.execPath, [SCRIPT, "meanings.json", "verdicts.json"], { cwd: dir, encoding: "utf8" });
  expect(r.status, r.stderr).toBe(0);
  const body = JSON.parse(readFileSync(join(dir, "meanings.json"), "utf8"));
  expect(body.words[FATHER].status).toBe("ai-checked");
  expect(body.words[FATHER].checked).toEqual({ by: "ai", refs: ["Ref A"], date: "2027-01-04", hash: fingerprint({ short: "father" }) });
  expect(body.words.Lab8811847c).toEqual(file.words.Lab8811847c);
  // an unknown lemma is refused, and nothing is written
  const bad = tmpDir({ "meanings.json": JSON.stringify(file), "verdicts.json": JSON.stringify({ date: "2027-01-04", pass: { L0000000000: ["Ref A"] } }) });
  const refused = spawnSync(process.execPath, [SCRIPT, "meanings.json", "verdicts.json"], { cwd: bad, encoding: "utf8" });
  expect(refused.status).toBe(1);
  expect(refused.stderr).toContain("L0000000000");
  expect(readFileSync(join(bad, "meanings.json"), "utf8")).toBe(JSON.stringify(file));
});

test("story sections are marked by id", () => {
  const section = (id: string) => ({ id, h: `Heading ${id}`, blocks: [{ p: "What it will cover." }], status: "draft" });
  const file = { schema: 1, title: "The story of the language", sections: [section("mission"), section("sounds")] };
  const dir = tmpDir({ "story.json": JSON.stringify(file, null, 1), "verdicts.json": JSON.stringify({ date: "2027-01-04", pass: { sounds: ["Ref A"] }, fail: { mission: "takes a side" } }) });
  const r = spawnSync(process.execPath, [SCRIPT, "story.json", "verdicts.json"], { cwd: dir, encoding: "utf8" });
  expect(r.status, r.stderr).toBe(0);
  const body = JSON.parse(readFileSync(join(dir, "story.json"), "utf8"));
  expect(body.sections[1].status).toBe("ai-checked");
  expect(body.sections[1].checked).toEqual({ by: "ai", refs: ["Ref A"], date: "2027-01-04", hash: fingerprint(file.sections[1]) });
  expect(body.sections[0]).toEqual(file.sections[0]);
  expect(r.stdout).toContain("sounds");
  // an unknown section is refused, and nothing is written
  const bad = tmpDir({ "story.json": JSON.stringify(file), "verdicts.json": JSON.stringify({ date: "2027-01-04", pass: { today: ["Ref A"] } }) });
  const refused = spawnSync(process.execPath, [SCRIPT, "story.json", "verdicts.json"], { cwd: bad, encoding: "utf8" });
  expect(refused.status).toBe(1);
  expect(refused.stderr).toContain("today");
  expect(readFileSync(join(bad, "story.json"), "utf8")).toBe(JSON.stringify(file));
});

test("units of today's words are marked by their first verse, with their fingerprint", () => {
  const unit = (n: number) => ({
    pairs: [{ o: ["zogr:1"], n: [`MATT.6.${n}:1`], t: "sound" }],
    tags: { [`MATT.6.${n}:1`]: { l: "L18ab257755", p: "Nb", m: "-s---mv--i" } },
    status: "draft",
  });
  const file = { schema: 1, chapter: "MATT 6", units: { "MATT 6.9": unit(9), "MATT 6.10": unit(10) } };
  const dir = tmpDir({ "6.json": JSON.stringify(file, null, 1), "verdicts.json": JSON.stringify({ date: "2027-01-04", pass: { "MATT 6.9": ["Ref A"] }, fail: { "MATT 6.10": "the tag names the wrong word" } }) });
  const r = spawnSync(process.execPath, [SCRIPT, "6.json", "verdicts.json"], { cwd: dir, encoding: "utf8" });
  expect(r.status, r.stderr).toBe(0);
  const body = JSON.parse(readFileSync(join(dir, "6.json"), "utf8"));
  expect(body.units["MATT 6.9"].status).toBe("ai-checked");
  expect(body.units["MATT 6.9"].checked).toEqual({ by: "ai", refs: ["Ref A"], date: "2027-01-04", hash: fingerprint(file.units["MATT 6.9"]) });
  // the same hash the pipeline computes for the same unit (pipeline/tests/test_today.py holds the other half)
  expect(body.units["MATT 6.9"].checked.hash).toBe("6ab1cf5c4c03deb3");
  expect(body.units["MATT 6.10"]).toEqual(file.units["MATT 6.10"]);
  expect(body.chapter).toBe("MATT 6");
  expect(r.stdout).toContain("MATT 6.9");
  // a verse that starts no unit of the file is refused, and nothing is written
  const bad = tmpDir({ "6.json": JSON.stringify(file), "verdicts.json": JSON.stringify({ date: "2027-01-04", pass: { "MATT 6.11": ["Ref A"] } }) });
  const refused = spawnSync(process.execPath, [SCRIPT, "6.json", "verdicts.json"], { cwd: bad, encoding: "utf8" });
  expect(refused.status).toBe(1);
  expect(refused.stderr).toContain("MATT 6.11");
  expect(readFileSync(join(bad, "6.json"), "utf8")).toBe(JSON.stringify(file));
});

test("differences are marked by verse and number, common notes by id", () => {
  const item = (n: number, more: object = {}) => ({ n: [`MATT.6.9:${n}`], o: [`zogr:${n}`], t: "sound", text: `Change ${n}.`, story: "sounds", status: "draft", ...more });
  const file = { schema: 1, chapter: "MATT 6", verses: { "MATT 6.9": [item(1), item(2), { n: ["MATT.6.9:3"], o: ["zogr:3"], is: "accents", status: "draft" }], "MATT 6.10": [item(4)] } };
  const common = { schema: 1, notes: { accents: { t: "marks", text: "Accents came later.", story: "marks", status: "draft" }, other: { t: "forms", text: "Endings.", story: "marks", status: "draft" } } };
  const dir = tmpDir({
    "6.json": JSON.stringify(file, null, 1),
    "common.json": JSON.stringify(common, null, 1),
    "v1.json": JSON.stringify({ date: "2027-01-04", pass: { "MATT 6.9 #2": ["Ref A"], "MATT 6.9 #3": ["Ref B"], "MATT 6.10 #1": ["Ref C"] }, fail: { "MATT 6.9 #1": "the type is wrong" } }),
    "v2.json": JSON.stringify({ date: "2027-01-05", pass: { "common:accents": ["Ref D"] }, fail: { "common:other": "no" } }),
  });
  const r = spawnSync(process.execPath, [SCRIPT, "6.json", "v1.json"], { cwd: dir, encoding: "utf8" });
  expect(r.status, r.stderr).toBe(0);
  const body = JSON.parse(readFileSync(join(dir, "6.json"), "utf8"));
  const items = body.verses["MATT 6.9"];
  expect(items[0]).toEqual(file.verses["MATT 6.9"][0]);
  expect(items[1].status).toBe("ai-checked");
  expect(items[1].checked).toEqual({ by: "ai", refs: ["Ref A"], date: "2027-01-04", hash: fingerprint(file.verses["MATT 6.9"][1]) });
  // an item with a common note has its own record: the hash is of the item, which holds the note's id
  expect(items[2].checked).toEqual({ by: "ai", refs: ["Ref B"], date: "2027-01-04", hash: fingerprint(file.verses["MATT 6.9"][2]) });
  expect(body.verses["MATT 6.10"][0].checked.hash).toBe(fingerprint(file.verses["MATT 6.10"][0]));
  expect(r.stdout).toContain("MATT 6.9 #2");
  const c = spawnSync(process.execPath, [SCRIPT, "common.json", "v2.json"], { cwd: dir, encoding: "utf8" });
  expect(c.status, c.stderr).toBe(0);
  const notes = JSON.parse(readFileSync(join(dir, "common.json"), "utf8")).notes;
  expect(notes.accents.status).toBe("ai-checked");
  expect(notes.accents.checked).toEqual({ by: "ai", refs: ["Ref D"], date: "2027-01-05", hash: fingerprint(common.notes.accents) });
  expect(notes.other).toEqual(common.notes.other);
  // an item no verse holds, a number past the end, and a note no file holds are refused, and nothing is written
  for (const [name, pass, was] of [
    ["6.json", "MATT 6.9 #4", file],
    ["6.json", "MATT 6.11 #1", file],
    ["6.json", "MATT 6.9 #0", file],
    ["common.json", "common:nowhere", common],
    ["common.json", "accents", common],
  ] as const) {
    const bad = tmpDir({ [name]: JSON.stringify(was), "v.json": JSON.stringify({ date: "2027-01-04", pass: { [pass]: ["Ref A"] } }) });
    const refused = spawnSync(process.execPath, [SCRIPT, name, "v.json"], { cwd: bad, encoding: "utf8" });
    expect(refused.status, pass).toBe(1);
    expect(refused.stderr).toContain(pass);
    expect(readFileSync(join(bad, name), "utf8")).toBe(JSON.stringify(was));
  }
});
