# Iskoni Part III (Chapters 13–22) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Part III of the course, "verbs and the Gospel story": chapters 13–22 written, checked and open to learners, with today's words and the differences noted in all of their readings.

**Architecture:**
- Tasks 1–5 prepare the app: chapters open one at a time, the words learners have saved can't vanish, and the repetitive part of the difference notes is drafted by a tested tool.
- Tasks 6–15 write one chapter each. Every item is checked by the build and then by a second AI, as in chapters 1–12.
- After any of Tasks 6–15 the branch could be released, because a chapter opens only when everything in it has passed.

**Tech Stack:** as in Plans 1–4. Nothing new to install.

**Spec:** `docs/design/2026-12-11-iskoni-design.md`: "The course", "Reading", "Today's text, word by word", "Old and new", "Quality", and Stage 2 of "Stages". The content formats and the writing rules are in Plan 4, `2026-12-16-iskoni-course-content.md`, under "Formats" and "How content is written and checked". This plan calls that Plan 4 and doesn't repeat it.

**This is Plan 5, the first of four for Stage 2.** Stage 2 is too much for one plan, so it is split into parts that each work on their own:

| Plan | What it adds |
|---|---|
| **5 (this one)** | Part III: chapters 13–22, verbs and the Gospel story |
| 6 | Part IV: chapters 23–30, the Psalter and the final reading |
| 7 | Today's text matched in all the Gospels and the Psalter (Stage 2's 95% goal), and the church year |
| 8 | Search by grammar and by Greek, and checked meanings for the 1,500 commonest words |

## Decisions this plan makes (please check these)

1. **Chapters open one at a time.** Today the app treats chapters 1–12 as "Stage 1" and the rest as "Later". One number in the course outline, `open`, replaces that. It goes up by one each time a chapter passes.
2. **Every reading keeps the standard of chapters 1–12.** Each word of today's text is tagged and matched by hand, and every difference is explained. The readings are longer, so there is more than three times as much of this work as in all of Stage 1:

   | | Chapters 1–12 | Chapters 13–22 |
   |---|---|---|
   | Verses of today's text, new to the course | 63 | 209 |
   | Words to teach | 333 | 300 |
   | Word pairs that differ | about 800 | 2,790 |

3. **A tool drafts the repetitive differences.** Accents, titla and regular sound changes account for about two thirds of those 2,790 pairs. The tool drafts them from notes already written and checked. It must reproduce the checked work of chapters 1–12, and it leaves a pair to the writer when it isn't sure. The second AI still gives a verdict on every item.
4. **A difference may name two or three shared notes.** въздаѭ → воздаю̀ is two known changes in one word. In Stage 1 such words needed notes of their own.
5. **The words of a release may not vanish from a later one.** Learners' saved cards point to words by id. Nothing checks this today, so a corrected dictionary could silently lose someone's saved words. Every full build will compare itself with a tracked list of v1.0's ids.
6. **Two corrections to v1.0** come along, because Part III's readers would meet them: chapter 1 never teaches й, and 15 old reading forms are spelled with today's ы.
7. **Chapter 20 takes its supines from other readings.** John 11:1–45 has none. Learners have met облешть in Luke 24:29, chapter 18's reading, and will meet почрѣтъ and жѧтъ in John 4, chapter 21's.
8. **Search, the church year and a wider set of meanings wait** for Plans 7 and 8.

## Global Constraints

Every constraint of Plan 4 still holds: licenses, statuses, the review build, sources, accessibility, budgets, privacy and look. The ones that decide something in this plan:

- "A chapter ships only when everything in it has passed the checks."
- "A draft becomes AI-checked once the build has checked every Slavonic form and grammar label in it against the data, and a second AI has checked it against published grammars and dictionaries." Statuses are set only by `app/scripts/mark-checked.mjs`.
- "Reviewers record the reference they checked against, and never copy from copyrighted dictionaries."
- `content/` is CC BY-SA 4.0 and names data by id only. `data-src/treebank/today/` is CC BY-NC-SA 4.0. `scripts/check-licenses.mjs` enforces this.
- The first visit stays under 250 KB compressed, and everything offline under 15 MB (now 42.8 KB and 9.4 MB).
- Every screen passes axe for WCAG 2.1 AA in light and dark mode, and works at 320 pixels wide.
- No tracked file holds a person's name, a local path or a model's name.
- **Git:** commit to the local branch `claude/part-three`, made from tag `v1.0`. Pushing the branch, changing `main`, tagging, releasing, publishing the site and announcing each need the owner's yes.

## Review Focus

1. **A learner who finished chapter 12 comes back after an update.** They expect to be offered chapter 13. Task 1: `a learner who finished chapter 12 is offered chapter 13 once it opens`.
2. **A saved card whose word is gone from the new version.** People expect their saved words to survive an update. Task 2: `test_a_build_that_loses_a_released_id_fails`.
3. **The address of a chapter that is written but not open yet.** People expect "This chapter comes later.", not half a chapter. Task 1: `a chapter past the open ones says it comes later, though its file exists`.
4. **A difference with several shared notes, one of them a draft.** Readers must never see part of an explanation as if it were all of it. Task 3: `an item shows only when every note it names is shown`.
5. **A 45-verse reading on a phone.** People expect the whole reading, without sideways scrolling. Task 12, the first long one: `chapter 19's reading shows all 38 verses at 320 pixels`.

## File Structure

| File | Responsibility |
|---|---|
| `content/course/outline.json`, `pipeline/schemas/course-outline.schema.json` | `open` replaces each chapter's `stage` |
| `app/src/lib/course.ts` | `openThrough`, the one place that says which chapters are open |
| `app/src/lib/content-report.ts`, `app/scripts/check-course.mjs` | the report and the gate for the open chapters, or any range |
| `pipeline/src/iskoni_data/released.py`, `data-src/public/released-ids.json` | the ids of released words, and the check that none vanishes |
| `pipeline/schemas/differences.schema.json`, `app/src/lib/differences.ts`, `app/src/islands/Differences.tsx` | differences that name several shared notes |
| `app/scripts/draft-differences.mjs` (with `.d.mts`) | drafts differences by rule |
| `content/course/13.json` … `22.json`, `content/meanings.json` | the chapters and their words' meanings |
| `data-src/treebank/today/<BOOK>/<n>.json` | today's words of the readings: John 1, 4, 9, 11, 20; Luke 15, 24; Mark 16 |
| `content/differences/…` | their differences, new shared notes, and the index |

---

### Task 1: Chapters open one at a time

**Files:**
- Modify: `content/course/outline.json`, `pipeline/schemas/course-outline.schema.json`, `pipeline/src/iskoni_data/course.py`, `pipeline/src/iskoni_data/report.py`, `app/src/lib/types.gen.ts` (run `node scripts/types.mjs`)
- Modify: `app/src/lib/course.ts`, `app/src/lib/content-report.ts`, `app/src/islands/Course.tsx`, `app/src/islands/Chapter.tsx`, `app/scripts/check-course.mjs`, `README.md` (the report and the gate)
- Test: `pipeline/tests/test_course.py`, `app/tests/unit/course.test.ts`, `course-gate.test.ts`, `check-course.test.ts`, `course-files.test.ts`, `home.test.ts`, `app/tests/e2e/course.spec.ts`

**Interfaces:**
- Produces:
  - the outline's top-level `"open": 12`, an integer from 1 to the number of chapters. `stage` is gone from every chapter.
  - `openThrough(outline: CourseOutline, drafts: boolean = DRAFTS): number` in `course.ts`: `outline.open`, or the last chapter's number in the review build
  - `nextChapter(outline: CourseOutline, done: ChapterProgress[]): number | undefined`, unchanged in shape, over the open chapters
  - `courseNeed(outline, course, catalog, lexicon, links, through: number = outline.open): Need`, replacing `stageOneNeed`
  - `check-course.mjs --gate` covers chapters 1 to `open` and the story. `--gate 1-N` takes any N up to 30.
  - `load_outline(repo: Path) -> Outline`, where `Outline` has `open: int` and `chapters: tuple[OutlineChapter, ...]`. The pipeline's report says "open chapters" where it said "stage 1".

- [ ] **Step 1: Write the failing tests.**

```ts
// course.test.ts: `outline(open)` is the real outline with that `open`; `all` is every step done
test("a learner who finished chapter 12 is offered chapter 13 once it opens", () => {
  const done = Array.from({ length: 12 }, (_, i) => ({ n: i + 1, ...all }));
  expect(nextChapter(outline(12), done)).toBeUndefined();
  expect(nextChapter(outline(13), done)).toBe(13);
});
test("the review build opens every chapter", () => {
  expect(openThrough(outline(12), false)).toBe(12);
  expect(openThrough(outline(12), true)).toBe(30);
});
// check-course.test.ts
test("the gate takes any range the outline has", () => {
  expect(parseGate("1-22")).toEqual({ from: 1, to: 22 });
  expect(() => parseGate("1-31")).toThrow();
});
```

In `course.spec.ts`:
  - `a chapter past the open ones says it comes later, though its file exists`: serve chapter 12's file as `content/course/13.json`, open chapter 13, and expect "This chapter comes later." and no steps.
  - The test that lists "1–12 open and 13–30 later" reads `open` from the outline, so later tasks needn't change it.

In `course-gate.test.ts`, the counts of Stage 1 (12 chapters, 333 words, 63 units, 10 story sections) stay pinned, with `through` = 12.

- [ ] **Step 2:** Run `npx vitest run tests/unit/course.test.ts tests/unit/check-course.test.ts`. Expected: FAIL, `openThrough` isn't exported and `1-22` is refused.
- [ ] **Step 3: Implement.** Every `c.stage === 1` becomes `c.n <= openThrough(outline)`. The report's title says "chapters 1 to N".
- [ ] **Step 4:** Run `npx vitest run`, `npm run check`, `npx playwright test tests/e2e/course.spec.ts --project=chromium`, `pytest pipeline/tests/test_course.py`, and `node scripts/check-course.mjs --gate`. Expected: PASS, with the same counts as v1.0. `grep -rn "\.stage\b" app/src app/scripts pipeline/src` finds nothing.
- [ ] **Step 5:** Commit `feat(course): chapters open one at a time`.

### Task 2: Released words can't vanish

**Files:**
- Create: `pipeline/src/iskoni_data/released.py`, `data-src/public/released-ids.json`
- Modify: `pipeline/src/iskoni_data/cli.py`, `README.md` (the steps of a release)
- Test: `pipeline/tests/test_released.py`

**Interfaces:**
- Produces:
  - `released-ids.json`: `{"releases": ["v1.0"], "lemmas": [ids], "words": {"marianus": [[first, last], …], "zogr": …, "psal-sin": …, "elis": {"JOHN.1.10": 21}}}`. Manuscript ids are ranges of their numbers, and today's words are a count per verse. About 370 KB.
  - `pack(manifest: dict) -> dict` and `vanished(released: dict, manifest: dict) -> list[str]`, sorted
  - `iskoni-data released-ids v1.0` adds the last full build's ids to the file, keeping every id already there. It refuses a build of only some chapters.
  - Every full `iskoni-data build` adds `released <id> has vanished: learners' saved cards may use it` to its problems, one line per id, and so exits 1. A build with `--only` skips this check.

A migration in `id-migrations.json` doesn't excuse a released id, because the app doesn't move saved cards. If one ever has to change, that is when to build the moving.

- [ ] **Step 1: Write the failing tests.**

```python
def test_packing_keeps_every_id():
    m = {"only": None, "lemmas": ["La", "Lb"],
         "words": {"zogr": ["zogr:1", "zogr:2", "zogr:9"], "elis": ["JOHN.1.1:1", "JOHN.1.1:2"]}}
    assert pack(m)["words"] == {"zogr": [[1, 2], [9, 9]], "elis": {"JOHN.1.1": 2}}
    assert vanished(pack(m), m) == []

def test_a_build_that_loses_a_released_id_fails():
    m = {"only": None, "lemmas": ["La"], "words": {"zogr": ["zogr:1"], "elis": ["JOHN.1.1:1"]}}
    released = {"lemmas": ["La", "Lb"], "words": {"zogr": [[1, 2]], "elis": {"JOHN.1.1": 2}}}
    assert vanished(released, m) == ["JOHN.1.1:2", "Lb", "zogr:2"]
```

Also: a new release keeps the ids of the one before; `released-ids` refuses a manifest whose `only` isn't null; and `build --only "MATT 6"` reports nothing vanished.

- [ ] **Step 2:** Run `pytest pipeline/tests/test_released.py`. Expected: FAIL, no module `iskoni_data.released`.
- [ ] **Step 3: Implement**, then make the file with `iskoni-data build` and `iskoni-data released-ids v1.0`. Before Task 5 changes any data, check that this build's ids equal those of v1.0's own build.
- [ ] **Step 4:** Run the whole pipeline suite. Then add a made-up lemma id to `released-ids.json`, build, and see the build exit 1 and name it. Take it out again and build. Expected: 0 problems.
- [ ] **Step 5:** Commit `feat(data): a build fails if a released word's id has vanished`.

### Task 3: Differences that name several shared notes

**Files:**
- Modify: `pipeline/schemas/differences.schema.json`, `app/src/lib/types.gen.ts`, `app/src/lib/differences.ts`, `app/src/lib/course-check.ts` (`checkDifferences`, `checkCommon`), `app/src/lib/content-report.ts`, `app/src/islands/Differences.tsx`, `docs/checking/ai-check.md`
- Test: `app/tests/unit/differences.test.ts`, `course-check.test.ts`, `content-report.test.ts`, `app/tests/e2e/differences.spec.ts`

**Interfaces:**
- Produces:
  - an item's `is` is a common note's id, or a list of two or three different ids. Items with one id keep the plain string, so no existing check record changes.
  - `commonIds(item: DifferenceItem): string[]`, empty for an item with a text of its own
  - `ShownDifference` has `parts: { text: string; more?: string; story: string }[]` in place of `text`, `more` and `story`, and `is?: string[]`. Its `t` is the first part's type.
  - `reportIds` names every common note it uses.

- [ ] **Step 1: Write the failing tests** in `differences.test.ts`, with common notes `jers` (sound) and `titlo` (marks):

```ts
test("an item that names two notes shows both, and takes the first one's type", () => {
  const [d] = verseDifferences(file({ is: ["jers", "titlo"] }), common, KEY, false);
  expect(d.t).toBe("sound");
  expect(d.parts.map((p) => p.text)).toEqual([common.notes.jers.text, common.notes.titlo.text]);
  expect(reportIds("MATT 6", KEY, d).slice(2)).toEqual([COMMON_FILE, "common:jers", "common:titlo"]);
});
test("an item shows only when every note it names is shown", () => {
  const draft = { ...common, notes: { ...common.notes, titlo: { ...common.notes.titlo, status: "draft" as const } } };
  expect(verseDifferences(file({ is: ["jers", "titlo"] }), draft, KEY, false)).toEqual([]);
  expect(verseDifferences(file({ is: ["jers", "titlo"] }), draft, KEY, true)).toHaveLength(1);
});
```

Also: `checkDifferences` reports each named note that doesn't exist, and a rule-typed pair whose type isn't the first note's; `checkCommon` counts a note used only in a list as used; the report counts an item that names a draft note as a draft.

- [ ] **Step 2:** Run `npx vitest run tests/unit/differences.test.ts`. Expected: FAIL, `parts` is undefined.
- [ ] **Step 3: Implement.** The screen shows each part's text as its own paragraph, then one "More" button for all the parts that have more, then each different story link once. The checker's brief gains: "An item that names shared notes passes only if every change it names is in the pair, and the pair has no change it leaves out."
- [ ] **Step 4:** Run `npx vitest run`, `npm run check`, the bare gate, and `npx playwright test tests/e2e/differences.spec.ts --project=chromium`. Expected: PASS, with 473 differences still AI-checked.
- [ ] **Step 5:** Commit `feat(differences): one difference can name several shared notes`.

### Task 4: A tool that drafts the rule-based differences

**Files:**
- Create: `app/scripts/draft-differences.mjs`, `app/scripts/draft-differences.d.mts`
- Test: `app/tests/unit/draft-differences.test.ts`

**Interfaces:**
- Consumes: list-valued `is` (Task 3).
- Produces:

```ts
export type TodayForm = { f: string; e?: string };          // as written, and written out when it is under a titlo
/** The shared notes that together turn the old form into today's, or undefined when no set of three does or two smallest sets tie. */
export function explain(old: string, today: TodayForm): string[] | undefined;
/** A verse's draft items, one per set of notes, and the pairs left for a writer. */
export function draftVerse(pairs: Pair[], old: (id: string) => string, today: (id: string) => TodayForm): { items: DifferenceItem[]; left: Pair[] };
// node scripts/draft-differences.mjs "LUKE 15" 11 16
//   adds draft items to content/differences/LUKE/15.json for verses the file lacks, never touches a verse it has,
//   and prints the pairs left, one a line
```

**How `explain` works.** Each rule has a shared note's id and a folding that makes the two spellings alike, such as `nasals`: ѫ and ꙋ, ѭ and ю, ѩ and ѧ. Accents, breathings and look-alike letters are always folded. The answer is the smallest set of rules whose foldings make the two forms equal. An empty set means only the marks differ, which is `accents`, or `titlo` when today's word is abbreviated. A trial of this on chapters 13–22 explained 497 of 570 sound changes, and 32 or so of the rest are въ → во, нъ → но and къ → ко, which belong to `jers`.

New shared notes to write, as drafts for chapter 13's check: `shta` (шт, today щ), `byst` (бꙑстъ, today бы́сть) and `yat` (ѣ, today е, outside прѣ-).

- [ ] **Step 1: Write the failing tests.**

```ts
test.each([
  ["доухомь", "дꙋ́хомъ", ["instr"]],
  ["нъ", "но", ["jers"]],
  ["сътвори", "сотворѝ", ["jers"]],
  ["бѫдѫтъ", "бꙋ́дꙋтъ", ["nasals"]],
  ["притъчѫ", "при́тчꙋ", ["jersnasals"]],          // Stage 1's note for these two together
  ["просвѣштаетъ", "просвѣща́етъ", ["shta"]],
  ["бꙑстъ", "бы́сть", ["byst"]],
  ["хлѣбъ", "ри́за", undefined],
])("%s → %s", (o, f, notes) => expect(explain(o, { f })).toEqual(notes));

test.skipIf(!hasData)("it agrees with every checked difference of chapters 1–12", () => {
  // for each pair whose checked item names a shared note: explain() gives that note, alone or with others, or nothing
  expect(disagreements(1, 12)).toEqual([]);
});
test.skipIf(!hasData)("it drafts at least nine in ten of the sound changes of chapters 13–22", () => {
  expect(drafted(13, 22) / soundPairs(13, 22)).toBeGreaterThanOrEqual(0.9);
});
```

Also: `draftVerse` puts all the pairs of one set of notes in one item, with the accents item first; leaves pairs typed `forms`, `words` and `text`; gives the pairs typed `same` no item; and running the command twice changes nothing.

- [ ] **Step 2:** Run `npx vitest run tests/unit/draft-differences.test.ts`. Expected: FAIL, the module is missing.
- [ ] **Step 3: Implement.** When the tool disagrees with chapters 1–12, change the rule, never the checked file.
- [ ] **Step 4:** Run `npx vitest run` and `node scripts/check-licenses.mjs`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(content): draft the differences that follow a rule`.

### Task 5: Two corrections to v1.0

**Files:**
- Modify: `content/course/01.json`, `pipeline/src/iskoni_data/` (the abbreviation generator), `data-src/treebank/abbreviations.tsv` (run `iskoni-data abbrev --write`)
- Test: `pipeline/tests/test_abbrev.py`, `app/tests/unit/course-content.test.ts`

- [ ] **Step 1: Write the failing tests.**
  - `test_a_reading_form_has_ы_only_where_the_manuscript_does`: over every old word of the build, `"ы" in rd` implies `"ы" in ms`. It fails today on 15 words, such as глаголы for г҃лꙑ (Luke 24:8).
  - `chapter 1 names every letter of today's alphabet that the readings use`: it fails today on й.
- [ ] **Step 2: Correct them.** The generator writes ꙑ where a manuscript form has ꙑ. The five words that the source itself spells with ы stay as they are. Chapter 1 teaches й where it teaches today's letters, with its name and sound, and an example from the readings.
- [ ] **Step 3:** Rebuild. Expected: 0 problems, so no released id moved. The bare gate names only chapter 1's lesson, as changed since it was checked.
- [ ] **Step 4:** Give the lesson its second check (Plan 4, "How content is written and checked"), apply the verdict, and run the bare gate. Expected: PASS.
- [ ] **Step 5:** Commit `fix(course): chapter 1 teaches й, and old forms are spelled with ꙑ`.

### Tasks 6–15: Chapters 13–22

**One task per chapter, in order.** Task 6 is chapter 13, and Task 15 is chapter 22.

**Files, for chapter N:**
- Create: `content/course/N.json`
- Create or extend: `data-src/treebank/today/<BOOK>/<n>.json`, `content/differences/<BOOK>/<n>.json`, `content/differences/index.json`, `content/differences/common.json`, `content/meanings.json`
- Modify: `content/course/outline.json` (`open`)

**Interfaces:**
- Consumes: Task 1's gate and `open`, Task 3's shared notes, Task 4's drafts, and Plan 4's formats and writing rules.
- Produces: chapter N open, with every item AI-checked.

| Task | Ch. | Reading | New verses | Teaches | The guide note asks about |
|---|---|---|---|---|---|
| 6 | 13 | John 1:1–5 (Zographensis) | 5 | The present tense, all persons and numbers; the five irregular verbs бꙑти, дати, ꙗсти, вѣдѣти, имѣти | свьтитъ in verse 5: one present among past tenses, as in the Greek |
| 7 | 14 | John 1:1–17 (Zographensis) | 12 | The imperfect; бѣ and бѣаше | бѣ and бꙑстъ in verse 10: "was" and "came to be" |
| 8 | 15 | Luke 15:11–16 | 6 | The aorist, simple and sigmatic | which verbs tell the events, and which the background (желааше, даꙗше) |
| 9 | 16 | Luke 15:17–24 | 8 | The aorist in -охъ; aspect; ити and its compounds | идѫ and рекѫ in verse 18: present forms for the Greek future |
| 10 | 17 | Luke 15:25–32 | 8 | Active participles, present and past, and their agreement | призъвавъ and отъвѣщавъ: a participle where English has "and" |
| 11 | 18 | Luke 24:13–35 | 23 | The dative absolute; what participle phrases say | бесѣдоуѭштема има in verse 15: who is talking, and in what case |
| 12 | 19 | John 9:1–38 | 38 | Passive participles; participles as nouns | посъланъ in verse 7: the name Siloam explained |
| 13 | 20 | John 11:1–45 | 45 | The infinitive, the supine, and ways to say the future | the future in verses 23–24 |
| 14 | 21 | John 4:5–42 | 38 | The l-participle: perfect, pluperfect, conditional | verse 10: "if you knew… you would have asked" |
| 15 | 22 | Mark 16:1–8 and John 20:1–18 | 26 | Numbers and time; review of Part III | one note for each reading: the time in Mark 16:2; the tenses of John 20:1–10 |

Each chapter also teaches about 30 new words, listed for it in `data/treebank/course.json`.

**Care needed in particular chapters.** The checker's brief for each chapter repeats its point:
- **14:** the treebank labels бѣ an imperfect. Grammars differ on whether it is an old aorist of бꙑти used as one, so the lesson says so.
- **15 and 16:** the names of the aorist types differ between grammars. Use the outline's names, and give the others once.
- **20:** the supine is taught from Luke 24:29 and John 4:7, 15 and 38. Say that the reading itself has none.
- **21:** the app's grammar notes call the l-participle "resultative". The lesson introduces that word.

**Steps for each chapter:**

- [ ] **Step 1:** Run `node scripts/check-course.mjs --gate 1-N`. Expected: FAIL, listing everything chapter N lacks.
- [ ] **Step 2: Today's words.** Draft the units with `iskoni-data today-draft "<CHAPTER>" <from> <to>`. Correct every pair and tag against the Greek and the old text, then build and run `npm run data`.
- [ ] **Step 3: Differences.** Run `node scripts/draft-differences.mjs "<CHAPTER>" <from> <to>`. Read what it drafted, and write the pairs it left. A change that recurs gets a shared note.
- [ ] **Step 4: Meanings** for the chapter's words, from the Greek and the contexts.
- [ ] **Step 5: The chapter file:** lesson with its tables of forms, guide note, forms to review, 6–10 exercises of at least four kinds, and 8–12 check questions.
- [ ] **Step 6:** Run `node scripts/check-course.mjs`. Expected: PASS, with chapter N's items counted as drafts.
- [ ] **Step 7: Second check of the chapter and its meanings.** Correct what fails, and check it again until everything passes.
- [ ] **Step 8: Second check of today's words, differences and new shared notes**, in batches of at most 10 verses. Correct and repeat in the same way.
- [ ] **Step 9: Open the chapter.** Apply the verdicts with `mark-checked.mjs`, set `open` to N, and rebuild.
- [ ] **Step 10:** Run the bare gate, `npx vitest run`, and `npx playwright test --project=chromium` whole, because a test may have used one of these verses as an untouched one. Expected: PASS. For chapter 19, first add to `chapters.spec.ts` the test `chapter 19's reading shows all 38 verses at 320 pixels`: 38 verses, and `scrollWidth <= clientWidth`.
- [ ] **Step 11:** Read the chapter in the app, on a phone-sized window, as a learner would. Commit `content(course): chapter N, checked by the second AI`.

**After chapter 14, stop and report** what the checking has cost and how much the tool drafted, before the long readings start.

### Task 16: Part III complete

**Files:**
- Modify: `README.md`, `docs/design/2026-12-11-iskoni-design.md` and `docs/design/site/index.html` (the same edits in both)
- Test: the whole suite

- [ ] **Step 1:** Run the bare gate. Expected: PASS for chapters 1–22 and the story, with "Notes checked: 100.0%".
- [ ] **Step 2: Documents.** The README says 22 chapters where it says 12, and describes `open`, the drafting tool and the released ids. The design's Stage 2 says that Part III is done and lists the plans that remain.
- [ ] **Step 3:** Run everything CI runs: ruff, the whole of `pytest pipeline`, `npm run check`, `npx vitest run`, the build, Playwright on Chromium and the phone project, `node scripts/budget.mjs dist`, and the standalone suite. Expected: all pass, with both budgets held.
- [ ] **Step 4:** Commit `docs: Part III complete`.
- [ ] **Step 5:** Report to the owner, and ask whether to push, merge and release. Do none of these without a yes.
