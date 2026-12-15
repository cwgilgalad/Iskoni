# Iskoni Course Engine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The course's working parts, in `app/` and the pipeline:
- chapter pages with their five steps, exercises and the chapter check, and testing out of Part I
- daily review with FSRS
- progress kept in the browser, with export and import
- tapped words joining review, and the dots that fade as words are learned

The outline of all 30 chapters and each chapter's words are built here. The lessons, exercises and checks for chapters 1–12 are written in Plan 4, in the format this plan defines.

**Architecture:**
- **Course text is content.** It lives in `content/course/` under CC BY-SA 4.0: an outline and one file per chapter, fetched at run time like the grammar wording.
- **Each chapter's words are data.** Which words a chapter teaches comes from the treebank's frequencies, so the pipeline writes the lists to `data/treebank/course.json`.
- **Progress stays on the device.** It lives in IndexedDB through Dexie, behind one small interface. Where IndexedDB is refused it falls back to localStorage, and then to page memory.
- **Rules are pure functions.** They live in `app/src/lib/` (statuses, scheduling, card faces, answer checking, merging), with unit tests. The islands render.
- **Content is checked against the data.** A Vitest file checks every course file against the data on every `npm test`. That is how "the build checks every answer against the data".

**Tech Stack:** Plan 2's stack, plus these, pinned exactly:
- `dexie` 4.4.7 (Apache-2.0)
- `ts-fsrs` 5.4.2 (MIT). Version 6 needs Node 24, and CI runs Node 22.
- `fake-indexeddb` 6.2.9 (dev, Apache-2.0)

**Spec:** `docs/design/2026-12-11-iskoni-design.md`, approved 11 December 2026. The chapter page, the exercise and the review card follow the approved mockup, `docs/design/site/mockups/chapter-review-v1.html`. This plan implements:
- **"The course"**: the five steps, the check, testing out of Part I, and the outline of all 30 chapters. The chapters' own lessons and exercises are Plan 4's.
- **"Study tools"**: daily review and exercises. The letter keyboard already exists.
- **"Reading"**: the dots that fade, and words you tap joining your review.
- **"Settings"**: automatic review of tapped words, and progress export and import.
- **"Architecture"**: progress and review.
- **"Content model"**: chapter, exercise and progress.
- **"Quality"**: the statuses of our content, as your decision of 15 December changes them.
- **"Tests"**: review scheduling, exercise checking, and the export and import round trip. End to end: a review session, a chapter check, and export and import, at phone width too.
- **"Risks"**: progress lost on iPhones.

**This is Plan 3 of 4 for Stage 1.** It was written against main at `8a5e51e`. Things left for later:
- **Plan 4:** the lessons, exercises and checks of chapters 1–12 and their checking, checked meanings, word and difference notes, grammar carried to today's words, today's headwords, guide notes, the story chapter, and the review build.
- **Stage 2:** chapters 13–30's content, the church year (and the calendar setting), and search by grammar and by Greek.

**No release.** There is no deployment, tag or announcement. "I don't want a release until we can do v1.0" (15 December 2026): v1.0 is all of Stage 1, after Plan 4.

## Decisions this plan makes (please check these)

1. **Checking content, as you chose** ("Sources + 2nd AI check", 15 December 2026).
   - Our content has three statuses: `draft`, `ai-checked` and `checked`.
   - The public app shows `ai-checked` and `checked` items. An `ai-checked` item says "Not yet checked by a specialist", and links to how it was checked.
   - Drafts show only in a build made with `PUBLIC_ISKONI_DRAFTS=1`.
   - Task 1 writes this into the design, in place of "Notes nobody qualified has checked".
2. **Course content is JSON, not Markdown.** The copy that opens from its folder reads only JSON, and each lesson and exercise carries its own status. Lesson text uses a tiny inline markup: `*em*`, `**strong**` and links. Slavonic and Greek are tagged automatically.
3. **Which words each chapter teaches** (worked out by the pipeline):
   - the chapter's reading words not taught before, most common first, at most 30, leaving out names
   - from chapter 3 on, filled to 30 with the most common words not yet taught
   - so chapter 1 teaches about 21 words, chapter 2 about 12, and later chapters 30 each: about 330 by chapter 12 and about 870 by chapter 30 ("about 900").
4. **Two kinds of card.**
   - A *word card* asks what a dictionary word means.
   - A *form card* asks what form a word in a line is.
   - Each card shows the line where you met the word, with the word marked, as in the mockup. So short phrases from your readings come back too, with no third kind of card.
   - There are no English-to-Slavonic cards.
5. **Tapping a word adds its dictionary word to review**, once, as a word card that remembers the line you tapped. Names are left out. A setting turns this off (on by default).
6. **Scheduling.**
   - "Missed it" is FSRS's Again, and "Got it" is its Good.
   - Retention is 90%, with ts-fsrs's learning steps of 1 and 10 minutes, and no fuzz.
   - A session shows a card due in the next 20 minutes early, so it can finish.
   - The review day starts at 4 a.m.
   - New cards a day: 20, or 10, 30 or 50 in Settings.
   - There is no cap on cards already due. You can stop at any card, and every answer is saved at once.
7. **Where progress lives.**
   - It lives in IndexedDB.
   - Where the browser refuses IndexedDB (Firefox opening the downloaded copy from disk, some private windows), it lives in localStorage.
   - Where that is refused too, it lasts only while the page is open, and the page says so.
8. **Export and import.**
   - Progress is saved as a JSON file, `{"format": "iskoni-progress", "schema": 1, …}`.
   - Importing merges the file with what's on the device. For each card, the more recent review wins. A chapter step done in either place counts as done. The file's settings are applied.
9. **"Words seen" are the cards.** There is no separate list of seen words: a word you tapped or were taught is a card.
10. **Testing out of Part I** uses chapters 1 and 2's check questions together. With 80% right, Part I is marked done and its words join your review.
11. **No points or streaks.** The check's result reads "7 of 10" with what to review, and the review counts what is due. Nothing counts days in a row.

## Global Constraints

Every constraint of Plan 2 still holds: licenses, sources, privacy, fonts, targets, budgets, accessibility, look, psalms, gaps, paths, room for an iOS app, versions and commits. In particular:
- **Licenses.** "No file mixes material under two licenses, and the browser puts them together at run time."
  - Page shells hold no course text: titles, lessons and exercises are fetched from `content/`, like data from `data/`.
  - Course content may name data by id (lemma, token and chapter keys), but copies no data records. Its Slavonic words are written by us.
  - `scripts/check-licenses.mjs` enforces this.
- **Statuses of the data** (unchanged): an old word's `rd` shows when `rs` is absent or `corpus`, `checked`, `exception`, `numeral` or `none`.
- **Statuses of our content** (decision 1):
  - `isShown` gates every lesson, exercise and check item.
  - `ai-checked` items say "Not yet checked by a specialist".
  - "Drafts never appear in the public app."
- **Sources.** "Every note shows its source and its status." Meanings stay Greek-based until Plan 4, labeled with Dodson's lexicon and "not yet checked", on review cards too.
- **"Report a mistake" is on every note**, now including lessons and exercises.
- **No points or streaks:** "Points, streaks or anything else that rewards showing up rather than learning" is a failure.
- **Progress is keyed by stable ids** ("never by position"): card ids `w:<lemma id>` and `f:<token id>`, and chapters by number.
  - The spec's map from old ids to new ones is needed only "if a source update ever changes IDs". The sources are pinned, so none is built now.
  - A card whose word is gone is kept, never deleted, so such a map could restore it later.
- **Accessibility.**
  - Every new screen works by keyboard and screen reader.
  - It passes axe for WCAG 2.1 AA in light and dark mode.
  - It works at 320 pixels wide.
  - It uses `lang="cu"` and `lang="grc"` on Slavonic and Greek.
- **Budgets.** The first visit stays under 250 KB compressed. Dexie and ts-fsrs load only on pages that use progress, or by dynamic import. Everything offline stays under 15 MB.
- **Commits** end with the attribution lines this session supplies.

## Review Focus

1. **The browser refuses IndexedDB.** This happens in Firefox opening the downloaded copy from disk, and in some private windows. A learner expects their progress to survive a reload where the browser allows any storage, and to be told plainly where it can't. Task 3 tests:
   - `with IndexedDB refused, progress is kept in localStorage`
   - `with both refused, progress lasts for the page and says so`
2. **A progress file that isn't Iskoni's, is damaged, or comes from a newer Iskoni.** A learner expects a plain message, with nothing on the device changed, and damaged cards skipped and counted. Task 11 tests:
   - `a file that isn't Iskoni's progress changes nothing and says so`
   - `a file from a newer Iskoni asks for the newest version first`
   - `a damaged card is skipped and counted`
3. **A card whose data is gone or can't be fetched.** A rebuild may drop a word, and offline a card's chapter may not be saved. A learner expects such a card to be skipped and kept (never a crash or a blank card), and a card whose line can't be fetched to show its word alone. Task 5 tests:
   - `a card whose word is gone from the data has no face`
   - `a card whose line can't be fetched shows its word alone`
4. **Coming back after weeks away, and the edge of the day.** A learner expects:
   - every due card counted honestly
   - new cards limited per review day, which starts at 4 a.m.
   - to be able to stop at any card with everything graded so far kept

   Tests:
   - Task 4: `new cards are limited per review day, which starts at 4 a.m.` and `after a month away every due card is listed, the longest due first`
   - Task 7: `stopping keeps every card graded so far`
5. **Chapter content that is missing, a draft, or can't be fetched.** Until Plan 4, every chapter file is missing. A learner expects "being written" for a missing step, drafts never shown, and the offline message with "Try again". The words and reading steps still work. Task 8 tests:
   - `a chapter with no content file says its lesson is being written`
   - `drafts are hidden in the public build`
   - `a chapter that can't be fetched offline says so and offers Try again`

---

## File Structure

```
content/course/                         CC BY-SA 4.0, ours
  outline.json                          the 30 chapters: part, stage, title, readings, church use
  NN.json                               one chapter: lesson, forms, exercises, check (Plan 4 writes them)
pipeline/
  schemas/course-outline.schema.json    content/course/outline.json
  schemas/course-chapter.schema.json    content/course/NN.json
  schemas/course.schema.json            data/treebank/course.json
  src/iskoni_data/course.py             loading the outline, checking readings, each chapter's words
  tests/test_course.py
app/
  src/lib/status.ts                     which content statuses show, and what they say
  src/lib/progress.ts                   the progress store: IndexedDB, localStorage or page memory
  src/lib/schedule.ts                   FSRS, the day's queue, a session's next card, levels, labels
  src/lib/cards.ts                      making cards, and what a card shows
  src/lib/course.ts                     loading the course, steps, labels, inline markup
  src/lib/course-check.ts               checking course content against the data
  src/lib/exercise.ts                   checking answers, scoring, what to review
  src/lib/backup.ts                     export, import and merging
  src/pages/{course,chapter,review}.astro    shells, one island each
  src/islands/Course.tsx, Chapter.tsx, Lesson.tsx, Inline.tsx, Passage.tsx, Words.tsx,
              Exercise.tsx, Check.tsx, Review.tsx, ProgressPanel.tsx
  src/styles/{course,review}.css
  tests/unit/{status,course-files,progress,schedule,cards,course,course-check,course-content,
              exercise,backup}.test.ts
  tests/e2e/{review,course,exercises,progress}.spec.ts
  tests/e2e/fixtures/course/{01,02,03}.json   chapter files served by page.route in end-to-end tests
```

---

### Task 1: Statuses for our content, the outline, and your decision in the design

**Files:**
- Create:
  - `pipeline/schemas/course-outline.schema.json`, `pipeline/schemas/course-chapter.schema.json`
  - `content/course/outline.json`
  - `app/src/lib/status.ts`
- Modify:
  - `app/src/lib/types.gen.ts` (by `npm run types`) and `app/src/lib/types.ts`
  - `app/src/islands/Sources.tsx` (a section "How the course is checked")
  - `docs/design/2026-12-11-iskoni-design.md` and `docs/design/site/index.html`, with the same edits in both
- Test: `app/tests/unit/status.test.ts`, `app/tests/unit/course-files.test.ts`

**Interfaces:**
- Produces:
  - `type Status = "draft" | "ai-checked" | "checked"`
  - `type Checked = { by: "ai" | "specialist"; name?: string; refs: string[]; date: string }`
  - `DRAFTS: boolean`, which is `import.meta.env.PUBLIC_ISKONI_DRAFTS === "1"`
  - `isShown(item: { status: Status }, drafts = DRAFTS): boolean`
  - `statusNote(item: { status: Status; checked?: Checked }): string`:
    - `ai-checked`: "Not yet checked by a specialist"
    - `checked`: "Checked by <name> against <refs, joined by "; ">", or "Checked by a specialist" without details
    - `draft`: "Draft: not checked"
  - `stepNote(items: { status: Status }[]): string | undefined`: one line for a step. It is "Not yet checked by a specialist" if any shown item is `ai-checked`, "Includes drafts" in the review build, "Checked by a specialist" when all are `checked`, and nothing for no items.
  - Types generated from the schemas: `CourseOutline` and `CourseChapter`.
  - Aliases in `types.ts`: `OutlineChapter`, `Reading`, `Passage`, `LessonBlock`, `Exercise`, `ExerciseKind`, `Grammar` and `ReviewRef`.
  - `Reading = { chapter: string; from?: number; to?: number; ms: Manuscript }`. A missing `from` or `to` means the whole chapter.
  - The outline: `{"schema": 1, "parts": [{"n", "title"}], "chapters": [{"n", "part", "stage", "title", "readings", "church"?, "note"?}]}`
  - The chapter format below, which Plan 4 writes to. Every field is required unless marked `?`:

```jsonc
{ "schema": 1, "n": 3,
  "lesson": { "status": "ai-checked", "checked?": {"by": "ai", "refs": ["Lunt 2001, §4.2"], "date": "2026-12-20"},
              "blocks": [ {"h": "…"}, {"p": "inline"}, {"ul": ["inline"]},
                          {"table": {"caption?": "…", "head": ["…"], "rows": [["inline"]]}},
                          {"example": Passage, "note?": "inline"} ] },
  "forms?": [ {"c": "MATT 6", "t": "zogr:3523813"} ],      // form cards, added when the reading is marked read
  "exercises": [ Exercise ],
  "check": [ Exercise + {"review": ReviewRef} ] }
// Passage    {"c": "MATT 6", "from": 9, "to?": 10, "ms": "zogr", "mark?": [token ids]}
// ReviewRef  {"l": lemma id} | {"c": chapter key, "t": token id}
// Grammar    {"case": "vocative", "number": "singular"}: names from FIELDS, words from content/grammar/wording.json
// Exercise   {"id": "e1", "kind", "status", "checked?", "prompt": inline, "show?": Passage, …and by kind:}
//   choose     "about?": {"l", "grammar?"}, "options": [{"text", "right?": true, "why"}]   one right option
//   type       "about?": {"l", "grammar?"}, "answers": [text], "why", "wrong?": [{"text", "why"}], "other"
//   grammar    "show" with one word marked, "options": [{"text", "grammar", "right?", "why"}]
//   find       "show" (a range), "answers": [token ids], "grammar?", "why", "wrong?": [{"t", "why"}], "other"
//   greek      "show" with one word marked, "options": [{"text" (Greek), "right?", "why"}]
//   translate  "show", "model", "why"
// inline     *em*, **strong**, [text](read:MATT.6.9@zogr), [text](word:L18ab257755), [text](chapter:3)
```

The outline's readings, from the spec's course table:
- **Parts:** 1 "Letters and sounds", 2 "Nouns and prayer", 3 "Verbs and the Gospel story", 4 "Psalms and longer sentences".
- **Stages:** chapters 1–12 are stage 1, and 13–30 are stage 2.
- **Titles and church use** come from the table's "Grammar" and "Heard in church" columns, word for word.
- **Manuscripts:** `zogr` where the table says Zographensis, and for the Lord's Prayer; `psal-sin` for the Psalms; `marianus` otherwise.

| Ch. | Readings |
|---|---|
| 1 | LUKE 18:13 |
| 2 | MATT 6:9 zogr |
| 3 | MATT 6:9–10 zogr |
| 4 | MATT 6:9–10 zogr; LUKE 11:2 |
| 5 | MATT 6:11–13 zogr |
| 6 | MATT 6:9–13 zogr; LUKE 11:2–4 |
| 7 | LUKE 18:9–14 |
| 8 | MATT 5:3–12 zogr |
| 9 | LUKE 1:46–55 |
| 10 | LUKE 2:8–20 |
| 11 | LUKE 2:25–32 |
| 12 | JOHN 1:35–42 |
| 13 | JOHN 1:1–5 zogr |
| 14 | JOHN 1:1–17 zogr |
| 15 | LUKE 15:11–16 |
| 16 | LUKE 15:17–24 |
| 17 | LUKE 15:25–32 |
| 18 | LUKE 24:13–35 |
| 19 | JOHN 9:1–38 |
| 20 | JOHN 11:1–45 |
| 21 | JOHN 4:5–42 |
| 22 | MARK 16:1–8; JOHN 20:1–18 |
| 23 | PS 50:3–11 |
| 24 | PS 50:12–21 |
| 25 | PS 103:1–18 |
| 26 | PS 103:19–35 |
| 27 | PS 140 |
| 28 | PS 90 |
| 29 | MATT 6:9–13 zogr; JOHN 1:1–5 zogr |
| 30 | PS 33, with the note "and a Gospel passage of your choice" |

- [ ] **Step 1: Write the failing tests.**

```ts
test("a draft shows only in the review build", () => {
  expect(isShown({ status: "draft" }, false)).toBe(false);
  expect(isShown({ status: "draft" }, true)).toBe(true);
  expect(isShown({ status: "ai-checked" }, false)).toBe(true);
  expect(isShown({ status: "checked" }, false)).toBe(true);
  expect(isShown({ status: "approved" as Status }, true)).toBe(false);
});
test("an AI-checked item says a specialist hasn't checked it yet", () =>
  expect(statusNote({ status: "ai-checked" })).toBe("Not yet checked by a specialist"));
test("a checked item names who checked it and against what", () =>
  expect(statusNote({ status: "checked", checked: { by: "specialist", name: "A. Reviewer", refs: ["Lunt 2001, §6.3"], date: "2027-01-10" } }))
    .toBe("Checked by A. Reviewer against Lunt 2001, §6.3"));
test("a step's note sums up its items", ...)   // [ai-checked, checked] -> "Not yet checked by a specialist"; [] -> undefined
test("the outline has the spec's 30 chapters in four parts", ...)
     // n 1..30; the part titles above; stage 1 = chapters 1-12; chapter 3 toMatchObject {part: 2,
     // title: "The vocative: calling on God", readings: [{chapter: "MATT 6", from: 9, to: 10, ms: "zogr"}],
     // church: "The Lord's Prayer, at every service"}; chapter 6's two readings; chapter 23 is PS 50:3-11 in psal-sin
test("the outline matches its schema", ...)   // ajv 2020 with pipeline/schemas/course-outline.schema.json
test("every reading names a chapter in the catalog", ...)   // skipped without data
```

- [ ] **Step 2: Run them.** Run `cd app && npx vitest run tests/unit/status.test.ts tests/unit/course-files.test.ts`. Expected: FAIL, because neither the module nor the outline exists.
- [ ] **Step 3: Implement.**
  - The schemas use draft 2020-12. Kinds are a `oneOf` on `kind`. Every option of `choose`, `grammar` and `greek` requires `why`. Check items require `review`.
  - The Sources page gains "How the course is checked", three short points:
    - the build checks every Slavonic form and grammar label against the scholarly data
    - a second AI checks each chapter against published grammars and dictionaries
    - a specialist hasn't checked them yet, and "Report a mistake" is on every lesson and exercise
  - **Design edits**, the same in the Markdown and in `site/index.html`:
    - In short: rewrite "One rule above the rest" to say what the checks are and how unchecked items are labeled.
    - "What you decided": add a row "Checking". It quotes "I have no one to check the content, as I don't know Church Slavonic. I'm making this app so that I can learn it." and records the choice of sources plus a second AI check (15 December 2026).
    - Failures: "Notes nobody qualified has checked." becomes "Notes that haven't passed the checks, or that hide how they were checked."
    - Quality: "Three statuses" describes the checks and the label. The release gate reads "has passed the checks". The content model's note status reads "draft, AI-checked or checked".
    - Stage 1 "Done when" reads "Every item in chapters 1–12 has passed the checks".
    - Risks, "Too few reviewers": content ships AI-checked and labeled, and a specialist can mark items checked later.
    - Open question 1: add the later answer, and that the app can go public with AI-checked content labeled as such.
- [ ] **Step 4: Run** `npx vitest run` and `npm run check`. Expected: all pass, with 0 errors.
- [ ] **Step 5: Commit.** `git commit -m "feat(course): content statuses, the course outline, and the checks you chose"`

### Task 2: Each chapter's words (pipeline)

**Files:**
- Create: `pipeline/schemas/course.schema.json`, `pipeline/src/iskoni_data/course.py`
- Modify:
  - `pipeline/src/iskoni_data/build.py`: after step 7, it reads the outline, checks the readings and writes `treebank/course.json`
  - `pipeline/src/iskoni_data/validate.py`, `pipeline/src/iskoni_data/report.py`
- Test: `pipeline/tests/test_course.py`

**Interfaces:**
- Consumes:
  - `content/course/outline.json` (Task 1)
  - `chapter_groups[chapter][ms]` (verse groups with canonical refs) and `ms_words[ms][label]` from `run_build`
  - the lexicon (`rank`, `p`)
- Produces:
  - `Reading` (a NamedTuple: `chapter`, `start: int | None`, `end: int | None`, `ms`)
  - `load_outline(repo: Path) -> list[OutlineChapter]`, validated against its schema
  - `reading_words(r: Reading, groups, words_by_label, canon) -> tuple[list[OldWord], list[str]]`: the reading's words in order, and its canonical verses that have no words in that manuscript
    - A group belongs to a reading when any of its canonical refs falls in the range.
    - A whole chapter means every canonical verse from 1 up, plus verse 0 where the manuscript has it.
  - `course_words(chapters: Sequence[OutlineChapter], words_of: Callable[[Reading], list[OldWord]], lexicon: Mapping[str, LexiconEntry]) -> dict[int, list[dict]]`, with entries `{"l": lemma id, "c": chapter key, "t": token id}` for reading words and `{"l": lemma id}` for words that fill the chapter
  - `data/treebank/course.json`: `{"schema": 1, "chapters": {"1": [entries], ..., "30": [entries]}}`
  - **The rule** (decision 3):

```
taught = {}
for each chapter n, in order:
    first = {}   # lemma -> the first word of it in the chapter's readings, in reading order
    for each word of each reading: skip names (p == "Ne") and lemmas in taught; keep the first of each lemma
    words = the lemmas of `first`, by rank, at most 30, each with its first word's chapter key and token id
    if n >= 3: add the lemmas by rank that are not taught, not in words and not names, until there are 30
    taught |= words
```

  - The build fails when a reading has a verse with no words, naming the chapter, the reading and the verses.
  - Partial builds (`--only`) skip readings outside the chapters they build.
  - The report adds a line like "Course words: chapters 1–12 teach N, covering P% of the Gospel and Psalter words; chapters 1–30 teach M, covering Q%".

- [ ] **Step 1: Write the failing tests.**

```python
def test_a_chapter_teaches_its_reading_words_most_common_first(): ...   # fake words and ranks
def test_a_word_is_taught_once(): ...
def test_names_are_not_taught(): ...
def test_a_chapter_teaches_at_most_30_words(): ...
def test_from_chapter_3_a_chapter_fills_to_30_with_the_most_common_untaught_words(): ...
def test_chapters_1_and_2_are_not_filled(): ...
def test_a_reading_word_names_its_first_word_in_the_reading(): ...
@pytest.mark.sources
def test_the_lords_prayer_in_zographensis_is_complete(built): ...   # MATT 6:9-13 zogr: no missing verses
@pytest.mark.sources
def test_a_reading_without_old_text_is_reported(built): ...         # MATT 1:1-3 marianus: all three missing
@pytest.mark.sources
def test_the_course_file_names_words_of_the_lexicon_and_their_readings(built): ...
     # every "l" is in lexicon.json; every "t" is a word of chapter "c"'s old bundle whose "l" matches
def test_validate_reports_a_course_word_missing_from_the_lexicon(): ...
```

  - The fake words are small dataclasses with `token.id`, `token.lemma` and `token.pos`. `words_of` returns them per reading.
- [ ] **Step 2: Run them.** Run `.venv/bin/python -m pytest pipeline/tests/test_course.py -q`. Expected: FAIL, because there is no `course` module.
- [ ] **Step 3: Implement** the module, the build step, validation and the report line. Validation checks `course.json` against its schema, and that every `l` is in the lexicon and every `t` is a word of chapter `c` with that lemma. It runs only over the chapters built.
- [ ] **Step 4: Run** the full suite, `.venv/bin/ruff check pipeline`, and a full build (`.venv/bin/iskoni-data build`). Expected:
  - the suite passes, with 0 problems
  - the build passes: every reading of all 30 chapters is complete
  - the report's course line gives about 330 words for chapters 1–12

  If a reading of chapters 13–30 is incomplete, make the smallest change to the outline that makes it complete, and record it as a ruling. An incomplete reading in chapters 1–12 is a stop: the spec says they were checked.
- [ ] **Step 5: Commit.** `git commit -m "feat(data): the words each chapter teaches, most common first"`

### Task 3: Progress on the device

**Files:**
- Create: `app/src/lib/progress.ts`
- Modify: `app/package.json` and `app/package-lock.json` (`dexie`, `fake-indexeddb`)
- Test: `app/tests/unit/progress.test.ts`

**Interfaces:**
- Produces:

```ts
type CardContext = { c: string; t: string; ms: Manuscript };   // the word where the learner met it
type From = "words" | "reading" | "check" | "tap" | "test";
type StoredCard = {
  id: string;                    // "w:L18ab257755" or "f:zogr:3523813"
  kind: "w" | "f";
  lemma: string;
  ctx?: CardContext;
  from: From;
  chapter?: number;
  added: number;                 // ms since 1970
  first?: number;                // ms of its first review
  // ts-fsrs's Card, with its dates as ms:
  due: number; stability: number; difficulty: number; elapsed_days: number; scheduled_days: number;
  learning_steps: number; reps: number; lapses: number; state: 0 | 1 | 2 | 3; last_review?: number;
};
type Done = { at: number; right: number; of: number };
type ChapterProgress = { n: number; lesson?: number; words?: number; reading?: number; exercises?: Done; check?: Done };
interface Progress {
  readonly kept: "device" | "page";
  cards(): Promise<StoredCard[]>;
  card(id: string): Promise<StoredCard | undefined>;
  putCards(cards: StoredCard[]): Promise<void>;
  chapters(): Promise<ChapterProgress[]>;
  putChapter(c: ChapterProgress): Promise<void>;
  meta<T>(key: string): Promise<T | undefined>;
  setMeta(key: string, value: unknown): Promise<void>;
}
```

  - `openProgress(env?: { indexedDB?: IDBFactory | null; IDBKeyRange?: typeof IDBKeyRange; storage?: Pick<Storage, "getItem" | "setItem"> | null; persist?: () => Promise<boolean> }): Promise<Progress>`
    - The call without `env` is memoized per page.
    - Dexie database `iskoni`, version 1, with tables `cards: "id, due, lemma"`, `chapters: "n"` and `meta: "key"`.
    - If opening fails, it uses one JSON value in `storage` under `"iskoni.progress"`, written after every change.
    - If that fails too, it keeps progress in memory, with `kept: "page"`.
  - The first write of a session calls `navigator.storage.persist()` once, and records the answer in meta `"persisted"`.

- [ ] **Step 1: Write the failing tests.**

```ts
test("cards and chapters are kept between openings", ...)       // fake-indexeddb: a new IDBFactory per test, opened twice
test("putting a card again replaces it", ...)
test("with IndexedDB refused, progress is kept in localStorage", ...)
     // indexedDB whose open() throws; storage = store(null) from helpers; reopen with the same store -> the card is there
test("with both refused, progress lasts for the page and says so", ...)   // kept === "page"
test("the first save asks the browser to keep the data, once", ...)       // persist called once over two saves
```

- [ ] **Step 2: Run them.** Expected: FAIL, because there is no module.
- [ ] **Step 3: Implement.** Pass `{ indexedDB, IDBKeyRange }` to Dexie's constructor, so the tests use fake-indexeddb without globals.
- [ ] **Step 4: Run** `npx vitest run`. Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -m "feat(app): progress kept on the device, in IndexedDB or where the browser allows"`

### Task 4: Scheduling, the day's queue and levels

**Files:**
- Create: `app/src/lib/schedule.ts`
- Modify: `app/package.json` and `app/package-lock.json` (`ts-fsrs`)
- Test: `app/tests/unit/schedule.test.ts`

**Interfaces:**
- Consumes: `StoredCard` (Task 3).
- Produces:
  - `blankState(now: number)`: the FSRS fields of a new card
  - `grade(card: StoredCard, got: boolean, now: number): StoredCard`: Good or Again. It sets `first` on the first review.
  - `preview(card: StoredCard, now: number): { missed: number; got: number }`: the due time after each answer
  - `intervalLabel(now: number, due: number): string`: "again in 1 minute", "again in 10 minutes", "again in 2 hours", "again in 3 days", "again in 2 months", "again in 1 year"
    - Units: minutes under an hour, hours under a day, days under 30 days, months under 365 days, otherwise years.
    - Rounded to the nearest, never below 1.
  - `dayStart(now: number): number`: the latest 4:00 local time at or before `now`
  - `todaysQueue(cards: StoredCard[], now: number, newPerDay: number, known?: (c: StoredCard) => boolean): { due: StoredCard[]; fresh: StoredCard[] }`
    - `due`: cards that are not new with `due <= now`, the longest due first.
    - `fresh`: new cards in the order they were added, up to `newPerDay` minus the cards whose `first >= dayStart(now)`.
    - `known` drops cards whose data is gone (Task 5).
  - `nextInSession(left: StoredCard[], now: number): StoredCard | undefined`: the first card due by `now`. Failing that, the earliest due within 20 minutes. Otherwise none.
  - `level(card: StoredCard | undefined): "new" | "learning" | "known"`
    - `known` is FSRS state Review with stability of at least 21 days.
    - `learning` is any other card that has been reviewed.
  - `minutesFor(cards: number): number`: `Math.max(1, Math.ceil(cards / 2))`, from the mockup's "12 cards today · about 6 minutes"
  - The scheduler is `fsrs(generatorParameters({ request_retention: 0.9, enable_fuzz: false }))`.

- [ ] **Step 1: Write the failing tests** (local dates built with `new Date(y, m, d, h, min)`).

```ts
test("a new card missed comes back in 1 minute, and got in 10 minutes", ...)   // intervalLabel(now, preview(...).missed)
test("a card got twice moves to days", ...)              // grade twice -> state 2 (Review), due >= now + 1 day
test("the scheduler aims at 90% retention", ...)
test("new cards are limited per review day, which starts at 4 a.m.", ...)
     // 30 new; 5 with first at 05:00 today -> fresh 15 at 20/day; at 03:59 next day those 5 still count; at 04:00 they don't
test("after a month away every due card is listed, the longest due first", ...)   // 300 due -> due.length 300
test("a session shows a card due within 20 minutes when nothing else is due", ...)
test("a session ends when only later cards are left", ...)
test("levels: new, learning, and known at 21 days of stability", ...)
test("interval labels", ...)                             // each example above
test("about 6 minutes for 12 cards, and at least 1", ...)
```

- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** Dates go into ts-fsrs as `Date` and come out as ms.
- [ ] **Step 4: Run** `npx vitest run`. Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -m "feat(app): FSRS review at 90% retention, a day's queue, and word levels"`

### Task 5: Cards and what they show

**Files:**
- Create: `app/src/lib/cards.ts`
- Test: `app/tests/unit/cards.test.ts`

**Interfaces:**
- Consumes:
  - `StoredCard` and `blankState` (Tasks 3 and 4)
  - `headword`, `greekKey`, `greekText`, `GreekFact`, `meaningParts` and `Part` (notes.ts)
  - `describe`, `oldShown` and `refLabel`
  - `OutlineChapter` (Task 1)
- Produces:
  - `wordCard(lemma: string, o: { ctx?: CardContext; from: From; chapter?: number }, now: number): StoredCard` (id `w:<lemma>`)
  - `formCard(ctx: CardContext, lemma: string, o: { from: From; chapter?: number }, now: number): StoredCard` (id `f:<token id>`)
  - `cardForTap(w: OldWord, c: string, ms: Manuscript, lex: Lexicon, has: (id: string) => boolean, now: number): StoredCard | undefined`: undefined for names (`p` "Ne") and for words already carded
  - `lemmaMeaning(lemma: string, lex: Lexicon, glex: GreekLexicon): GreekFact | undefined`: the Greek the dictionary word usually translates (`how: "usually"`)
  - `findWord(ch: OldChapter, ms: Manuscript, t: string): { words: OldWord[]; at: number; ref: string } | undefined`: the token's verse group, its place in it, and the group's first canonical ref
  - `contextLine(words: OldWord[], at: number, show: (w: OldWord) => string, span = 3): { text: string; marked: boolean }[]`: up to 3 words each side within the group, with `…` where it is cut
  - `type Face = { ask: string; headword: Headword; line?: { text: string; marked: boolean }[]; meaning: Part[]; grammar?: string; source: string }`
  - `cardFace(card: StoredCard, d: { lex: Lexicon; glex: GreekLexicon; wd: Wording; outline: CourseOutline; chapter?: OldChapter; spelling: "reading" | "manuscript" }): Face | undefined`
    - A word card asks "What does it mean?". A form card asks "What form is this?" and has `grammar`, which is `describe(p, m, wd)`.
    - There is no face when the lemma is not in the lexicon, or when a form card's token is not in `chapter` once it is given.
    - A card whose chapter wasn't given has no `line`.
  - `source` (the order is fixed):
    - "From Matthew 6:10, which you read in chapter 3" when the ref lies in a reading of `card.chapter`
    - "From Matthew 6:10, where you tapped it" for a tap
    - "From Matthew 6:10" otherwise
    - "Taught in chapter 5" without a line

- [ ] **Step 1: Write the failing tests.** Those that use the real data are skipped without it.

```ts
test("a word card asks what Отьче's dictionary word means, and marks Отьче in its line", ...)
     // ctx MATT 6 / zogr:3523813: headword "отьць" (from the lexicon); the marked word is "Отьче"
test("a form card gives the grammar in plain words", ...)   // grammar === describe("Nb", "-s---mv--i", wording())
test("the line is cut to three words each side, within its verse", ...)   // synthetic words
test("the source says which chapter's reading it came from", ...)
test("a tapped card says where you tapped it", ...)
test("a word with no line says which chapter taught it", ...)
test("a word card's meaning is the Greek its word usually translates", ...)   // meaningParts starts "Usually translates Greek "
test("a tap on a name adds nothing, and a word is carded once", ...)
test("a card whose word is gone from the data has no face", ...)
test("a card whose line can't be fetched shows its word alone", ...)   // no chapter given -> no line, a headword
```

- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx vitest run`. Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -m "feat(app): word and form cards, and what each one shows"`

### Task 6: Tapped words join review, review settings, and the dots that fade

**Files:**
- Modify:
  - `app/src/lib/settings.ts`, `app/src/lib/cards.ts` (`wordClass`)
  - `app/src/islands/Settings.tsx` (a "Daily review" fieldset)
  - `app/src/islands/Reader.tsx`, `app/src/islands/Row.tsx`, `app/src/islands/Word.tsx`
  - `app/src/styles/reader.css`
- Test: `app/tests/unit/settings.test.ts`, `app/tests/unit/cards.test.ts`, `app/tests/e2e/settings.spec.ts`

**Interfaces:**
- Consumes: `openProgress` (Task 3), `level` (Task 4), `cardForTap` (Task 5).
- Produces:
  - `Settings` gains `tapped: boolean` (default `true`) and `newPerDay: 10 | 20 | 30 | 50` (default `20`). It stays `v: 1`, and old saved settings read with the defaults.
  - `wordClass(level: "new" | "learning" | "known", selected: boolean): string`, in cards.ts: `"w"`, `"w lrn"` or `"w kn"`, plus `" sel"`
  - The reader:
    - It loads its word cards once, and gives each old word the class of its lemma's level.
    - When an old word is opened and `tapped` is on, it calls `cardForTap` and saves the card.
    - Today's words are unchanged.
  - CSS: a `lrn` word's dots have half the contrast of a new word's, and a `kn` word has none.

- [ ] **Step 1: Write the failing tests.**

```ts
test("tapped and new cards a day default to on and 20", ...)
test("new cards a day other than 10, 20, 30 or 50 is the default", ...)
test("settings saved before Plan 3 read with the new defaults", ...)
test("a word's class follows its level", ...)            // wordClass
test("the review settings are kept", ...)                // e2e: untick "Add words I tap to my review", choose 30 -> reload -> kept
```

- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - The fieldset is titled "Daily review", with "New cards a day" (a select) and "Add words I tap to my review" (a checkbox).
  - `boot.js` needs no change, since neither field affects the first paint.
  - The reader imports progress dynamically, so the passage renders without waiting for it.
- [ ] **Step 4: Run** `npx vitest run` and `npm run build && npm run e2e -- --project chromium --trace off`. Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -m "feat(app): tapped words join review, and the dots fade as words are learned"`

### Task 7: The daily review

**Files:**
- Create: `app/src/pages/review.astro`, `app/src/islands/Review.tsx`, `app/src/styles/review.css`
- Modify: `app/src/layouts/Base.astro` (nav: Read · Course · Review · Search · Settings; Course comes in Task 8)
- Test: `app/tests/e2e/review.spec.ts`

**Interfaces:**
- Consumes:
  - `openProgress`, `todaysQueue`, `nextInSession`, `grade`, `preview`, `intervalLabel`, `minutesFor`, `cardFace`
  - `readSettings` and `loadVersion`
  - the outline (`getJson("course/outline.json", "content")`) and the catalog
- Produces:
  - **Before the start:** "Daily review" as the heading, "N cards today · about M minutes" and "Start".
  - **The empty state:** "Nothing to review today." It explains that words join when you finish a chapter's New words step or tap words while reading, with links to the course and the reader.
  - **A card:**
    - The front shows the Slavonic: the headword for a word card, and the line with the word marked. It has the question and "Show answer".
    - The back shows the meaning with its label (Dodson's lexicon · not yet checked), the grammar for a form card, the dictionary form, the source and "Report a mistake".
    - Then the two answers: "Missed it" and "Got it", each over its `intervalLabel`.
  - **The keyboard:** Space or Enter shows the answer, 1 is "Missed it" and 2 is "Got it". Focus moves to the new card's question.
  - **Saving:** each answer is saved before the next card shows. "3 of 12" and "Stop for now" are always there.
  - **The end:** "Done for today." and when the next card is due.
  - **Old bundles** load once per chapter, only for the cards being shown. A card without a face is skipped, kept, and left out of the count.

- [ ] **Step 1: Write the failing tests.**

```ts
test("an empty review says how words join it", ...)
test("a word tapped in the reader comes up in the review", ...)
     // MATT 6 in zogr: tap "Отьче" -> /review/: "1 card today · about 1 minute" -> Start -> "отьць" and the line
     // with Отьче marked -> Show answer -> "Usually translates Greek" -> "again in 1 minute" and "again in 10 minutes"
test("the review works from the keyboard", ...)          // Space, then 2, twice -> "Done for today."
test("a learned word's dots fade in the reader", ...)    // after Got it twice, Отьче has the class "lrn"
test("stopping keeps every card graded so far", ...)     // two taps -> grade one -> Stop for now -> reload -> 1 card
```

- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement** to the mockup's review card. Keep it calm: one card at a time, and the counts in the soft colour.
- [ ] **Step 4: Run** `npm run build && npm run e2e -- --project chromium --project phone --trace off`. Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -m "feat(app): the daily review, one card at a time"`

### Task 8: The course and a chapter's lesson, words and reading

**Files:**
- Create:
  - `app/src/lib/course.ts`
  - `app/src/pages/course.astro`, `app/src/pages/chapter.astro`
  - `app/src/islands/Course.tsx`, `Chapter.tsx`, `Lesson.tsx`, `Inline.tsx`, `Passage.tsx`, `Words.tsx`
  - `app/src/styles/course.css`
  - `app/tests/e2e/fixtures/course/03.json`
- Modify: `app/src/lib/refs.ts` (`chapterUrl`), `app/src/layouts/Base.astro` (the Course link)
- Test: `app/tests/unit/course.test.ts`, `app/tests/e2e/course.spec.ts`

**Interfaces:**
- Consumes: Tasks 1–5, `readUrl`, `chapterLabel`, `oldShown`, `getJson` and `DataError`.
- Produces:
  - Loaders:
    - `loadOutline()`
    - `loadCourseWords()` (`treebank/course.json`)
    - `loadChapter(n: number): Promise<CourseChapter | null>`: `course/NN.json` from `content`. It returns null on a 404 and rethrows other `DataError`s.
  - `chapterUrl(n: number, step?: Step): string`, giving `chapter/?n=3&s=lesson`
  - `type Step = "lesson" | "words" | "reading" | "exercises" | "check"`
  - `stepsDone(p?: ChapterProgress): Set<Step>`
  - `nextChapter(outline: CourseOutline, done: ChapterProgress[]): number | undefined`: the first stage-1 chapter with a step not done
  - `readingLabel(r: Reading, catalog: Catalog): string`: "Matthew 6:9–10", "Luke 18:13", "Psalm 50 (51):3–11", "Psalm 140 (141)"
  - `inline(text: string): Inline[]`, where `Inline = { text: string; lang?: "cu" | "grc"; em?: true; strong?: true; href?: string }`
    - Links become `readUrl`, `word/?l=…` or `chapterUrl` addresses.
    - Runs of Cyrillic letters (with their combining marks, and spaces between Cyrillic words) get `cu`. Runs of Greek get `grc`.
  - `groupsInRange(ch: OldChapter, ms: Manuscript, from?: number, to?: number): OldGroup[]`
  - **The course page:**
    - the four parts, with chapters 1–12 as links and each showing "N of 5 steps"
    - chapters 13–30 listed without links, marked "Later"
    - "Continue with chapter N" at the top
  - **The chapter page** has the mockup's five steps with ✓ for steps done, its title, and "Heard in church".
    - **Lesson:** the lesson's shown blocks, its `stepNote`, "Report a mistake", and "Done" (marks the step). A missing lesson says "This lesson is being written."
    - **New words:** the chapter's words from `course.json`, with headword, part of speech and meaning. One line says the meanings are the Greek each word usually translates, from Dodson's lexicon, not yet checked. The button "Add these N words to my review" adds word cards (skipping words already carded), marks the step, and says how many were added.
    - **Reading:** a link to the reader for each reading (`readUrl` at its first verse, in its manuscript). "Mark as read" adds the chapter's `forms` as form cards and marks the step.
    - **Exercises and Chapter check:** "being written" until Task 10.

- [ ] **Step 1: Write the failing tests.**

```ts
// unit
test("reading labels", ...)                     // the four examples above
test("inline markup: emphasis, links, and Slavonic and Greek tagged", ...)
     // "*Vocative*: Отьче [Matthew 6:9](read:MATT.6.9@zogr) πάτερ" -> em; "Отьче" lang cu; link href readUrl(...); "πάτερ" lang grc
test("steps done and the next chapter", ...)   // {n: 1, lesson, words} -> lesson and words; chapter 1 all done -> next is 2
test("a range's groups", ...)                   // with data: MATT 6 zogr 9-10 -> refs MATT 6.9 and MATT 6.10
// end to end
test("the course lists 30 chapters in four parts, 1–12 open and 13–30 later", ...)
test("a chapter's new words join the review", ...)
     // chapter 1: "Add these N words" (N from data/treebank/course.json) -> /review/: min(N, 20) cards today
test("a chapter with no content file says its lesson is being written", ...)
test("a lesson shows its table, and its Slavonic and Greek are marked", ...)    // fixture 03.json via page.route
test("drafts are hidden in the public build", ...)                            // a draft block in 03.json isn't there
test("an AI-checked lesson says it is not yet checked by a specialist", ...)
test("marking the reading read adds its forms to review", ...)
test("a chapter that can't be fetched offline says so and offers Try again", ...)   // route aborted
```

- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** The step shown is in the URL (`s=`), so Back works. The fixture is a short real lesson on the vocative, with every Slavonic form taken from the data.
- [ ] **Step 4: Run** `npx vitest run` and `npm run build && npm run e2e -- --project chromium --project phone --trace off`. Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -m "feat(app): the course and a chapter's lesson, new words and reading"`

### Task 9: Checking course content against the data

**Files:**
- Create: `app/src/lib/course-check.ts`
- Test: `app/tests/unit/course-check.test.ts`, `app/tests/unit/course-content.test.ts`

**Interfaces:**
- Consumes: `CourseChapter`, `Grammar` and `Passage` (Task 1), `FIELDS`, `Wording` and `markKey`, and the forms shards (`treebank/forms/<xx>.json`: `[spelling, morph, count]` per lemma).
- Produces:
  - `type CheckData`:
    - `lexicon: Lexicon`
    - `wording: Wording`
    - `chapter(c: string): OldChapter | undefined`
    - `forms(lemma: string): [string, string, number][] | undefined`
  - `fitsGrammar(morph: string, g: Grammar, wd: Wording): boolean`: every named field's word equals `wd.values[field][morph[FIELDS.indexOf(field)]]`
  - `checkChapter(ch: CourseChapter, d: CheckData): string[]`. Each problem names the file's chapter, the item id and what is wrong:
    - Every token id is a word of its chapter key in the passage's manuscript. Every `mark` and `find` answer lies in its passage's range.
    - Every lemma id is in the lexicon. A `review` with `t` names a word whose lemma exists.
    - `choose`: exactly one right option. With `about.grammar`, the right option's `markKey` is an attested form of `about.l` that fits the grammar. No wrong option is such a form.
    - `type`: `answers[0]` is attested in the same way. Every other answer has the same `fold` as `answers[0]`. No `wrong` text is an attested form that fits.
    - An option or answer written as an ending (`-и`) is checked as the end of such a form: a right ending ends some attested form that fits, and a wrong ending ends none.
    - `grammar`: one word marked. Exactly one right option. The right option's grammar fits the word, and no wrong option's grammar fits it.
    - `find`: with `grammar`, every answer fits it, and no other word in the range does.
    - `greek`: one word marked, linked to a Greek word. The right option's text, in NFC, is that word's form or its lemma (`greekText`). No wrong option is.
    - A lesson `example` and every `forms` entry name real words in range.
  - `course-content.test.ts` validates every `content/course/*.json` with ajv against its schema. With the data, it runs `checkChapter` and expects `[]`. It also checks that `course.json` covers chapters 1–30, and that the end-to-end fixtures pass the same checks.

- [ ] **Step 1: Write the failing tests** (synthetic chapters against the real data, skipped without it).

```ts
test("an unknown token or word id is reported", ...)
test("a grammar label that doesn't fit the word is reported", ...)       // Отьче marked as "nominative"
test("a find exercise that misses a word that fits is reported", ...)
test("a choose exercise needs exactly one right option", ...)
test("a typed form must be attested with the grammar it asks for", ...)
test("a wrong option that is in fact a right form is reported", ...)
test("a Greek option marked right must be the word's Greek", ...)        // Отьче's Greek is πάτερ / πατήρ
test("a clean chapter has no problems", ...)
test("every course file matches its schema and the data", ...)           // course-content.test.ts
test("the end-to-end fixtures pass the same checks", ...)
```

- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** The test file loads chapters with the `readData` helper.
- [ ] **Step 4: Run** `npx vitest run`. Expected: PASS. There are no course files yet beyond the outline, so the content test checks the outline, `course.json` and the fixtures.
- [ ] **Step 5: Commit.** `git commit -m "test(course): every course file is checked against the data"`

### Task 10: Exercises, the chapter check, and testing out of Part I

**Files:**
- Create:
  - `app/src/lib/exercise.ts`
  - `app/src/islands/Exercise.tsx`, `app/src/islands/Check.tsx`
  - `app/tests/e2e/fixtures/course/01.json`, `app/tests/e2e/fixtures/course/02.json`
- Modify:
  - `app/src/islands/Chapter.tsx`, `app/src/islands/Course.tsx` (testing out)
  - `app/tests/e2e/fixtures/course/03.json` (exercises and a check of each kind)
- Test: `app/tests/unit/exercise.test.ts`, `app/tests/e2e/exercises.spec.ts`

**Interfaces:**
- Consumes: `Exercise` and `ReviewRef` (Task 1), `wordCard`, `formCard` and `findWord` (Task 5), `Passage.tsx` (Task 8), `Keyboard`, and `reportUrl`.
- Produces:
  - `answerKey(s: string): string`, which is `markKey`: marks, case and letter variants ignored; ъ, ь, ѣ, ѫ, ѧ and the rest kept
  - `type Feedback = { right: boolean; why: string }`
  - The checkers:
    - `checkChoice(ex, i: number): Feedback`
    - `checkTyped(ex, input: string): Feedback`: the first accepted answer, else a listed wrong answer's `why`, else `other`
    - `checkFind(ex, t: string): Feedback`
    - `selfGrade(ex, same: boolean): Feedback`
  - `score(results: boolean[]): { right: number; of: number }`
  - `toReview(items: Exercise[], results: boolean[]): ReviewRef[]`: the missed check items' `review`
  - `addMissed(p: Progress, refs: ReviewRef[], now: number)`: a new card for each word not carded. A carded one gets `due = now`, so it comes back today.
  - **Exercise screen:** one item at a time, with its prompt and passage.
    - The answer: options as buttons, a text box with the letter keyboard, words of the passage as buttons, or an English box.
    - After answering, the explanation in a polite live region, "Report a mistake" for that item, then "Next".
    - A typed `translate` answer is compared with the model answer: "Mine says the same" or "Mine differs".
  - **The exercises step ends** with "N of M right" and marks the step.
  - **The check** works the same way, and ends with:
    - "N of 10 right"
    - "Review these" (each with its form) and their cards added
    - "Go on to chapter N+1" and "Try the check again"
  - **Testing out:** the course page offers "Already read Cyrillic? Test out of Part I" when chapters 1 and 2 have shown check items. It asks them all together.
    - With 80% right, it marks chapters 1 and 2's five steps done, and adds their words (`from: "test"`).
    - Otherwise it says "Part I is worth doing: you got N of M." and adds nothing.

- [ ] **Step 1: Write the failing tests.**

```ts
// unit
test("an answer typed without marks, or with another form of a letter, is right", ...)
     // answers ["Отьче"]: "отьче" and "ѻтьче" right; "отче" wrong unless listed
test("a known wrong answer gets its own explanation, and any other the general one", ...)
test("each option explains itself", ...)
test("missed check items become review", ...)            // toReview; addMissed: new card / due now
test("a score of 7 of 10", ...)
// end to end, with fixtures 01-03 served by page.route
test("a choose exercise explains the answer, right or wrong", ...)
test("a typed answer box has the letter keyboard", ...)
test("a find exercise takes a tap on a word of the passage", ...)
test("a translate exercise shows the model answer to compare with yours", ...)
test("the check shows the score and what to review, and you can move on either way", ...)
test("missed check items join the review", ...)
test("testing out of Part I marks it done and adds its words to the review", ...)
```

- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** The fixtures pass Task 9's checks (its fixture test covers them).
- [ ] **Step 4: Run** `npx vitest run` and `npm run build && npm run e2e -- --project chromium --project phone --trace off`. Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -m "feat(app): exercises with an explanation for every answer, the chapter check, and testing out"`

### Task 11: Export and import

**Files:**
- Create: `app/src/lib/backup.ts`, `app/src/islands/ProgressPanel.tsx`
- Modify: `app/src/islands/Settings.tsx` (a "Your progress" fieldset), `app/src/islands/Review.tsx` (the reminder)
- Test: `app/tests/unit/backup.test.ts`, `app/tests/e2e/progress.spec.ts`

**Interfaces:**
- Consumes: `Progress` and `StoredCard` (Task 3), and `readSettings` and `writeSettings`.
- Produces:
  - `type Backup = { format: "iskoni-progress"; schema: 1; exported: string; app: string; settings: Settings; cards: StoredCard[]; chapters: ChapterProgress[] }`
  - `makeBackup(p: Progress, s: Settings, now: Date, app: string): Promise<Backup>`
  - `readBackup(text: string): { ok: true; backup: Backup; skipped: number } | { ok: false; why: "not-iskoni" | "newer" }`
    - A card or chapter that doesn't fit the format is skipped and counted.
    - Settings are read as `readSettings` reads them.
  - `mergeCard(mine: StoredCard | undefined, theirs: StoredCard): StoredCard`: the one with the later `last_review` (a card never reviewed is earliest). A tie keeps mine.
  - `mergeChapter(mine, theirs)`: a step done in either counts as done, with the earlier time. For `exercises` and `check`, the later `at` wins.
  - `importBackup(p: Progress, b: Backup): Promise<{ cards: number; chapters: number }>`
  - The file is named `iskoni-progress-YYYY-MM-DD.json` and downloaded through a Blob link, which works in the copy that opens from its folder too.
  - **"Your progress"** in Settings:
    - "Save my progress to a file", and "Load progress from a file" (`accept=".json,application/json"`)
    - the result in a live region: "Loaded 120 cards and 4 chapters." or the plain reason
    - where progress is kept: "on this device", or "only while this page is open" when `kept` is "page"
    - whether the browser agreed to keep it
    - "On an iPhone, Safari can clear a site's data after about a week without a visit. Adding Iskoni to your Home Screen keeps it, and saving to a file keeps a copy."
  - The review's end screen reminds once: "Your progress lives only in this browser. Save it to a file now and then, in Settings." This shows when there are 20 or more cards and none has been saved for 30 days. Meta `"exported"` records each save.

- [ ] **Step 1: Write the failing tests.**

```ts
// unit
test("progress saved and loaded comes back the same", ...)            // round trip through a fresh progress
test("the more recent review of a card wins, and a tie keeps this device's", ...)
test("a chapter step done on either device counts as done", ...)
test("a file that isn't Iskoni's progress changes nothing and says so", ...)   // "not-iskoni"; nothing written
test("a file from a newer Iskoni asks for the newest version first", ...)       // schema 2 -> "newer"
test("a damaged card is skipped and counted", ...)
// end to end
test("progress saved to a file comes back in a fresh browser", ...)
     // tap a word and grade it, finish chapter 1's words -> Save -> new context -> Load -> the same review count and steps
test("a file that isn't Iskoni's progress is refused with a plain message", ...)
```

- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - The message for "newer" reads: "This file was made by a newer Iskoni. Reload Iskoni to get the newest version, then load the file again."
  - The message for "not-iskoni" reads: "This file isn't an Iskoni progress file. Nothing was changed."
- [ ] **Step 4: Run** `npx vitest run` and `npm run build && npm run e2e -- --project chromium --project phone --trace off`. Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -m "feat(app): save progress to a file and load it on another device"`

### Task 12: Home, offline, the copy from its folder, and the quality gates

**Files:**
- Modify:
  - `app/src/islands/Home.tsx` and `app/src/lib/home.ts`
  - `app/scripts/sw.mjs` (precache `data/treebank/course.json`)
  - `app/scripts/standalone.mjs` (the new pages, if its page list isn't generic)
  - `app/tests/e2e/{home,offline,a11y,privacy}.spec.ts`, `app/tests/standalone/standalone.spec.ts`
  - `README.md`
- Test: the files above

**Interfaces:**
- Consumes: everything above.
- Produces:
  - **Home** gains one quiet line above the books:
    - "New to Old Church Slavonic? Start the course" for a newcomer
    - "Continue with chapter N · N cards to review" once there is progress
    - Progress loads by dynamic import, so the first-visit budget is unchanged.
  - **Offline:** the course page, a chapter's words and the review work offline after one visit. Reading lines that were never saved show their words alone (Task 5).
  - **The copy from its folder** opens the course, a chapter's words and the review. It keeps progress across a reload in Chromium.
  - **The accessibility test** covers:
    - the course
    - a chapter's lesson, words, and an exercise with its feedback
    - the check's result
    - the review's front, back and empty state
    - light and dark modes
  - **The privacy test's flows** include a review and an exercise.
  - **README:** "The course and your progress" says:
    - where progress lives
    - how to save it to a file
    - how course content is checked and what the statuses mean
    - how to make the review build (`PUBLIC_ISKONI_DRAFTS=1 npm run build`)

- [ ] **Step 1: Write the failing tests.**

```ts
test("the home page offers the course to a newcomer, and continues where you left off", ...)
test("the course, a chapter's words and the review work offline after a visit", ...)   // Chromium only, as offline.spec
test("the copy from its folder runs the course and keeps progress", ...)
test("no accessibility violations", ...)       // the new screens above added to the existing list
```

- [ ] **Step 2: Run them.** Expected: FAIL where the earlier tasks left gaps. Fix each gap in its own task's files, with a test that failed first.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** these, then push the branch so CI runs all five browser projects:
  - `npx vitest run`
  - `npm run build`
  - `npm run e2e -- --project chromium --project phone --trace off`
  - `npm run standalone && npm run e2e:standalone -- --trace off`
  - `node scripts/budget.mjs dist`

  Expected: all green, with both budgets printed under their limits.
- [ ] **Step 5: Commit.** `git commit -m "feat(app): the course from the home page, offline and in the copy from its folder"`
