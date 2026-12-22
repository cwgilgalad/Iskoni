# Iskoni Course Content Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Everything Stage 1 still lacks, so that v1.0 can ship:
- the lessons, guide notes, exercises and checks of chapters 1–12
- checked meanings for the course's 333 words
- full notes on today's words of the Stage 1 readings, with their grammar checked
- a numbered, typed and explained difference for every change between those readings' old and today's words
- the story of the language
- the review build's links to the file to correct, and a gate that keeps an unfinished Stage 1 out of a release

**Architecture:**
- **First the checks and formats, then the writing.**
  - Tasks 1–9 build what the content needs: a stricter course check, fingerprints that tie each check to what was checked, and the formats and screens for guide notes, meanings, the story, today's words and differences. They also add the report and the gate.
  - Tasks 10–22 write the content, one chapter at a time. Each item is checked by the build and then by a second AI.
- **Our writing stays in `content/`** (CC BY-SA 4.0), naming data by id only, and the browser puts it together with the data at run time.
- **Our hand work on today's words extends the treebank's annotation**, so it lives in `data-src/treebank/today/`, under the treebank's license, and the pipeline merges it into `data/treebank/links/`.
- **Every item records its own check.** The record holds a fingerprint of what was checked, so an item changed afterwards fails the build until it is checked again.

**Tech Stack:** Plans 1–3's stack, with nothing new to install. One new pinned font: Noto Sans Glagolitic, from google/fonts at the commit `fonts.json` already pins.

**Spec:** `docs/design/2026-12-11-iskoni-design.md`, approved 11 December 2026. It was updated in Plan 3 Task 1 with your checking decision of 15 December 2026. This plan implements:
- **"The course"**: the content of chapters 1–12.
- **"Reading"**: guide notes.
- **"Today's text, word by word"**: notes on today's words, with carried grammar checked and unmatched words tagged by hand.
- **"Old and new"**: differences, and the story of the language.
- **"Study tools"**: exercises "drafted from the data's tables of forms", with "the build checks every answer against the data".
- **"Content model"**: dictionary word (meaning and its status), difference, note and chapter (guide task).
- **"Quality"**: the review build, the release gate, and the share of notes checked.
- **"Stages"**: Stage 1, done when "Every item in chapters 1–12 has passed the checks, and the tests pass on a phone and a laptop."

**This is Plan 4 of 4 for Stage 1.** It was written against `claude/course-engine` at `8c8937a` (Plan 3, not yet merged into main), on a new branch, `claude/course-content`. After it, v1.0 is ready for you to release when you choose. There is no deployment, tag or announcement in this plan: "I don't want a release until we can do v1.0" (15 December 2026).

## Decisions this plan makes (please check these)

1. **Where our work lives.**
   - Lessons, meanings, difference notes and the story go in `content/`.
   - Hand-made pairs and grammar for today's words go in `data-src/treebank/today/`, under the treebank's license. The spec already puts "the grammar carried to today's words" there.
2. **A check is tied to what was checked.** Each record holds a fingerprint of its item. Edit the item and the build fails, saying "changed since it was checked", until the item is checked again or set back to draft.
3. **The second AI.**
   - It checks each chapter twice: first the chapter file with its meanings, then its readings' today's words and differences.
   - It runs on the most capable model.
   - It reads only free, public sources online, and records only the sources it actually opened.
   - It never edits files. A script applies its verdicts, and that script changes only statuses.
   - Its brief is published in the repository, and the Sources page links to it.
4. **Differences are numbered verse by verse.**
   - Every pair of old and today's words that differ belongs to exactly one numbered difference.
   - Differences that share an explanation share a note: for example, the accents of a whole verse are one difference.
5. **Today's words in the Stage 1 readings are checked whole, verse by verse.**
   - Each verse's pairs and grammar are fixed in the hand-made file and checked together.
   - Today's headword (the dictionary form in today's spelling) shows only where its word has been checked, and the pipeline prefers checked words when it chooses one.
6. **Meanings.** Each course word gets a short English meaning, and a longer note where its senses need one. They are written in our own words, from the Greek and the contexts, and are never copied from a dictionary.
7. **Guide notes.** There is one per reading. It shows in the reading step, and on the reading screen under the verses it is about when you open them from the chapter. Some guide notes have an answer you can reveal.
8. **Pronunciation in Part I is given in plain English respellings**, such as "like the *oo* in *food*", not in phonetic symbols. Every reader can use them, and every font shows them.
9. **Steps still being written** (deferred Minor 11): no change. At v1.0, every step of chapters 1–12 is written, and the gate checks this.
10. **Offline, a chapter not yet written says "being written"**, not "isn't saved on this device" (deferred Minor 2).

## Global Constraints

Every constraint of Plans 2 and 3 still holds: licenses, privacy, fonts, targets, budgets, accessibility, look, paths, room for an iOS app, versions and commits. In particular:

- **Licenses.** "No file mixes material under two licenses, and the browser puts them together at run time."
  - `content/`: "CC BY-SA 4.0: our lessons, notes, meanings, exercises, grammar wording". Content names data by id only (lemma ids, token ids, today's word ids, chapter keys and verse keys), and its Slavonic words are written by us.
  - `data/treebank/`: CC BY-NC-SA 4.0, including "the grammar carried to today's words". This "name[s] today's words by ID only, while the text itself stays in `data/ponomar/`".
  - `scripts/check-licenses.mjs` enforces this.
- **Statuses** (spec, "Quality"):
  - "Our own lessons, exercises and notes have one of three statuses: draft, AI-checked or checked."
  - "A draft becomes AI-checked once the build has checked every Slavonic form and grammar label in it against the data, and a second AI has checked it against published grammars and dictionaries."
  - "AI-checked items are shown, saying 'Not yet checked by a specialist'."
  - "Drafts never appear in the public app."
- **The review build.** "A review build of the same app shows drafts, clearly marked, each with a link to the file to correct."
- **"Statuses live in the content files."**
- **The release gate.** "A chapter ships only when everything in it has passed the checks."
- **"Reviewers record the reference they checked against, and never copy from copyrighted dictionaries."**
- **"Report a mistake"** is on every note: guide notes, meanings, today's notes, differences and story sections too.
- **"Each build reports counts, the share of old and new words matched, and the share of notes checked."**
- **Failures:**
  - "Taking sides between jurisdictions, calendars or traditions. The app describes usage and cites its sources."
  - "Burying people in detail. The short answer always comes first."
  - "A polished app that teaches errors. Accuracy outranks features."
- **Exercises.**
  - "Every answer, right or wrong, gets an explanation."
  - "Wrong choices are real mistakes learners make, so each explanation teaches something."
- **Differences.** "Each difference between an old verse and today's gets a number in the comparison, one of five types, and a short explanation. The explanation links to the part of the story of the language that accounts for it."
  - The type labels are "Sound and spelling", "Marks", "Forms", "Words" and "Text".
- **Today's words.**
  - Each note gives "meaning, dictionary form and grammar. When the word is the same as in the old text, the note says so and links the two."
  - "Notes for today's text start by carrying the scholars' grammar across from the matching old word. Then they're checked. Words with no old match are tagged by hand."
- **The story.** "It describes rather than takes sides: the Old Believers' books, for example, are explained, not judged."
- **Decisions in the spec:**
  - "Part I teaches two pronunciations: the reconstructed sound of the old language, and how the same letters are read in church today."
  - Traditional English (King James and Brenton) by default.
- **Accessibility.**
  - Every new screen works by keyboard and screen reader.
  - It passes axe for WCAG 2.1 AA in light and dark mode.
  - It works at 320 pixels wide.
  - It uses `lang="cu"` and `lang="grc"`.
- **Budgets.** The first visit stays under 250 KB compressed. Everything offline stays under 15 MB.
- **Privacy.** "The app makes no requests to anyone else at run time."
- **Git.**
  - Push only `claude/course-content`.
  - No merge, push to main, release or tag.
  - No model identifiers in any file.
  - Commits end with the attribution lines this session supplies.

## Review Focus

1. **An item edited after it was checked.** People expect an item that says it was checked to be the version that was checked. Task 1 tests `an item changed after its check is reported`.
2. **A draft of a new kind reaching the public app.** This covers guide notes, meanings, story sections, today's words and differences. People expect none to show publicly, and each to show in the review build with its file link. Tests:
   - Task 4: `a draft guide note is hidden in the public build`
   - Task 5: `a draft meaning shows only in the review build`
   - Task 6: `draft sections are hidden in the public build`
   - Task 7: `an unchecked today's word keeps the short note`
   - Task 8: `draft differences are hidden in the public build`
3. **Reading in another manuscript than the one the differences compare.** People expect to be told which manuscript the differences compare, and never to see numbers on words they don't apply to. Task 8 tests `with Codex Marianus shown, Matthew 6:9's differences say they compare Codex Zographensis`.
4. **A new file not saved offline** (meanings, links or differences). People expect the reader to keep working, with the Greek meaning or the short note in its place. Tests:
   - Task 5: `a word note whose meanings can't be fetched shows the Greek meaning`
   - Task 7: `a today's word whose links can't be fetched keeps the short note`
   - Task 8: `differences that can't be fetched leave today's text readable`
5. **The new boxes at phone width and with a screen reader.** This covers the guide box, the list of differences, today's note and the story page. People expect them to be usable at 320 pixels and clean under axe. Tasks 4, 6, 7 and 8 run axe on them in the phone project.

---

## File Structure

```
content/                                   CC BY-SA 4.0, ours
  course/01.json … 12.json                 the chapters (Tasks 11–22)
  meanings.json                            checked meanings, by lemma id (Task 5)
  story.json                               the story of the language (Tasks 6 and 10)
  differences/index.json, common.json      which chapters have differences; shared explanations (Task 8)
  differences/<BOOK>/<n>.json              differences, by verse (Task 8 on)
data-src/treebank/today/<BOOK>/<n>.json    hand-made pairs and grammar of today's words, checked (Task 7 on)
docs/checking/ai-check.md                  the second AI's brief (Task 2)
pipeline/
  schemas/{meanings,story,differences,differences-common,differences-index,today}.schema.json
  src/iskoni_data/today.py                 loading, checking and merging the hand-made file
  src/iskoni_data/fingerprint.py           the fingerprint, as app/scripts/fingerprint.mjs computes it
  tests/test_today.py, tests/vectors/fingerprint.json
app/
  scripts/fingerprint.mjs (+ .d.mts)       fingerprints of items
  scripts/mark-checked.mjs                 applies the second AI's verdicts to a file
  src/lib/course-check.ts                  every check of our content (extended)
  src/lib/meanings.ts, today.ts, differences.ts, content-report.ts
  src/islands/StatusLine.tsx, Guide.tsx, Story.tsx, Differences.tsx
  src/pages/story.astro
  tests/unit/{fingerprint,mark-checked,meanings,today,differences,content-report}.test.ts, course-gate.test.ts
  tests/e2e/{guide,story,today,differences,chapters}.spec.ts
  tests/e2e/fixtures/{meanings.json,story.json,differences/…}
```

## Formats

These are the formats that Tasks 1–9 build and that Tasks 10–22 write to. A field marked `?` is optional.

```jsonc
// Every item of ours (lesson, guide note, exercise, check item, meaning, story section, difference, common note,
// unit of today's words) carries:
"status": "draft" | "ai-checked" | "checked",
"checked?": {"by": "ai" | "specialist", "name?": "…", "refs": ["…"], "date": "YYYY-MM-DD", "hash": "…"}
// hash: the item's fingerprint when it was checked, which is the first 16 hex digits of the SHA-256 of its
// canonical JSON (keys sorted by code point, no spaces, UTF-8), leaving out "status" and "checked".
// "name" is required when by is "specialist".

// Any file of ours with Slavonic in it may say which words it uses that the data's texts lack:
"cited?": [{"text": "фрьтъ", "why": "the name of the letter ф"}]

// content/course/NN.json gains:
"guide?": [{"c": "MATT 6", "from": 9, "to": 10, "ms": "zogr",     // exactly one of the chapter's readings
            "text": inline, "answers?": [token ids], "grammar?": Grammar, "why?": inline,
            "status", "checked?"}]                                  // answers need why; grammar needs answers
// and a table may say what its cells are:
{"table": {"caption?", "head", "rows",
           "forms?": {"l?": lemma id, "rows?": [Cell | null], "cols?": [Cell | null]}}}
// Cell = {"l?": lemma id, "grammar?": Grammar}. A cell's dictionary word is its column's l, else its row's, else the
// table's. Its grammar is its row's and its column's together. A null row or column holds labels, not forms. A
// form cell holds one or more forms or endings, split by ", " or " / ", and a form starting with * is a
// reconstruction.

// content/meanings.json
{"schema": 1, "cited?": […], "words": {"L18ab257755": {"short": "father", "more?": inline, "status", "checked?"}}}
// short: at most 40 characters, plain text

// content/story.json
{"schema": 1, "title": "The story of the language", "cited?": […],
 "sections": [{"id": "sounds", "h": inline, "blocks": [LessonBlock], "status", "checked?"}]}
// The section ids, in order: mission, alphabets, manuscripts, sounds, recensions, marks, revisions,
// old-believers, elizabeth, today

// content/differences/index.json    {"schema": 1, "chapters": ["MATT 6", …]}
// content/differences/common.json   {"schema": 1, "cited?": […], "notes": {"accents": Note, …}}
// content/differences/MATT/6.json
{"schema": 1, "chapter": "MATT 6", "cited?": […], "verses": {"MATT 6.9": [Item, …]}}
// keyed by the first verse of the links unit
// Note = {"t": "sound" | "marks" | "forms" | "words" | "text", "text": inline, "more?": inline, "story": section id,
//         "status", "checked?"}
// Item = {"n": [today's word ids], "o": [old word ids], "status", "checked?"}, plus either the Note fields t, text,
//        more? and story, or {"is": common note id}

// data-src/treebank/today/MATT/6.json: CC BY-NC-SA 4.0, like the treebank
{"schema": 1, "chapter": "MATT 6",
 "units": {"MATT 6.9": {"pairs": [{"o": [old ids], "n": [today ids], "t": "same" | "marks" | "sound" | "forms"
                                   | "words" | "text"}],
                        "tags": {"MATT.6.9:1": {"l": lemma id, "p": "Df", "m": "---------n"}},
                        "status", "checked?"}}}
// A unit here replaces the build's pairs and tags for the links unit with the same first verse. Its pairs hold
// each of that unit's old and today's words exactly once, and its tags give every today's word its grammar.

// data/treebank/links/<BOOK>/<n>.json, as the build now writes it: a pair's "by" may be "hand"; a tag's "t" is the
// type of its pair, and "from" is left out for a word with no old match; a unit with hand work carries its
// "status" and "checked".
// data/treebank/headwords.json gains "checked": [lemma ids whose today's headword is a word of a checked unit].

// Inline text gains one link kind: [the sounds that changed](story:sounds)
```

## How content is written and checked (Tasks 10–22)

**Writing rules.**
- **Draft from the data.**
  - Forms in tables and exercises come from the forms files (`treebank/forms/`) and the chapter's readings.
  - Use the reading's own words wherever they show the point.
- **Short answer first.**
  - A lesson opens with what the chapter teaches, in two or three sentences.
  - Each note's first line is the answer, and detail goes in More.
- **Lessons.**
  - 300–900 words, with 2–5 headings.
  - At least one example from the reading.
  - From chapter 3 on, at least one table of forms with a `forms` spec.
- **Exercises.**
  - 6–10 exercises, of at least four kinds.
  - Every option and answer has an explanation that teaches something.
  - Wrong options are real learner mistakes: another case, another stem's ending, the modern form, or a word that looks alike.
- **Check.** 8–12 items on the chapter's grammar, each with `review` naming what joins review when missed.
- **Guide notes.** One per reading: one small task tied to the chapter's grammar, answerable on the reading screen. Tapping a word shows its grammar.
- **Forms.** 5–15 words of the reading that show the chapter's grammar.
- **Meanings.**
  - One for each of the chapter's words in `data/treebank/course.json`.
  - `short` names the main sense in plain English, at most 40 characters. `more` is for words with several senses or uses.
  - Write them from the Greek and the contexts. Never copy a dictionary's wording.
- **Today's words.** Every unit of the chapter's new verses:
  - every pair right
  - every word's dictionary word and grammar right for that word in that verse
- **Differences.**
  - Every differing pair of those units belongs to one numbered difference.
  - A verse's accents and breathings are one difference.
  - A change that recurs is a common note.
- **English.** Translations and model answers follow the traditional wording (King James, Brenton), and "thou" and "ye" mirror the Slavonic singular and plural.
- **Part I.** Every letter gets both pronunciations, in plain English respellings.
- **Story links.** History or theology goes through `story:` links. Describe and cite, and never take sides.

**The second AI check.** These rules apply to every content task.
1. Run the build's checks first. The second AI sees only files that pass them.
2. Dispatch the reviewer with the Agent tool on model `opus`. It gets:
   - the brief, `docs/checking/ai-check.md`
   - the paths of the files and items to check
   - the data folder `app/public/data`
   - where to write its verdicts: a file in this plan's workspace, `verdicts-<task>-<n>.json`
3. Fix every item it fails, run the checks again, and send the fixed items back to the same reviewer with SendMessage, until it passes every item.
4. Apply the verdicts with `node app/scripts/mark-checked.mjs <file> <verdicts.json>`. Never write a status or a check record by hand.
5. If a source the brief names is blocked by this environment, stop and ask before changing any setting.

The verdicts file:

```json
{"date": "2027-01-04",
 "pass": {"lesson": ["Leskien, Handbuch (1922), §… (archive.org)", "SJS, s.v. отьць (gorazd.org)"]},
 "fail": {"e3": "the option господе is called a mistake, but its explanation names the wrong stem"}}
```

Item names: in a chapter file, `lesson`, `guide:<n>` (counting from 1) and exercise or check ids. In `meanings.json`, lemma ids. In a differences file, `<verse> #<n>`, such as `MATT 6.9 #2`, and `common:<id>` in common.json. In the story, section ids. In a today's file, unit keys such as `MATT 6.9`.

---

### Task 1: The stricter course check, fingerprints, and marking items checked

This is the Plan 3 review's I2 (your ruling: option (a)), done before any lesson is written.

**Files:**
- Create:
  - `app/scripts/fingerprint.mjs` and `app/scripts/fingerprint.d.mts`
  - `app/scripts/mark-checked.mjs`
  - `pipeline/tests/vectors/fingerprint.json`
- Modify:
  - `pipeline/schemas/course-chapter.schema.json`: `cited`, the table's `forms`, and `checked.hash`
  - `app/src/lib/course.ts`: export the `CU` letter class
  - `app/src/lib/course-check.ts`, `app/tests/unit/check-data.ts`
  - `app/src/lib/types.gen.ts` (by `npm run types`) and `app/src/lib/types.ts`
  - `app/tests/e2e/fixtures/course/{01,02,03}.json`: hashes and citations
- Test: `app/tests/unit/fingerprint.test.ts`, `app/tests/unit/course-check.test.ts`, `app/tests/unit/mark-checked.test.ts`

**Interfaces:**
- Produces:
  - `fingerprint(item: object): string`: 16 hex digits, as in Formats. `canonical(value: unknown): string`.
  - `CheckData.attested(key: string): boolean`: whether a mark key (`markKey`) is the key of any old word's `rd` or `ms`, or of any today's word's `f`. `check-data.ts` builds it once from every old and Elizabeth Bible chapter.
  - `type SlavonicWord = { text: string; kind: "word" | "letter" | "ending" | "stem" | "reconstruction" }`
  - `slavonicWords(text: string): SlavonicWord[]`. It reads `plainText(text)`, each run of the `CU` class with its marks:
    - a `*` just before it makes a reconstruction
    - a `-` just before it makes an ending
    - a `-` just after it makes a stem
    - one letter with its marks, or оу, is a letter
    - anything else is a word
  - `unaccounted(texts: readonly string[], attested: (key: string) => boolean, cited: ReadonlySet<string>): string[]`: the words of kind `word` whose mark key is neither attested nor the mark key of a cited text. Each is listed once, in order.
  - `checkChapter` reports, besides Plan 3's problems:
    - `the Slavonic word <w> is in none of the data's texts: cite it, or mark it as an ending, a stem or a reconstruction`
      - The check covers every inline text, every `choose` option, the first `type` answer and every wrong answer.
      - Other spellings of a typed answer are what learners may type, and aren't checked.
    - `the cited word <w> is in the data's texts` and `the cited word <w> is used nowhere in this file`
    - for a table with `forms`:
      - `the table's cell <text> (row <r>, column <c>) isn't an attested form of <headword> that is <grammar>`, or the same with "ends no attested form". This reuses the matching of forms and endings in `attested()`.
      - `the table's cell (row <r>, column <c>) has no dictionary word or no grammar`
      - `the table's forms give <k> columns for <m>`
    - `changed since it was checked: check it again, or mark it draft`, where an `ai-checked` or `checked` item's `checked.hash` isn't its fingerprint
  - `mark-checked.mjs <file> <verdicts.json>`, run from the repository root:
    - It sets each passed item's `status` to `ai-checked` and `checked` to `{"by": "ai", "refs", "date", "hash": fingerprint(item)}`.
    - It writes the file back as two-space JSON with a final newline, and prints what it marked.
    - It exits 1 and writes nothing for: a verdicts file without a date, an item name the file doesn't hold, or a passed item whose status is `checked` (a specialist's check is never replaced).
    - Here it knows chapter files. Tasks 4–8 teach it the other kinds, each with a test.

- [ ] **Step 1: Write the failing tests.**

```ts
test("the fingerprint leaves out status and checked, and ignores the order of keys", () =>
  expect(fingerprint({ status: "draft", a: 1, b: ["ѫ"] }))
    .toBe(fingerprint({ b: ["ѫ"], a: 1, status: "ai-checked", checked: { by: "ai", refs: ["x"], date: "2027-01-01", hash: "0" } })));
test("any change to what was checked changes the fingerprint", ...)   // {a: 1} vs {a: 2}; {a: [1, 2]} vs {a: [2, 1]}
test("the fingerprint matches the vectors shared with the pipeline", ...)
     // vectors("fingerprint.json"): items with Cyrillic, combining marks, a Glagolitic letter from U+1E000–U+1E02F,
     // nested arrays and integers, each with its fingerprint; every one matches, and each is /^[0-9a-f]{16}$/
test.skipIf(!hasData)("an item changed after its check is reported", ...)
     // clean() with every record's hash set by fingerprint passes; then e1's prompt is edited:
     // the problems include "chapter 3, e1: changed since it was checked: check it again, or mark it draft"
test.skipIf(!hasData)("a lesson's Slavonic words are found in the data's texts, cited, or marked", ...)
     // {p: "Отьче нашь, ст҃и́тсѧ, the ending -е, the stem ст҃-, the letter ѫ, *дѹша"} passes;
     // {p: "кракозѧбра"} reports "the Slavonic word кракозѧбра is in none of the data's texts: …";
     // with cited [{text: "кракозѧбра", why: "…"}] it passes
test.skipIf(!hasData)("a cited word the data's texts have, or one the file never uses, is reported", ...)
     // cited Отьче -> "the cited word Отьче is in the data's texts"; cited фрьтъ unused -> "… is used nowhere in this file"
test.skipIf(!hasData)("a table of forms is checked cell by cell against the attested forms", ...)
     // table head ["", "Singular"], rows [["Nominative", "отьць"], ["Vocative", "отьче"]],
     // forms {l: FATHER, rows: [{grammar: {case: "nominative"}}, {grammar: {case: "vocative"}}], cols: [null, {grammar: {number: "singular"}}]}
     // passes; with "отьць" in the vocative row it reports
     // "the table's cell отьць (row 2, column 2) isn't an attested form of отьць that is vocative singular"
test.skipIf(!hasData)("Slavonic options and answers are checked even with no dictionary word to ask about", ...)
     // a choose item without about, with the option "кракозѧбра" -> reported as not in the data's texts
test("marking a chapter's items records the AI check with each item's fingerprint", ...)
     // tmpDir with a chapter file (lesson and e1 drafts) and verdicts {date, pass: {lesson: ["Ref A"]}, fail: {e1: "…"}}:
     // after the script, lesson is ai-checked with {by: "ai", refs: ["Ref A"], date, hash: fingerprint(lesson)}; e1 is still a draft
test("marking refuses an unknown item and never replaces a specialist's check", ...)
     // pass {e9: […]} -> exit 1, file unchanged; a "checked" item in pass -> exit 1, file unchanged
```

- [ ] **Step 2: Run them.** `cd app && npx vitest run tests/unit/fingerprint.test.ts tests/unit/course-check.test.ts tests/unit/mark-checked.test.ts`. Expected: FAIL, because the modules and the new checks don't exist.
- [ ] **Step 3: Implement.**
  - `fingerprint.mjs` uses `node:crypto`. Only tests and scripts import it, never the app.
  - Make the vectors' fingerprints with the new module, and check two of them by hand with `sha256sum` on their canonical JSON.
  - In the schema, `hash` (`^[0-9a-f]{16}$`) is required in `checked`.
  - Set the e2e fixtures' records with `mark-checked.mjs` (verdict refs: `["fixture for the end-to-end tests"]`). Cite any of their Slavonic the data lacks.
- [ ] **Step 4: Run** `npx vitest run`, `npm run check` and `npx playwright test tests/e2e/course.spec.ts tests/e2e/exercises.spec.ts`. Expected: all pass. The fixtures still pass `course-content.test.ts`.
- [ ] **Step 5: Commit.** `git commit -m "feat(course): the stricter course check, fingerprints, and marking items checked"`

### Task 2: Status lines that link to the file to correct, and the second AI's brief

**Files:**
- Create: `app/src/islands/StatusLine.tsx`, `docs/checking/ai-check.md`
- Modify:
  - `app/src/lib/status.ts`
  - `app/src/islands/{Lesson,Exercise}.tsx`
  - `app/src/pages/sources.astro`, whose `h2#checked` is the "How the course is checked" section
- Test: `app/tests/unit/status.test.ts`, `app/tests/e2e/sources.spec.ts`

**Interfaces:**
- Consumes: `REPO` from `app/src/lib/report.ts`
- Produces:
  - `fileUrl(path: string): string`, which is `${REPO}/blob/main/${path}`
  - `statusParts(item: { status: Status; checked?: Checked }, path: string, drafts = DRAFTS): { note: string; how?: string; fix?: { href: string; path: string } }`:
    - `note` is `statusNote(item)`
    - `how` is `pageUrl("sources/#checked")` for `ai-checked` and `checked`
    - `fix` is there only for a draft in the review build
  - `<StatusLine item path />` renders one line: the note, then " · How the course is checked" when there is `how`, then " · Correct it in <path>" when there is `fix`. Lessons, exercises and check items use it now, and every new kind of note uses it later.
  - **The brief**, `docs/checking/ai-check.md`, is public. Its sections:
    - **The role.** You are the second check, after the build. The build has already checked every form and grammar label against the data. You check what the data can't: that meanings, explanations, grammar descriptions, pairings and history are true, and that they say what published grammars and dictionaries say.
    - **What to check, by kind:**
      - lessons and explanations: true, clear, the short answer first
      - wrong options: real mistakes, with their explanations right
      - meanings: right for the word's uses in the Gospels and Psalter
      - today's words: each word's dictionary word and grammar right in its verse, and each pair right
      - differences: the pairs, the type, and an explanation that is true and links to the right section of the story
      - story sections: facts right, described rather than judged
      - anything touching theology, jurisdictions, calendars or the Old Believers: never taking a side
    - **The sources.** Free and public, with their addresses:
      - the Slovník jazyka staroslověnského (SJS), on gorazd.org
      - Miklosich, *Lexicon palaeoslovenico-graeco-latinum* (1862–65), scanned
      - Sreznevsky, *Материалы для словаря древнерусского языка* (1893–1912), scanned
      - Leskien, *Handbuch der altbulgarischen (altkirchenslavischen) Sprache*, its public-domain editions, scanned
      - Дьяченко, *Полный церковно-славянский словарь* (1899), scanned, for today's words
      - the Православная энциклопедия, at pravenc.ru, for history and liturgy
      - the data itself, and the Greek texts
    - **The rules:**
      - Record in `refs` only sources you opened, with their entry, page or section.
      - Fail anything you couldn't check against a source.
      - Never copy a dictionary's wording into a suggestion.
      - Don't edit files.
      - Answer with the verdicts JSON above.
  - The Sources page's "How the course is checked" gains a link to the brief and the list of the sources the second AI uses.

- [ ] **Step 1: Write the failing tests.**

```ts
test("a draft in the review build links to the file to correct", () =>
  expect(statusParts({ status: "draft" }, "content/course/03.json", true)).toEqual({
    note: "Draft: not checked",
    fix: { href: "https://github.com/cwgilgalad/Iskoni/blob/main/content/course/03.json", path: "content/course/03.json" } }));
test("a checked item links to how the course is checked, and to no file", ...)
     // ai-checked -> {note: "Not yet checked by a specialist", how: pageUrl("sources/#checked")}, no fix
```
In `sources.spec.ts`, add `the Sources page names the sources the second AI checks against`. It expects:
- links named "Slovník jazyka staroslověnského" and "Православная энциклопедия"
- a link to `docs/checking/ai-check.md`

- [ ] **Step 2: Run them.** `npx vitest run tests/unit/status.test.ts` and `npx playwright test tests/e2e/sources.spec.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `statusParts`, `StatusLine`, the brief, and the Sources section. Replace the status lines in `Lesson.tsx` and `Exercise.tsx`.
- [ ] **Step 4: Run** `npx vitest run`, `npm run check`, and `npx playwright test tests/e2e/sources.spec.ts tests/e2e/course.spec.ts tests/e2e/exercises.spec.ts tests/e2e/a11y.spec.ts`. Expected: all pass.
- [ ] **Step 5: Commit.** `git commit -m "feat(course): status lines with the file to correct, and the second AI's brief"`

### Task 3: Fonts that show every letter our content uses

**Files:**
- Modify:
  - `app/fonts.json`: Noto Sans Glagolitic, family "Iskoni Glagolitic", role `glagolitic`
  - `app/scripts/codepoints.mjs`, `app/scripts/fonts.mjs`
  - `app/src/styles/fonts.css` and `public/fonts/`, by `npm run fonts`
- Test: `app/tests/unit/fonts.test.ts`

**Interfaces:**
- Produces:
  - `contentCodePoints(contentDir: string): { slavonic: Map<number, number>; other: Map<number, number> }`. It reads every string in `content/**/*.json`, putting runs of the `CU` class in `slavonic` and everything else in `other`.
  - `fonts.mjs` subsets the Slavonic fonts to the data's code points together with `slavonic`.
  - The Glagolitic face has `unicode-range: U+2C00-2C5F, U+1E000-1E02F`, so it loads only where Glagolitic is shown. It comes last in every Slavonic font stack.

- [ ] **Step 1: Write the failing tests.**
  - `the Slavonic fonts show the Glagolitic letters chapter 2 shows`: every code point U+2C00–U+2C5E is in some font with the role `old` or `glagolitic`.
  - `every letter and mark our content uses is in a font`:
    - `slavonic` is covered by the `old` and `today` fonts, with the Glagolitic font
    - `other` is covered by Gentium Plus or Noto Serif
- [ ] **Step 2: Run** `npx vitest run tests/unit/fonts.test.ts`. Expected: FAIL on the Glagolitic letters.
- [ ] **Step 3: Implement.**
  - Pin the font's URL and sha256 at the commit `fonts.json` already uses.
  - Run `npm run data && NODE_USE_ENV_PROXY=1 npm run fonts`.
  - Credit the font in `notices`, as the other fonts are credited.
- [ ] **Step 4: Run** `npx vitest run`, `npm run build` and `node scripts/budget.mjs dist`. Expected: all pass, with the first visit still under 250,000 bytes.
- [ ] **Step 5: Commit.** `git commit -m "feat(fonts): Glagolitic, and fonts that cover our content"`

### Task 4: Guide notes on the reading

This task also fixes deferred Minor 2.

**Files:**
- Create: `app/src/islands/Guide.tsx`, `app/src/sw-content.ts`
- Modify:
  - `pipeline/schemas/course-chapter.schema.json`: `guide`
  - `app/src/lib/course-check.ts`, `app/src/lib/refs.ts`
  - `app/src/islands/{Chapter,Reader}.tsx`, `app/src/sw.ts`
  - `app/scripts/mark-checked.mjs`: `guide:<n>`
  - `app/tests/e2e/fixtures/course/03.json`: a guide note
- Test:
  - `app/tests/unit/{course-check,refs,mark-checked}.test.ts`, `app/tests/unit/sw-content.test.ts`
  - `app/tests/e2e/guide.spec.ts`

**Interfaces:**
- Produces:
  - `readUrl(p)` takes `ch?: number`, written `ch=3`. `readParams` reads it back, and leaves it out unless it is a whole number from 1 to 30.
  - `checkChapter` checks each guide note:
    - `the guide note for <passage> isn't one of this chapter's readings`
    - `two guide notes for <passage>`
    - answers inside the passage, using the `within` helper
    - with `grammar`, the answers are exactly the passage's words with that grammar, as for `find`
    - its record, links and Slavonic words
  - The reading step:
    - Each reading's link carries `ch`.
    - Each shown guide note's text appears under its link.
  - On the reading screen, opened with `ch`:
    - It loads that chapter's file.
    - It shows each shown guide note for the chapter and manuscript on screen, in a box right after the row of its last verse.
    - The box says "Guide:" and the text.
    - With answers, a "Show the answer" button (with `aria-expanded`) lists the answer words in the chosen spelling, with the `why`.
    - The box has a StatusLine (`content/course/NN.json`) and "Report a mistake".
    - A chapter file that can't be loaded shows no box, and the passage reads as before.
  - `offlineContent(request: Request, fetcher: typeof fetch): Promise<Response>`: a content file the service worker didn't keep, which the network can't fetch either, gets a 404. Every content file is kept when the service worker installs, so such a file doesn't exist. `loadChapter` reads the 404 as "being written".

- [ ] **Step 1: Write the failing tests.**
  - `course-check.test.ts`:
    - `a guide note is one of the chapter's readings, and its answers are exactly the words with its grammar`. Chapter 3 with the guide `{c: "MATT 6", from: 9, to: 10, ms: "zogr", answers: [the ids of Отьче and нашь], grammar: {case: "vocative"}, …}` passes.
    - With `to: 9`, it reports "isn't one of this chapter's readings".
    - With only Отьче's id, it reports "нашь (zogr:3523814) is vocative too, but isn't an answer".
  - `refs.test.ts`: `the reading screen's address carries the chapter it was opened from`.
  - `sw-content.test.ts`: `a content file the network can't fetch is reported missing`. A fetcher that throws gives status 404, and one that answers 200 is passed through.
  - `mark-checked.test.ts`: `guide notes are marked by number`.
  - `guide.spec.ts`, with the chapter-3 fixture served by `page.route`:
    - `the reading step links to the reading with its guide note`
    - `the guide note sits under its verses and reveals its answer`
    - `a draft guide note is hidden in the public build`
    - `the guide note passes axe at phone width`
- [ ] **Step 2: Run** `npx vitest run tests/unit/course-check.test.ts tests/unit/refs.test.ts tests/unit/sw-content.test.ts tests/unit/mark-checked.test.ts` and `npx playwright test tests/e2e/guide.spec.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - In the schema, use `dependentRequired`: `answers` requires `why`, and `grammar` requires `answers`.
  - Register `offlineContent` in `sw.ts` for URLs under `content/`, after `precacheAndRoute`, so it sees only files that weren't kept.
- [ ] **Step 4: Run** `npx vitest run`, `npm run check` and `npx playwright test`. Expected: all pass.
- [ ] **Step 5: Commit.** `git commit -m "feat(course): guide notes on the reading; unwritten chapters say so offline"`

### Task 5: Checked meanings

**Files:**
- Create:
  - `pipeline/schemas/meanings.schema.json`
  - `content/meanings.json`, as `{"schema": 1, "words": {}}`
  - `app/src/lib/meanings.ts`, `app/tests/e2e/fixtures/meanings.json`
- Modify:
  - `app/scripts/types.mjs`: `meanings: "Meanings"`
  - `types.gen.ts`, `types.ts`
  - `app/src/lib/{course-check,cards}.ts`, `app/tests/unit/{check-data.ts,course-content.test.ts}`
  - `app/src/islands/{WordNote,Words,Dictionary,Row,Handout,Reader,Review}.tsx`
  - `app/scripts/mark-checked.mjs`: lemma ids
- Test:
  - `app/tests/unit/{meanings,course-check,cards,mark-checked}.test.ts`
  - `app/tests/e2e/{note,reader,review,course,dictionary}.spec.ts`

**Interfaces:**
- Produces:
  - `loadMeanings(): Promise<Meanings>`, which is `getJson("meanings.json", "content")`, fetched only where a meaning is shown.
  - `shownMeaning(m: Meanings | undefined, l: string, drafts = DRAFTS): MeaningEntry | undefined`
  - `type Gloss = { parts: Part[]; label?: string; ours?: MeaningEntry }`
  - `glossFor(ours: MeaningEntry | undefined, greek: GreekFact | undefined): Gloss`:
    - With ours, `parts` is `[{text: ours.short}]` and `label` is `statusNote(ours)`.
    - Otherwise it gives `meaningParts(greek)`, with `label` set to `DODSON` when there is a Dodson meaning.
  - `checkMeanings(m: Meanings, d: CheckData): string[]` reports:
    - "<l> isn't in the lexicon"
    - `short` over 40 characters
    - the record and the fingerprint
    - links in `more`
    - the Slavonic words in `short` and `more`, using `unaccounted` with the file's `cited`
  - `cardFace(card, d)` takes `d.meanings?: Meanings`.
  - **Where our meaning replaces the Greek one, once shown:**
    - the word note: the gloss line, with its StatusLine and `more` in More (the Greek stays in More)
    - review cards: `face.meaning` and `face.label`
    - the Words step: each word's meaning, with Dodson's label only on the Greek ones
    - dictionary pages: a "Meaning" line above "Usually translates"
    - Interlinear and handouts: under each word, `short` without the ≈ mark. The legend becomes: "Under each word, its meaning. ≈ marks the Greek word it translates, where it has no checked meaning yet."
  - If meanings can't be fetched, everything shows the Greek meaning, with no error.

- [ ] **Step 1: Write the failing tests.**
  - `meanings.test.ts`:
    - `a checked meaning is shown instead of the Greek one, with its status`
    - `a draft meaning shows only in the review build`
    - `without a meaning of ours, the Greek one shows with Dodson's label`
  - `course-check.test.ts`: `a meaning names a word of the lexicon, and its record matches it`. This covers an unknown lemma, `short` over 40, and an edited meaning.
  - `cards.test.ts`: `a word card shows our meaning once it is shown`.
  - `mark-checked.test.ts`: `meanings are marked by lemma id`.
  - e2e, with the meanings fixture served by `page.route`: Отьць has `short` "father", ai-checked with its hash.
    - `note.spec.ts`: `a word note shows the checked meaning and says a specialist hasn't checked it`
    - `note.spec.ts`: `a word note whose meanings can't be fetched shows the Greek meaning`
    - `reader.spec.ts`: `Interlinear prints the checked meaning under the word`
    - `review.spec.ts`: `a review card shows the checked meaning`
    - `course.spec.ts`: `the Words step shows the checked meaning`
    - `dictionary.spec.ts`: `a dictionary page shows the checked meaning above "Usually translates"`
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** `course-content.test.ts` checks `content/meanings.json` and the fixture against the schema and the data.
- [ ] **Step 4: Run** `npx vitest run`, `npm run check` and `npx playwright test`. Expected: all pass, and the budget holds.
- [ ] **Step 5: Commit.** `git commit -m "feat(course): checked meanings in notes, cards, the Words step, the dictionary and Interlinear"`

### Task 6: The story of the language: its format and page

**Files:**
- Create:
  - `pipeline/schemas/story.schema.json`, `content/story.json`
  - `app/src/pages/story.astro`, `app/src/islands/Story.tsx`
  - `app/tests/e2e/fixtures/story.json`
- Modify:
  - `app/src/lib/{course,course-check}.ts`, `app/scripts/types.mjs`, `types.gen.ts`, `types.ts`
  - `app/src/islands/{Course,Lesson}.tsx`
  - `app/tests/unit/{check-data.ts,course-content.test.ts}`
  - `app/scripts/mark-checked.mjs`: section ids
- Test:
  - `app/tests/unit/{course,course-check,mark-checked}.test.ts`
  - `app/tests/e2e/story.spec.ts`

**Interfaces:**
- Produces:
  - `content/story.json`: the ten sections of Formats, in order, each a draft with its heading and a one-sentence summary of what it will cover. Task 10 writes them.
  - `Link` gains `{ kind: "story"; id: string }`:
    - `parseLink("story:sounds")` reads it.
    - `story:<id>` goes to `story/#<id>`.
    - `CheckData.story` is the story file, and a `story:` link to a missing section reports `the link story:<id> names no section of the story`.
  - `checkStory(s: Story, d: CheckData): string[]` reports:
    - ids unique and in the order of Formats, with any missing or extra
    - each section's record and fingerprint, links, examples' passages, and Slavonic words
  - The page `story/` has:
    - the title
    - each shown section as an `h2` with its id as anchor
    - the section's blocks (as lessons show them)
    - a StatusLine (`content/story.json`) and "Report a mistake"
    - "This chapter is being written." when no section is shown
  - The course page lists "The story of the language" before Part I, open from the first day.

- [ ] **Step 1: Write the failing tests.**
  - `course.test.ts`: `a story link goes to its section`.
  - `course-check.test.ts`: `a story link names one of the story's sections`, and `the story has its ten sections in order`.
  - `mark-checked.test.ts`: `story sections are marked by id`.
  - `story.spec.ts`, with the fixture served by `page.route`:
    - `the course page opens the story of the language`
    - `shown sections have anchors, status and Report a mistake`
    - `draft sections are hidden in the public build`
    - `the story page passes axe at phone width`
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** The page loads the story with `getJson("story.json", "content")`, as the course loads its outline.
- [ ] **Step 4: Run** `npx vitest run`, `npm run check` and `npx playwright test`. Expected: all pass.
- [ ] **Step 5: Commit.** `git commit -m "feat(story): the story of the language, its page and its links"`

### Task 7: Today's words: hand work, checks and full notes

**Files:**
- Create:
  - `pipeline/schemas/today.schema.json`
  - `pipeline/src/iskoni_data/{today,fingerprint}.py`, `pipeline/tests/test_today.py`
  - `data-src/treebank/today/README.md`: what the files hold and their license
  - `app/src/lib/today.ts`, `app/tests/e2e/today.spec.ts`
- Modify:
  - `pipeline/src/iskoni_data/{build,lexicon,report,cli}.py`
  - `pipeline/schemas/{links,headwords}.schema.json`
  - `app/src/lib/{data,offline}.ts`, `app/src/islands/{Reader,TodayNote,Dictionary}.tsx`, `types.gen.ts`, `types.ts`
  - `app/scripts/mark-checked.mjs`: unit keys
- Test:
  - `pipeline/tests/test_today.py`
  - `app/tests/unit/{today,data,offline,mark-checked}.test.ts`
  - `app/tests/e2e/{today,dictionary}.spec.ts`

**Interfaces:**
- Consumes: `pair()` and `tag()` in `bundles.py`, `classify()` in `align/differences.py`, `todays_headwords()`
- Produces:
  - `fingerprint(item: Mapping) -> str`, matching `pipeline/tests/vectors/fingerprint.json`
  - `load_today(repo: Path, schemas: Path) -> dict[str, dict]`: chapter key to the validated file
  - `apply_today(units, work, olds, news, lexicon, wording) -> None`: replaces each matching unit's pairs and tags. It raises `ValueError`, listing every problem, for:
    - a unit key that is no unit's first verse
    - a word of the unit missing from the pairs, or in two pairs
    - an id that isn't a word of the unit
    - a pair whose type `classify` proves by rule, written with another type (`MATT 6.9: the pair нашь → на́шъ is "sound" by rule, not "marks"`)
    - a today's word without a tag
    - a tag whose lemma isn't in the lexicon
    - a tag whose part of speech or grammar code our wording doesn't know
    - a record that doesn't match its status
    - `changed since it was checked`, when the hash isn't the unit's fingerprint
  - The output units carry `by: "hand"`, `s: 1.0`, each tag's pair type and `from`, and the unit's `status` and `checked`.
  - `todays_headwords(..., checked: set[str])` prefers words of checked units. `headwords.json` writes `checked`.
  - The build report adds "Today's words checked: <n> of <m> (<share>)".
  - `iskoni-data today-draft "<CHAPTER>" FROM TO` writes the last build's units for those verses, from `build/data/treebank/links/<BOOK>/<n>.json`, into the chapter's hand-made file as drafts. It refuses a unit the file already holds, and leaves out tags it can't carry.
  - `chapterFiles(c)` returns `links` when `c.files.links`. So the Gospels and Psalter downloads hold the links files.
  - `todayFacts(id: string, links: LinksChapter): TodayFacts | undefined`, where `TodayFacts = { tag?: {l, p, m}; pair?: {t, o: string[]}; unit: { status: Status; checked?: Checked; key: string } }`. A unit without hand work has status `draft`.
  - **Today's note**, when its unit is shown:
    - the gloss (as in Task 5)
    - "from" today's headword:
      - the printed word at `headwords.today[l]`, when `l` is in `headwords.checked`
      - otherwise the old headword, with "(old dictionary form)"
    - the grammar in plain words
    - the link to the old word:
      - pair types same, marks and sound: "The same word as <old> in <manuscript>"
      - forms: "Another form of the same word as <old>"
      - words: "In <manuscript>: <old>"
      - text: "Not in <manuscript>"
      - Where there is an old word, a button opens that word's note.
    - a StatusLine (`data-src/treebank/today/<BOOK>/<n>.json`, or the folder's `README.md` for a unit with no hand work yet)
    - More with the written-out form and the source, as now
  - Otherwise, and whenever the links can't be fetched, the note is what it is today.
  - A dictionary page shows today's headword under the old one, as "Today's books: <printed word>", once its word is checked.

- [ ] **Step 1: Write the failing tests.**
  - `test_today.py`:
    - `test_fingerprint_matches_the_shared_vectors`
    - `test_a_hand_unit_replaces_the_builds_pairs_and_tags`
    - `test_a_hand_unit_holds_each_word_once`
    - `test_a_pair_typed_by_rule_keeps_its_type`
    - `test_every_todays_word_of_a_hand_unit_has_grammar`
    - `test_a_hand_tag_names_a_known_word_and_grammar`
    - `test_a_checked_unit_that_changed_is_refused`
    - `test_todays_headword_prefers_a_checked_word`
    - `test_today_draft_writes_the_builds_units_as_drafts`
  - `data.test.ts`: `chapterFiles names the links file`.
  - `offline.test.ts`: `the Gospels download holds the links between old and today's words`.
  - `today.test.ts`:
    - `a today's word's facts come from its unit: grammar, pair and status`
    - `a unit without hand work is a draft, hidden in the public build`
  - `mark-checked.test.ts`: `units of today's words are marked by their first verse, with their fingerprint`.
  - `today.spec.ts`, where the links file is served with Matthew 6:9 marked ai-checked (with its hash) and the meanings fixture:
    - `a checked today's word shows its meaning, dictionary form, grammar and the old word it matches`
    - `an unchecked today's word keeps the short note`
    - `a today's word whose links can't be fetched keeps the short note`
    - `today's note passes axe at phone width`
  - `dictionary.spec.ts`: `a dictionary page shows today's headword once its word is checked`. It serves a `headwords.json` whose `checked` names отьць.
- [ ] **Step 2: Run** `.venv/bin/pytest pipeline/tests/test_today.py` and the app tests. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - The tag's `from` becomes optional in the links schema.
  - Run `.venv/bin/iskoni-data build`, then `cd app && npm run data`. With no hand-made files yet, the links files are as before, and `headwords.json` has an empty `checked`.
- [ ] **Step 4: Run** `.venv/bin/ruff check pipeline`, `.venv/bin/pytest pipeline -m "not sources"`, `npx vitest run`, `npm run check` and `npx playwright test`. Expected: all pass.
- [ ] **Step 5: Commit.** `git commit -m "feat(today): hand-checked today's words, their full notes, and the links offline"`

### Task 8: Differences: notes and the comparison

**Files:**
- Create:
  - `pipeline/schemas/{differences,differences-common,differences-index}.schema.json`
  - `content/differences/index.json` (`{"schema": 1, "chapters": []}`) and `content/differences/common.json` (`{"schema": 1, "notes": {}}`)
  - `app/src/lib/differences.ts`, `app/src/islands/Differences.tsx`
  - `app/tests/e2e/fixtures/differences/{index.json,common.json,MATT/6.json}`, `app/tests/e2e/differences.spec.ts`
- Modify:
  - `app/src/lib/course-check.ts`, `app/tests/unit/{check-data.ts,course-content.test.ts}`
  - `app/src/islands/{Row,Reader,TodayNote}.tsx`, `app/scripts/types.mjs`, `types.gen.ts`, `types.ts`
  - `app/scripts/mark-checked.mjs`: `<verse> #<n>` and `common:<id>`
- Test: `app/tests/unit/{differences,course-check,mark-checked}.test.ts`, `app/tests/e2e/differences.spec.ts`

**Interfaces:**
- Produces:
  - `TYPE_LABEL = { sound: "Sound and spelling", marks: "Marks", forms: "Forms", words: "Words", text: "Text" }`
  - `type ShownDifference = { n: number; t: DiffType; text: string; more?: string; story: string; o: string[]; today: string[]; item: Item; note?: Note }`
  - `verseDifferences(file: DifferencesChapter | undefined, common: DifferencesCommon | undefined, key: string, drafts = DRAFTS): ShownDifference[]`. It numbers the shown items from 1, in order. An item with `is` shows only when both it and its common note are shown.
  - `differencesOf(todayId: string, shown: ShownDifference[]): ShownDifference[]`
  - `checkDifferences(file, common, d): string[]`, for each verse:
    - the key is the first verse of a unit of the chapter's links
    - every id is a word of that unit
    - **coverage**: every pair whose type isn't `same` has all its ids in exactly one item (`MATT 6.9: the pair нашь → на́шъ is in no difference` / `… is in differences 2 and 4`), and every id in an item belongs to a pair it covers
    - an item covering a pair typed by rule carries that type, directly or through its common note
    - `story` names a section of the story
    - the record and fingerprint, links, and Slavonic words, with the file's `cited`
  - `CheckData.links(c: string): LinksChapter | undefined` gives the check each chapter's links.
  - `checkDifferencesIndex(index, files)` reports any chapter listed with no file, or with a file but not listed. `checkCommon(common, d)` checks each note's record, `story` and links, and reports notes no item uses.
  - **The reader**, with today's text shown, loads `differences/index.json`, and the chapter's file when it is listed. Under a verse's today's line it shows a button "<k> differences" (with `aria-expanded`), which opens a numbered list. Each entry has:
    - the number and type label
    - "old → today's" for an entry of one pair
    - the text, with More when there is `more`
    - a link to the story's section
    - a StatusLine (the item's file, or `content/differences/common.json`)
    - "Report a mistake"
  - With the list open, each of its today's words is underlined and shows its number.
  - When the manuscript on screen isn't the unit's, the list opens with "These differences compare <manuscript> with today's text."
  - Today's note lists its word's differences: "Difference 2 · Sound and spelling: …".
  - If the index or file can't be fetched, today's text shows without differences.

- [ ] **Step 1: Write the failing tests.**
  - `differences.test.ts`:
    - `shown differences are numbered in order, a common note lending its text`
    - `draft differences are hidden in the public build`
    - `a today's word belongs to the differences that list it`
  - `course-check.test.ts`, against Matthew 6:9's real links:
    - `every pair that differs is in exactly one difference`
    - `a difference keeps the type its pairs have by rule`
    - `a difference links to a section of the story`
    - `the index lists exactly the chapters with differences`
  - `mark-checked.test.ts`: `differences are marked by verse and number, common notes by id`.
  - `differences.spec.ts`, with the fixtures served by `page.route`:
    - `today's text shows the verse's numbered differences`
    - `a difference names its type, its words and its section of the story`
    - `today's note lists its word's difference`
    - `with Codex Marianus shown, Matthew 6:9's differences say they compare Codex Zographensis`
    - `differences that can't be fetched leave today's text readable`
    - `the list of differences passes axe at phone width, in light and dark`
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** The fixtures pass the same checks as real files.
- [ ] **Step 4: Run** `npx vitest run`, `npm run check` and `npx playwright test`. Expected: all pass.
- [ ] **Step 5: Commit.** `git commit -m "feat(differences): numbered, typed and explained differences under today's text"`

### Task 9: The content report and the Stage 1 gate

**Files:**
- Create:
  - `app/src/lib/content-report.ts`
  - `app/tests/unit/content-report.test.ts`, `app/tests/unit/course-gate.test.ts`
  - `app/tests/e2e/chapters.spec.ts`
- Modify:
  - `app/scripts/check-course.mjs`, `app/tests/unit/check-course.test.ts`
  - `.github/workflows/release.yml`, `README.md`
- Test: `app/tests/unit/{content-report,check-course}.test.ts`

**Interfaces:**
- Produces:
  - `type Kind = "lessons" | "guide notes" | "exercises" | "check items" | "meanings" | "story sections" | "today's verses" | "differences"`
  - `tally(files: ContentFiles, need: Need): Record<Kind, Record<Status | "missing", number>>`, where:
    - `ContentFiles` holds every content file, and each Stage 1 links chapter's units with their status
    - `Need` is what Stage 1 requires: chapters 1–12 with their readings, their 333 words, their 63 units of today's words, and the story's ten sections
  - `shareChecked(t): number`: passed ÷ (passed + drafts + missing)
  - `formatReport(t): string`: one line per kind, for example `meanings  ai-checked 330  checked 0  draft 3  missing 0`, then `Notes checked: 99.1%`
  - `gateProblems(files: ContentFiles, need: Need, chapters: { from: number; to: number } | null): string[]`, one line per gap in those chapters. `null` checks the story alone:
    - "chapter 3 has no file"
    - "chapter 3: the guide note for Matthew 6:9–10 is missing"
    - "chapter 3, e2 is a draft"
    - "the meaning of отьць (L18ab257755) is missing"
    - "MATT 6.10: today's words aren't checked"
    - "MATT 6.10 has no differences" (a unit with pairs that differ)
    - "a difference in MATT 6.10 is a draft"
    - The story sections always count.
  - `node scripts/check-course.mjs`:
    - It runs `course-content.test.ts` and `course-gate.test.ts`.
    - The second prints the report, so every build reports the share of notes checked.
    - `--gate` fails on any gap in chapters 1–12. `--gate 1-3` fails on gaps in chapters 1–3 only. `--gate story` gates the story alone. The story counts in every gate.
    - Without data it refuses, as now.
  - `release.yml` runs `node scripts/check-course.mjs --gate` before it builds the copy, so a release can't carry an unfinished Stage 1.
  - `chapters.spec.ts` makes one test per chapter file in `content/course/`: `chapter N's steps show and pass axe`. It opens each step:
    - the lesson shows its first heading
    - the exercises show the first exercise
    - the check shows its first question
  - It checks every step with axe. With no chapter files, it makes no tests.

- [ ] **Step 1: Write the failing tests.**
  - `content-report.test.ts`, using small `ContentFiles` and `Need`:
    - `the report counts each kind of item by status, and the missing ones`
    - `the share checked counts drafts and missing items as not passed`
    - `the gate lists each gap in the chapters it is given`
    - `the gate passes when every item those chapters need has passed`
    - `the gate with no chapters lists only the story's gaps`
  - `check-course.test.ts`: `the gate takes a range of chapters, or the story alone`. The script passes `ISKONI_GATE=1-3` to the gate test, `--gate` alone means `1-12`, and `--gate story` passes `ISKONI_GATE=story`.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** Document the report and the gate in the README's course section.
- [ ] **Step 4: Run** `node scripts/check-course.mjs`. Expected: PASS, printing the report with everything missing. Then run `node scripts/check-course.mjs --gate 1-1`. Expected: FAIL, listing chapter 1's gaps. Then run `npx vitest run` and `npx playwright test tests/e2e/chapters.spec.ts --pass-with-no-tests`. Expected: PASS, with no chapter tests yet (without that option, Playwright fails a run that finds no tests).
- [ ] **Step 5: Commit.** `git commit -m "feat(course): the share of notes checked in every build, and the Stage 1 gate"`

### Task 10: The story of the language (writing)

**Files:** Modify: `content/story.json`

- [ ] **Step 1:** Run `cd app && node scripts/check-course.mjs --gate story`. Expected: FAIL, the story's ten sections being drafts.
- [ ] **Step 2: Write the ten sections**, 150–400 words each, in the order and with the ids of Formats:
  - **mission**: Constantine-Cyril and Methodius, Great Moravia, 863, the first translations
  - **alphabets**: Glagolitic and Cyrillic, Ohrid and Preslav, letters as numbers
  - **manuscripts**: the oldest manuscripts, about 1000, and why the course reads them
  - **sounds**: the nasal vowels, the weak vowels ъ and ь and their loss, ѣ, and how later readers spoke them
  - **recensions**: the Bulgarian, Serbian and Russian forms of the language
  - **marks**: accents, breathings and the titlo in later books, after Greek models
  - **revisions**: correcting the books against Greek, up to Patriarch Nikon's revision of the 1650s
  - **old-believers**: the older books kept, described and not judged
  - **elizabeth**: the Elizabeth Bible of 1751
  - **today**: the books used today, and what this app compares
- [ ] **Step 3: Run** `node scripts/check-course.mjs`. Expected: PASS.
- [ ] **Step 4: Second AI check** of every section, as described above, with particular care for taking sides. Apply the verdicts.
- [ ] **Step 5: Run** `node scripts/check-course.mjs --gate story`. Expected: PASS.
- [ ] **Step 6: Commit.** `git commit -m "content(story): the story of the language, checked by the second AI"`

### Tasks 11–22: Chapters 1–12

Each chapter is one task with these files:
- `content/course/NN.json`
- its words' entries in `content/meanings.json`
- the hand-made files of its new verses, `data-src/treebank/today/<BOOK>/<n>.json`
- their differences, in `content/differences/<BOOK>/<n>.json`, `common.json` and `index.json`

It follows "How content is written and checked". Its steps:

- [ ] **Step 1:** Run `cd app && node scripts/check-course.mjs --gate 1-N`. Expected: FAIL, listing chapter N's gaps.
- [ ] **Step 2: Today's words.**
  1. For each new verse, run `.venv/bin/iskoni-data today-draft "<CHAPTER>" <from> <to>`.
  2. Make every pair and every tag right.
  3. Run `.venv/bin/iskoni-data build` and `cd app && npm run data`.

  Expected: the build passes its checks.
- [ ] **Step 3: Differences.** Write each new verse's differences, add the chapter to the index, and add any common notes.
- [ ] **Step 4: Meanings.** Write one for each of chapter N's words.
- [ ] **Step 5: The chapter file.** Write its lesson, a guide note for each reading, forms, exercises, check and citations.
- [ ] **Step 6:** Run `node scripts/check-course.mjs`. Expected: PASS, with chapter N's items as drafts.
- [ ] **Step 7: Second AI check, course:** the chapter file and chapter N's meanings.
- [ ] **Step 8: Second AI check, readings:** the new units of today's words, and their differences and common notes.
- [ ] **Step 9:** Apply both verdicts with `mark-checked.mjs`. Then rebuild the data for the today's files.
- [ ] **Step 10:** Run `node scripts/check-course.mjs --gate 1-N`, `npx vitest run` and `npx playwright test tests/e2e/chapters.spec.ts`. Expected: all pass.
- [ ] **Step 11: Commit.** `git commit -m "content(course): chapter N, checked by the second AI"`

| Task | Ch. | Readings | New verses | Words | The lesson teaches | Guide note (one per reading) |
|---|---|---|---|---|---|---|
| 11 | 1 | Luke 18:13 | LUKE 18.13 | 21 | The manuscripts' letters in reading spelling: shapes, names, the reconstructed sound and the church sound. The letters modern Russian lacks (ѣ, ѫ, ѧ, ъ, ь, ꙑ, ѡ, оу, ѳ, ѯ, ѱ, ѵ, і). Sounding out a word. | Sound the verse out. Which words hold ѣ? |
| 12 | 2 | Matthew 6:9 (Zographensis), as written | MATT 6.9 | 12 | The titlo and the holy names, and how reading spelling writes them out. The edition's other marks. Letters as numbers. Glagolitic beside Cyrillic. | With Manuscript spelling on, which words are written under a titlo? |
| 13 | 3 | Matthew 6:9–10 | MATT 6.10 | 30 | The vocative: what it is for, its endings by stem, the consonant before -е (Отьче), and a possessive agreeing (нашь). | Отьче is vocative. Which other word in verse 9 is too? (answers with grammar vocative) |
| 14 | 4 | Matthew 6:9–10; Luke 11:2 | LUKE 11.2 | 30 | Masculine and neuter o-stems; nominative and accusative, singular and plural; the present of бꙑти. | Matthew: find "art" and name its person. Luke: find the nominatives. |
| 15 | 5 | Matthew 6:11–13 | MATT 6.11–13 | 30 | Feminine a- and ja-stems; genitive and dative, singular and plural. | Find the datives. |
| 16 | 6 | Matthew 6:9–13; Luke 11:2–4 | LUKE 11.3–4 | 30 | да with the present ("let it be"); the imperative and its endings; the two Gospels' prayers compared. | Matthew: find the verbs after да. Luke: find the imperatives. |
| 17 | 7 | Luke 18:9–14 | LUKE 18.9–12, 14 | 30 | Personal pronouns and their short forms; possessives; the relative иже. | Find the pronouns in the Pharisee's prayer. |
| 18 | 8 | Matthew 5:3–12 (Zographensis) | MATT 5.3–12 | 30 | The locative and the instrumental; prepositions and their cases. | Find the locatives. |
| 19 | 9 | Luke 1:46–55 | LUKE 1.46–55 | 30 | Soft stems beside hard ones; i-stems. | Find a soft-stem noun in each verse. |
| 20 | 10 | Luke 2:8–20 | LUKE 2.8–20 | 30 | Consonant stems: имѧ, слово and небо, мати; and сꙑнъ (u-stems). | Find the forms of небо and of имѧ. |
| 21 | 11 | Luke 2:25–32 | LUKE 2.25–32 | 30 | Short and long adjectives; сь, тъ, онъ. | Find the long adjectives. |
| 22 | 12 | John 1:35–42 | JOHN 1.35–42 | 30 | The dual in nouns, pronouns and verbs; a review of Part II, which the check covers. | Find the duals (answers with grammar dual). |

Chapters 1 and 2's check items are also what testing out of Part I asks (Plan 3), so together they cover every letter group and mark taught.

Task 15 (chapter 5) also writes the spec's "One word, three translations". Matthew 6:11's difference for ἐπιούσιον gets it as its More note: Codex Marianus has наставъшааго дьне, Codex Zographensis a form of настоꙗти, and today's text насꙋ́щный.

### Task 23: Stage 1 complete

**Files:**
- Modify: `README.md`, `docs/design/2026-12-11-iskoni-design.md` and `docs/design/site/index.html` (the same edits in both)
- Test: the whole suite

- [ ] **Step 1:** Run `cd app && node scripts/check-course.mjs --gate`. Expected: PASS, with "Notes checked: 100.0%" for Stage 1. If anything fails, it goes back to its chapter's task.
- [ ] **Step 2: Documents.**
  - The README's course section covers the content files and the hand-made today's files, how an item is checked (the build, the second AI, `mark-checked.mjs`), the fingerprint, and the gate.
  - The design, in its Licenses section, says our hand-made pairs and grammar for today's words share the treebank's license, in `data-src/treebank/today/`.
  - The design, in its Quality section, says: "An item's record holds a fingerprint of what was checked, so an item changed later fails the build until it is checked again."
- [ ] **Step 3: Run** every check CI runs, locally:
  - `.venv/bin/ruff check pipeline` and `.venv/bin/pytest pipeline -m "not sources"`
  - `cd app && npm run check`, `npx vitest run` and `npm run build`
  - `npx playwright test --trace off`, for Chromium and the phone project (only Chromium is installed here; CI runs all five projects)
  - `node scripts/budget.mjs dist`
  - `npm run standalone` and `npx playwright test -c playwright.standalone.config.ts --trace off`

  Expected: all pass, with the budgets held.
- [ ] **Step 4: Commit and push.**
  1. Run `git commit -m "docs: Stage 1 complete: content, checking and the gate"`.
  2. Run `git push -u origin claude/course-content`, retrying network errors up to 4 times with backoff.
  3. Watch the data workflow. Expected: unit, build and site succeed, including Firefox, WebKit and the iPhone project.
- [ ] **Step 5:** Report that v1.0 is ready to release when you choose. Do not merge, tag or release.
