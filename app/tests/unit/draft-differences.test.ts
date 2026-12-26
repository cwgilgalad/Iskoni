// scripts/draft-differences.mjs: it drafts the differences that follow a rule, naming the shared notes that tell them,
// and leaves every other pair for a writer.
import { spawnSync } from "node:child_process";
import { describe, expect, test } from "vitest";
import type { Pair } from "../../src/lib/course-check";
import { commonIds } from "../../src/lib/differences";
import type { DifferenceItem, DifferencesChapter, LinksChapter } from "../../src/lib/types";
import { draftFile, draftVerse, explain, withChapter } from "../../scripts/draft-differences.mjs";
import type { TodayForm } from "../../scripts/draft-differences.mjs";
import { checkData, contentFiles, realNeed } from "./check-data";
import { hasData } from "./helpers";

describe("explain names the fewest shared notes that turn the old form into today's", () => {
  test.each<[string, string, string[] | undefined]>([
    ["доухомь", "дꙋ́хомъ", ["instr"]],
    ["соботѣ", "сꙋббѡ́тѣ", ["sabbath"]],
    ["въскръснѫти", "воскреснꙋ́ти", ["jersnasals"]],
    ["дроугꙑ", "дрꙋгі́й", ["other"]],
    ["вѣмь", "вѣ́мъ", ["vem"]], // a verb: `instr` is for nouns
    ["имамь", "и҆́мамъ", undefined],
    ["рьци", "рцы̀", undefined], // "say", where `tsy` is for plurals
    ["нъ", "но", ["jers"]],
    ["сътвори", "сотворѝ", ["jers"]],
    ["бѫдѫтъ", "бꙋ́дꙋтъ", ["nasals"]],
    ["притъчѫ", "при́тчꙋ", ["jersnasals"]], // Stage 1's note for these two together
    ["просвѣштаетъ", "просвѣща́етъ", ["shta"]],
    ["бꙑстъ", "бы́сть", ["byst"]],
    ["хлѣбъ", "ри́за", undefined],
    // Only the marks differ, or letters that look or sound alike.
    ["како", "ка́кѡ", ["accents"]],
    ["симонъ", "сі́мѡнъ", ["simon"]],
    ["молите сѧ", "моли́тесѧ", ["sia"]],
    // One note for one word, or for one ending.
    ["отъ", "ѿ", ["ot"]],
    ["естъ", "є҆́сть", ["est"]],
    ["сѫтъ", "сꙋ́ть", ["sut"]],
    ["къде", "гдѣ̀", ["where"]],
    ["придетъ", "прїи́детъ", ["prii"]],
    ["вьсѣкого", "всѧ́кого", ["every"]],
    ["вьсѣ", "всѧ̑", ["vsya"]],
    ["родителѣ", "роди́тели", undefined],
    ["родителѣ", "роди́телѧ", ["parents"]],
    ["брьнье", "бре́нїе", ["clay"]],
    ["виждѫ", "ви́жꙋ", ["isee"]],
    ["послоушаатъ", "послꙋ́шаетъ", ["aat"]],
    ["марта", "ма́рѳа", ["martha"]],
    ["маръта", "ма́рѳа", ["martha"]],
    ["мартѫ", "ма́рѳꙋ", ["martha", "nasals"]],
    ["сьде", "здѣ̀", ["here"]],
    ["съде", "здѣ̀", ["here"]],
    ["вьзведе", "возведѐ", ["vo"]],
    ["вьскрьснетъ", "воскре́снетъ", ["vo", "jers"]],
    ["вьскрѣшение", "воскреше́нїе", ["vo", "yat"]],
    ["вьселити", "всели́ти", ["jers"]],
    ["съказаатъ сѧ", "сказа́етсѧ", ["aat", "tsia", "jers"]],
    ["дльгꙑ", "до́лги", ["liquid", "ki"]],
    ["врѣмѧ", "вре́мѧ", ["yat"]],
    ["прѣжде", "пре́жде", ["pre"]],
    ["нѣстъ", "нѣ́сть", ["swap"]],
    ["вь", "въ", ["swap"]],
    ["ноѕѣ", "но́зѣ", ["dz"]],
    ["оученици", "ᲂу҆ченицы̀", ["tsyend"]], // with no short vowel lost, which `tsy` tells too
    ["жрьци", "жрцы̀", ["tsy"]],
    ["надъ", "над̾", ["yerok"]],
    ["идеже", "и҆дѣ́же", ["ide"]],
    ["юже", "ᲂу҆жѐ", ["already"]],
    ["бꙑс", "бы́сть", ["bys"]],
    ["иоанъ", "і҆ѡа́ннъ", ["john"]],
    ["иоана", "і҆ѡа́нна", ["john"]],
    ["съвѣдѣтельство", "свидѣ́тельство", ["witness", "jers"]],
    ["иꙗковъ", "і҆а́кѡвъ", ["jacob"]],
    ["иꙗковль", "і҆а́кѡвль", ["jacob"]],
    ["июдеи", "і҆ꙋдє́й", ["ofjews"]], // "of the Jews"
    ["июдеѭ", "і҆ꙋде́ю", undefined], // Judea, which that note doesn't speak of
    ["мариꙗ", "марі́а", ["maria"]],
    ["посълавъшааго", "посла́вшагѡ", ["aago", "jers"]],
    ["стоѩштааго", "стоѧ́щагѡ", ["aago", "nasals", "shta"]],
    ["самарѣнъ", "самарѧ́нъ", ["yatya"]],
    ["кланѣти сѧ", "кла́нѧтисѧ", ["yatya", "sia"]],
    ["кланѣатъ сѧ", "кла́нѧетсѧ", undefined], // `aat` tells of -аатъ alone
    ["лазарѣ", "ла́зарѧ", undefined], // an ending: the word's case, not only its letter
    ["изиде", "и҆зы́де", ["izy"]],
    ["иѥроусалимъ", "і҆ерусали́мъ", ["ye"]],
    ["ѩже", "ꙗ҆̀же", ["nasals"]],
    ["чѧсть", "ча́сть", ["hush"]],
    ["отьцю", "ѻ҆тцꙋ̀", ["jers", "tsu"]],
    // The kamora has two notes: one for a word that begins with a vowel, and so has a breathing too.
    ["оученикъ", "ᲂу҆чени̑къ", ["kamora"]],
    ["ризꙑ", "ри̑зы", ["hat"]],
    // Two or three changes in one word, a note for each, in the notes' own order.
    ["съмръть", "сме́рть", ["jers", "liquid"]],
    ["нарекѫтъ сѧ", "нарекꙋ́тсѧ", ["tsia"]],
    ["боѭ сѧ", "бою́сѧ", ["nasals", "sia"]],
    ["прѣдъ", "пред̾", ["pre", "yerok"]],
    ["мъноѕи", "мно́зи", ["jers", "dz"]],
    ["родилъ сѧ", "роди́лсѧ", ["jers", "sia"]],
    ["въ коупѣ", "вкꙋ́пѣ", ["jers", "joined"]],
    ["отъ кѫдоу", "ѿкꙋ́дꙋ", ["jersnasals", "joined"]],
    ["въздаѭштемь", "воздаю́щемъ", ["jersnasals", "shta", "instr"]],
    // A final jer is lost nowhere but in the words that note names, and a vowel at the end is another form.
    ["новъ", "но́во", undefined],
    ["", "но", undefined],
    // Another form of the word is no sound change, even where a note tells it.
    ["тъ", "то́й", undefined],
    ["желааше", "жела́ше", undefined],
  ])("%s → %s", (o, f, notes) => expect(explain(o, { f })).toEqual(notes));

  test.each<[string, string, string[] | undefined]>([
    ["и", "є҆го̀", ["him"]],
    ["тъ", "то́й", ["toi"]],
    ["сь", "се́й", ["sei"]],
    ["си", "сїѧ̑", ["siya"]],
    ["желааше", "жела́ше", ["imperfect"]],
    ["сѣдѣаше", "сѣдѧ́ше", ["imperfect"]],
    ["даꙗше", "даѧ́ше", undefined], // its vowels are one already: only the letter differs, which is no other form
    ["ꙗдѣахѫ", "ꙗ҆дѧ́хꙋ", ["imperfect", "nasals"]],
    ["живꙑ", "живы́й", ["long"]],
    ["единого", "є҆ди́наго", ["ago"]],
    ["сѫтъ", "сꙋ́ть", undefined],
    ["хлѣби", "хлѣ́бы", undefined],
  ])("another form: %s → %s", (o, f, notes) => expect(explain(o, { f }, "forms")).toEqual(notes));

  test("a word under a titlo is compared as it is written out", () => {
    expect(explain("богъ", { f: "бг҃ъ", e: "бо́гъ" })).toEqual(["titlo"]);
    expect(explain("доухомь", { f: "дх҃омъ", e: "дꙋ́хомъ" })).toEqual(["instr"]);
    expect(explain("исоусъ", { f: "і҆и҃съ", e: "і҆исꙋ́съ" })).toEqual(["jesus"]);
    // Not written out: there is no telling what else differs.
    expect(explain("богъ", { f: "бг҃ъ" })).toBeUndefined();
  });
});

const pair = (t: Pair["t"], o: string[], n: string[]): Pair => ({ t, o, n, s: 1, by: "rule" });
const OLD: Record<string, string> = { o1: "бѫди", o2: "тако", o3: "сѫтъ", o4: "рѫка", o5: "глаголаше", o6: "и", o7: "хлѣбъ", o8: "свои", o9: "слава" };
const TODAY: Record<string, TodayForm> = {
  n1: { f: "бꙋ́ди" }, n2: { f: "та́кѡ" }, n3: { f: "сꙋ́ть" }, n4: { f: "рꙋка̀" }, n5: { f: "глаго́лаше" }, n6: { f: "и" }, n7: { f: "ри́за" }, n8: { f: "сво́й" }, n9: { f: "сла́ва" },
};
const old = (id: string) => OLD[id];
const today = (id: string) => TODAY[id];
const PAIRS = [
  pair("sound", ["o1"], ["n1"]),
  pair("marks", ["o2"], ["n2"]),
  pair("sound", ["o3"], ["n3"]),
  pair("sound", ["o4"], ["n4"]),
  pair("forms", ["o5"], ["n5"]),
  pair("same", ["o6"], ["n6"]),
  pair("words", ["o7"], ["n7"]),
  pair("text", [], ["n8"]),
  pair("marks", ["o9"], ["n9"]),
];

describe("draftVerse", () => {
  test("puts the pairs of one set of notes in one item, the accents first, and leaves the rest to a writer", () => {
    const { items, left } = draftVerse(PAIRS, old, today);
    expect(items).toEqual([
      { n: ["n2", "n9"], o: ["o2", "o9"], is: "accents", status: "draft" },
      { n: ["n1", "n4"], o: ["o1", "o4"], is: "nasals", status: "draft" },
      { n: ["n3"], o: ["o3"], is: "sut", status: "draft" },
    ]);
    // Another word or words on one side only are never a rule's, nor another form that no note on forms tells (n5).
    expect(left).toEqual([PAIRS[4], PAIRS[6], PAIRS[7]]);
  });

  test("names several notes as a list", () => {
    const { items } = draftVerse([pair("sound", ["o1"], ["n1"])], () => "съмръть", () => ({ f: "сме́рть" }));
    expect(items).toEqual([{ n: ["n1"], o: ["o1"], is: ["jers", "liquid"], status: "draft" }]);
  });
});

describe("draftFile", () => {
  const units: LinksChapter["units"] = [
    { refs: ["LUKE 15.11"], old: "zogr", pairs: [PAIRS[0], PAIRS[1]] },
    { refs: ["LUKE 15.12"], old: "zogr", pairs: [PAIRS[2], PAIRS[4]] },
    { refs: ["LUKE 15.13"], old: "zogr", pairs: [PAIRS[3]] },
  ];
  const notes = ["accents", "nasals", "sut"];
  const written = { n: ["n1"], o: ["o1"], t: "sound", text: "Ours.", story: "sounds", status: "draft" } as DifferenceItem;
  const file = (verses: DifferencesChapter["verses"]) => ({ schema: 1, chapter: "LUKE 15", verses }) as DifferencesChapter;

  test("drafts the verses the file lacks, in the chapter's order, and tells what is left", () => {
    const before = file({ "LUKE 15.13": [written] });
    const { file: after, added, left } = draftFile(before, "LUKE 15", units, old, today, notes, 11, 13);
    expect(Object.keys(after.verses)).toEqual(["LUKE 15.11", "LUKE 15.12", "LUKE 15.13"]);
    expect(after.verses["LUKE 15.13"]).toEqual([written]);
    expect(added).toEqual(["LUKE 15.11", "LUKE 15.12"]);
    expect(left).toEqual([{ verse: "LUKE 15.12", pair: PAIRS[4], missing: [] }]);
    expect(before.verses).toEqual({ "LUKE 15.13": [written] });
  });

  test("run twice, it changes nothing the second time", () => {
    const once = draftFile(undefined, "LUKE 15", units, old, today, notes, 11, 12).file;
    expect(once).toMatchObject({ schema: 1, chapter: "LUKE 15" });
    expect(Object.keys(once.verses)).toEqual(["LUKE 15.11", "LUKE 15.12"]);
    const twice = draftFile(once, "LUKE 15", units, old, today, notes, 11, 12);
    expect(twice).toEqual({ file: once, added: [], left: [] });
  });

  test("a note that isn't written yet leaves its pairs, and says which note they wait for", () => {
    const { file: after, left } = draftFile(undefined, "LUKE 15", units, old, today, ["accents"], 11, 11);
    expect(after.verses["LUKE 15.11"]).toEqual([{ n: ["n2"], o: ["o2"], is: "accents", status: "draft" }]);
    expect(left).toEqual([{ verse: "LUKE 15.11", pair: PAIRS[0], missing: ["nasals"] }]);
  });
});

test("a new chapter takes its place in the list of chapters", () => {
  expect(withChapter(["MATT 5", "LUKE 2", "LUKE 18", "JOHN 1"], "LUKE 11")).toEqual(["MATT 5", "LUKE 2", "LUKE 11", "LUKE 18", "JOHN 1"]);
  expect(withChapter(["MATT 5", "JOHN 1"], "JOHN 1")).toEqual(["MATT 5", "JOHN 1"]);
});

test("the command runs in Node itself, and says how it is used", () => {
  const { status, stderr } = spawnSync(process.execPath, ["scripts/draft-differences.mjs", "ACTS 1", "1", "2"], { encoding: "utf8" });
  expect(stderr).toContain('Usage: node scripts/draft-differences.mjs "LUKE 15" 11 16');
  expect(status).toBe(1);
});

/** Every differing pair of the verses that chapters `from` to `to` bring in, with its forms and the item that has it. */
function realPairs(from: number, to: number) {
  const d = checkData();
  const need = realNeed(to, d);
  const { differences } = contentFiles(need, d);
  return need.chapters.filter((c) => c.n >= from).flatMap((c) => c.units).flatMap(({ chapter, key }) => {
    const olds = new Map(Object.values(d.chapter(chapter)!.manuscripts).flat().flatMap((v) => v.w).map((w) => [w.id, w.rd]));
    const news = new Map(d.elis(chapter)!.units.flatMap((u) => u.w).map((w) => [w.id, w]));
    const items = differences[chapter]?.verses[key] ?? [];
    return d.links(chapter)!.units.find((u) => u.refs[0] === key)!.pairs.filter((p) => p.t !== "same").map((p) => {
      const words = [...draftWords(p, (id) => olds.get(id)!, (id) => news.get(id)!)];
      return { key, t: p.t, words: words.join(" → "), notes: ofPair(p, (id) => olds.get(id)!, (id) => news.get(id)!), item: items.find((it) => p.n.some((id) => it.n.includes(id)) || p.o.some((id) => it.o.includes(id))) };
    });
  });
}
const draftWords = (p: Pair, o: (id: string) => string, n: (id: string) => TodayForm) => [p.o.map(o).join(" "), p.n.map((id) => n(id).e ?? n(id).f).join(" ")];
/** The notes a draft of the pair alone names. */
function ofPair(p: Pair, o: (id: string) => string, n: (id: string) => TodayForm): string[] | undefined {
  const { items } = draftVerse([p], o, n);
  return items.length ? commonIds(items[0]) : undefined;
}

test.skipIf(!hasData)("it agrees with every checked difference of chapters 1–12", () => {
  const pairs = realPairs(1, 12).filter((p) => p.item && commonIds(p.item).length);
  expect(pairs.length).toBeGreaterThan(400);
  const disagreements = pairs.filter((p) => p.notes && !commonIds(p.item!).every((id) => p.notes!.includes(id)));
  expect(disagreements.map((p) => `${p.key}: ${p.words}: ${p.notes!.join("+")}, not ${commonIds(p.item!).join("+")}`)).toEqual([]);
});

test.skipIf(!hasData)("it drafts at least nine in ten of the sound changes of chapters 13–22", () => {
  const sound = realPairs(13, 22).filter((p) => p.t === "sound");
  expect(sound.length).toBeGreaterThan(500);
  const left = sound.filter((p) => !p.notes);
  expect(left.length / sound.length, left.map((p) => p.words).join(", ")).toBeLessThanOrEqual(0.1);
});
