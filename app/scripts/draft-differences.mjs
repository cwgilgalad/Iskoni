// Drafts the differences that follow a rule, for a chapter's verses that have none yet: most pairs of a verse differ by
// changes that a shared note already tells (content/differences/common.json), and here each such change is a rule with
// its note. The drafts are only drafts: a person or the second AI checks each, as any other (docs/checking/ai-check.md).
// A pair no rule explains, or that two sets of notes explain equally well, is left for a writer and printed.
// It never touches a verse the file has, so a second run changes nothing.
// Usage: node scripts/draft-differences.mjs "LUKE 15" 11 16
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { markKey } from "../src/lib/fold.ts";

/**
 * The changes, each by name: where in the old form it begins, and what today's text has there. The forms are compared by
 * their letters (`markKey`), so accents, breathings and letters that look alike are always evened out: оу, ꙋ and ѹ are
 * у here, ꙑ is ы, ѿ is от, and і is и. A space parts two old words that are one today, and ̾ is today's sign for a ъ
 * that isn't said.
 */
const START = "(?<=^| )";
const END = "(?= |$)";
/** The end of a word that has a note of its own for its last ъ or ь. */
const TOLD = `(?<!(?:^| )(?:ест|сѫт)|быст)`;
const change = ([name, at, to]) => ({ name, at: new RegExp(at, "y"), to });
const CHANGES = [
  // One word, or one stem.
  ["ot", `${START}отъ${END}`, ["от"]],
  ["est", `${START}естъ${END}`, ["есть"]],
  ["sut", `${START}сѫтъ${END}`, ["суть"]],
  ["byst", `быстъ${END}`, ["бысть"]],
  ["bys", `${START}быс${END}`, ["бысть"]],
  ["where", `${START}къде${END}`, ["гдѣ"]],
  ["every", `${START}вьсѣк`, ["всѧк"]],
  ["vsya", `${START}вьсѣ${END}`, ["всѧ"]],
  ["human", `${START}чловѣ`, ["человѣ"]],
  ["tsar", `${START}цѣсар`, ["цар"]],
  ["brother", `${START}братр`, ["брат"]],
  ["angel", `${START}анꙉел`, ["ангел", "аггел"]],
  ["jesus", `${START}исус`, ["иисус"]],
  ["ide", `${START}иде(?=же)`, ["идѣ"]],
  ["already", `${START}юже${END}`, ["уже"]],
  ["prii", `${START}при(?=[дт])`, ["прии"]],
  ["izy", `(?<=${START}(?:из|въз|раз|об))и`, ["ы"]],
  ["parents", `${START}родителѣ${END}`, ["родителѧ"]],
  ["clay", `${START}брьнье${END}`, ["брение"]],
  ["isee", `${START}виждѫ${END}`, ["вижу"]],
  ["here", `${START}с[ъь]де${END}`, ["здѣ"]],
  ["martha", `${START}маръ?т`, ["марѳ"]],
  ["maria", `(?<=${START}мари)ꙗ${END}`, ["а"]],
  ["john", `${START}иоан(?!н)`, ["иоанн"]],
  ["jacob", `${START}иꙗ(?=ков)`, ["иа"]],
  ["ofjews", `${START}июдеи${END}`, ["иудеи"]],
  ["witness", `(?<=${START}съ)вѣ(?=дѣтел)`, ["ви"]],
  ["sabbath", `${START}собот`, ["суббот"]],
  ["other", `${START}другы${END}`, ["другии"]],
  ["vo", `(?<=${START}в)ь(?=[^ ])`, ["о"]], // the scribes' вь- for въ-: with ь lost, it is told by "jers"
  ["aat", "аа(?=т)", ["ае"]],
  ["yatya", `(?<=[лнр])ѣ(?=[^ ])`, ["ѧ"]],
  // One ending.
  ["aago", `аа(?=го${END})`, ["а"]],
  ["vem", `${START}вѣмь${END}`, ["вѣмъ"]],
  ["instr", `(?<!а|${START}(?:по)?вѣ)мь${END}`, ["мъ"]], // not имамь or вѣмь, which are verbs
  ["cy", `(?<!${START}рь)ци${END}`, ["цы"]], // not рьци, "say"
  ["ki", `(?<=[гкх])ы${END}`, ["и"]],
  ["sha", `(?<=ш)ѧ${END}`, ["а"]],
  // A letter or two, anywhere.
  ["pre", `(?<=(?:^| )пр)ѣ`, ["е"]],
  ["yat", `(?<!(?:^| )пр)ѣ`, ["е"]],
  ["ya", `(?<=[^ ])ꙗ`, ["ѧ"]],
  ["shta", "шт", ["щ"]],
  ["liquid", "ръ|рь", ["ер", "ор"]],
  ["liquid", "лъ|ль", ["ел", "ол"]],
  ["jers", `(?<=[^ ])ъ(?=[^ ])`, ["", "о"]],
  ["jers", `(?<=[^ ])ь(?=[^ ])`, ["", "е"]],
  ["jers", `(?<=${START}в[ъь]скр)ъ`, ["е"]], // the scribes' ъ for ь, in "rise again"
  ["jers", `(?<=${START}(?:в|с|к|н))ъ${END}`, ["о"]],
  ["nasals", "ѫ", ["у"]],
  ["nasals", "ѭ", ["ю"]],
  ["nasals", "ѩ", ["ѧ"]],
  ["nasals", `${START}ѩ`, ["ꙗ"]],
  ["hush", `(?<=[жчшщ])ѧ(?=[^ ])`, ["а"]],
  ["tsu", "(?<=ц)ю", ["у"]],
  ["dz", "ѕ", ["з"]],
  ["ye", "ѥ", ["е"]],
  ["yerok", "ъ", ["̾"]],
  ["swap", `${TOLD}ъ`, ["ь"]],
  ["swap", `(?<!м)ь`, ["ъ"]],
  // Two words, one today: сѧ, "oneself", with its verb, and others.
  ["tsia", `(?<=т)ъ (?=сѧ$)`, [""]],
  ["sia", ` (?=сѧ$)`, [""]],
  ["joined", ` (?!сѧ$)`, [""]],
  ["jers", `ъ(?= )(?<!тъ(?= сѧ$))`, [""]], // -тъ сѧ is told by "tsia"
].map(change);

/** The changes that make another form of the word, and so count only for a pair a writer has typed "forms". */
const FORMS = [
  ["him", `${START}и${END}`, ["его"]],
  ["toi", `${START}тъ${END}`, ["тои"]],
  ["sei", `${START}сь${END}`, ["сеи"]],
  ["siya", `${START}си${END}`, ["сиѧ"]],
  ["imperfect", "[ѣꙗа]а(?=[шх])", ["ѧ", "а", "ѣ"]],
  ["long", `ы${END}`, ["ыи"]],
  ["ago", `(?<=[^ ])ого${END}`, ["аго"]],
].map(change);
const FORM_NAMES = new Set(FORMS.map((c) => c.name));

/**
 * The shared notes, in the order a difference names them, with the changes each one tells and those it tells as well
 * when they are there. The first note named gives the difference its type, so the notes on marks alone come last.
 */
const NOTES = [
  ...[...FORM_NAMES].map((name) => [name]),
  ["ot"], ["est"], ["sut"], ["byst"], ["bys"], ["where"], ["every"], ["vsya"], ["human"], ["tsar"], ["brother"], ["angel"], ["jesus"], ["ide"], ["already"], ["prii"], ["izy"], ["parents"], ["clay"], ["isee"], ["here"], ["martha"], ["maria"], ["john"], ["jacob"], ["ofjews"], ["witness"], ["vo"], ["aago"], ["yatya"], ["aat"],
  ["tsia", ["tsia"], ["nasals", "hush"]],
  ["tsy", ["cy", "jers"]],
  ["tsyend", ["cy"]],
  ["jersnasals", ["jers", "nasals"]],
  ["jers"], ["nasals"], ["liquid"], ["pre"], ["yat"], ["ya"], ["shta"], ["hush"], ["tsu"], ["dz"], ["ye"], ["swap"], ["sabbath"], ["other"], ["vem"], ["instr"], ["ki"], ["sha"],
  ["joined"], ["yerok"], ["sia"],
].map(([id, tells = [id], also = []]) => ({ id, tells, all: [...tells, ...also] }));

const MOST = 3;
const letters = (form) => form.split(" ").map((w) => w.split("̾").map(markKey).join("̾")).join(" ");
/** The kamora, and the breathing of a vowel that begins a word. */
const KAMORA = /̑/;
const BREATHING = /҆/;

/** Every set of these changes that turns the old letters into today's, each as its names. */
function derivations(old, today, able) {
  const found = new Map();
  const step = (i, out, used) => {
    if (!today.startsWith(out)) return;
    if (i === old.length) {
      if (out === today) found.set([...used].sort().join(), used);
      return;
    }
    step(i + 1, out + old[i], used);
    for (const { name, at, to } of able) {
      at.lastIndex = i;
      const m = at.exec(old);
      if (m) for (const t of to) step(i + m[0].length, out + t, new Set(used).add(name));
    }
  };
  step(0, "", new Set());
  return [...found.values()];
}

/** The sets of at most `MOST` notes that tell exactly these changes, each with how many changes it tells twice. */
function covers(changes) {
  const able = NOTES.filter((n) => n.tells.every((c) => changes.has(c)));
  const sets = [];
  const add = (from, ids, told) => {
    if ([...changes].every((c) => told.includes(c))) sets.push({ ids, twice: told.length - new Set(told).size });
    else if (ids.length < MOST) for (let i = from; i < able.length; i++) add(i + 1, [...ids, able[i].id], [...told, ...able[i].all.filter((c) => changes.has(c))]);
  };
  add(0, [], []);
  return sets;
}

export function explain(old, today, kind = "sound") {
  const a = letters(old);
  const b = letters(today.e ?? today.f);
  if (!a || !b) return undefined;
  if (a === b) {
    if (kind === "forms") return undefined;
    if (/^симон/.test(a)) return ["simon"];
    // The kamora tells which form it is; its first note tells of the breathing too, which a word that begins with a vowel has.
    if (KAMORA.test((today.e ?? today.f).normalize("NFD"))) return [BREATHING.test((today.e ?? today.f).normalize("NFD")) ? "kamora" : "hat"];
    return [today.e ? "titlo" : "accents"];
  }
  const found = kind === "forms" ? derivations(a, b, [...FORMS, ...CHANGES]).filter((used) => [...used].some((c) => FORM_NAMES.has(c))) : derivations(a, b, CHANGES);
  const sets = found.flatMap(covers).sort((x, y) => x.ids.length - y.ids.length || x.twice - y.twice);
  const [best, next] = sets;
  if (!best || (next && next.ids.length === best.ids.length && next.twice === best.twice)) return undefined;
  return best.ids;
}

export function draftVerse(pairs, old, today) {
  const items = new Map();
  const left = [];
  for (const p of pairs) {
    if (p.t === "same") continue;
    const words = p.n.map(today);
    const notes = p.t === "words" || p.t === "text"
      ? undefined
      : explain(p.o.map(old).join(" "), { f: words.map((w) => w.f).join(" "), ...(words.some((w) => w.e) && { e: words.map((w) => w.e ?? w.f).join(" ") }) }, p.t === "forms" ? "forms" : "sound");
    if (!notes) {
      left.push(p);
      continue;
    }
    const key = notes.join();
    if (!items.has(key)) items.set(key, { n: [], o: [], is: notes.length > 1 ? notes : notes[0], status: "draft" });
    items.get(key).n.push(...p.n);
    items.get(key).o.push(...p.o);
  }
  const accents = items.get("accents");
  return { items: [...(accents ? [accents] : []), ...[...items.values()].filter((it) => it !== accents)], left };
}

const verseOf = (ref) => Number(ref.split(".").at(-1));

export function draftFile(file, chapter, units, old, today, notes, from, to) {
  const verses = { ...file?.verses };
  const added = [];
  const left = [];
  for (const u of units) {
    const verse = u.refs[0];
    if (verses[verse] || verseOf(verse) < from || verseOf(verse) > to) continue;
    const draft = draftVerse(u.pairs, old, today);
    const missing = (it) => [it.is].flat().filter((id) => !notes.includes(id));
    const ready = draft.items.filter((it) => !missing(it).length);
    const waiting = new Map(draft.items.filter((it) => missing(it).length).flatMap((it) => [...it.n, ...it.o].map((id) => [id, missing(it)])));
    for (const pair of u.pairs) {
      if (draft.left.includes(pair)) left.push({ verse, pair, missing: [] });
      else if (waiting.has(pair.n[0])) left.push({ verse, pair, missing: waiting.get(pair.n[0]) });
    }
    if (!ready.length) continue;
    verses[verse] = ready;
    added.push(verse);
  }
  const inOrder = Object.entries(verses).sort(([a], [b]) => verseOf(a) - verseOf(b));
  return { file: { schema: 1, ...file, chapter, verses: Object.fromEntries(inOrder) }, added, left };
}

const GOSPELS = ["MATT", "MARK", "LUKE", "JOHN"];

export function withChapter(chapters, chapter) {
  const place = (c) => GOSPELS.indexOf(c.split(" ")[0]) * 1000 + Number(c.split(" ")[1]);
  return [...new Set([...chapters, chapter])].sort((a, b) => place(a) - place(b));
}

function main([chapter, first, last]) {
  const from = Number(first);
  const to = Number(last);
  if (!/^[A-Z]+ [0-9]+$/.test(chapter ?? "") || !GOSPELS.includes(chapter.split(" ")[0]) || !(from >= 1 && to >= from)) {
    console.error('Usage: node scripts/draft-differences.mjs "LUKE 15" 11 16');
    return 1;
  }
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
  const read = (path) => JSON.parse(readFileSync(resolve(root, path), "utf8"));
  const write = (path, body) => writeFileSync(resolve(root, path), `${JSON.stringify(body, null, 2)}\n`);
  const name = `${chapter.replace(" ", "/")}.json`;
  const words = (list) => new Map(list.map((w) => [w.id, w]));
  const old = words(Object.values(read(`app/public/data/treebank/old/${name}`).manuscripts).flat().flatMap((v) => v.w));
  const today = words(read(`app/public/data/ponomar/elis/${name}`).units.flatMap((u) => u.w));
  const { units } = read(`app/public/data/treebank/links/${name}`);
  const path = `content/differences/${name}`;
  const { file, added, left } = draftFile(
    existsSync(resolve(root, path)) ? read(path) : undefined,
    chapter,
    units,
    (id) => old.get(id).rd,
    (id) => today.get(id),
    Object.keys(read("content/differences/common.json").notes),
    from,
    to,
  );
  if (added.length) {
    mkdirSync(dirname(resolve(root, path)), { recursive: true });
    write(path, file);
    const index = read("content/differences/index.json");
    write("content/differences/index.json", { ...index, chapters: withChapter(index.chapters, chapter) });
  }
  for (const { verse, pair, missing } of left) {
    const forms = `${pair.o.map((id) => old.get(id).rd).join(" ") || "–"} → ${pair.n.map((id) => today.get(id).f).join(" ") || "–"}`;
    console.log(`${verse}  ${pair.t}  ${forms}  [${pair.o.join(" ")} | ${pair.n.join(" ")}]${missing.length ? `  needs the note ${missing.join(", ")}` : ""}`);
  }
  console.log(`${added.length} verses drafted in ${path}, ${left.length} pairs left to write`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main(process.argv.slice(2));
