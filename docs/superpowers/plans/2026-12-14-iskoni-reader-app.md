# Iskoni Reader App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A static website in `app/` that reads Plan 1's data in the browser and lets anyone read the four Gospels and the Psalter with help on every word. It has the reading screen with word notes and the three switches, dictionary pages, search, handouts, settings, a sources page, offline use and installing. It is tested in three browser engines and built by CI, and it is not deployed.

**Architecture:** Astro builds static pages that hold no data, one per screen. Each page holds one Preact island. The island fetches Plan 1's JSON files (copied unchanged into the site at `data/`) and our grammar wording (`content/`) at run time, so no file mixes licenses. Pure functions in `app/src/lib/` hold every rule (folding, status gates, verse rows, grammar wording, search), and the unit tests are written against them. The islands only render. A Workbox service worker precaches the app and keeps each data file the first time it's fetched. "Download for offline" fetches whole collections.

**Tech Stack** (the npm packages, all pinned exactly):
- Node 22.23.4 or later (Astro 7's floor)
- `astro` 7, `@astrojs/preact` 6, `preact` 11, `@astrojs/check`, `typescript` 6 (strict; the newest that `@astrojs/check` accepts)
- `vitest` 5 with `happy-dom`
- `@playwright/test` 1.63.0 (the version whose Chromium this container has) and `@axe-core/playwright` 4
- `workbox-build` 7 (injectManifest), `workbox-precaching`, `workbox-routing`, `workbox-strategies`, and `esbuild` to bundle the service worker
- `json-schema-to-typescript` 16, `ajv` 8, `fflate`, `fontkit` 2, `subset-font`
- `@fontsource/gentium-plus` 5.3 for English and Greek

**Spec:** `docs/design/2026-12-11-iskoni-design.md`, approved 11 December 2026 and published at https://claude.ai/artifact/Yc77oHvAtXV5jSR1Cvqcfn. The reading screen and its note follow the approved mockup, `docs/design/site/mockups/reading-v1.html`. This plan implements:
- **"Reading: help on every word"**, except three parts: the dots that fade as you learn, guide notes, and tapped words joining your review.
- **"Reading spelling"**, and **"Today's text, word by word"** as far as the data is public.
- **"Study tools"**: the dictionary, search by word and by verse, and the letter keyboard.
- **"For prayer, catechesis and scholarship"**: handouts, the scholars' details, the data download, and settings (except the calendar, review and export).
- **"Architecture"**, except progress, review and the church year.
- **"Licenses"**.
- **"Quality"**: statuses, sources and "Report a mistake", but not the review build.
- **"Tests"**, for the reader.

**This is Plan 2 of 4 for Stage 1** (the list is in Plan 1). It was written against what Plan 1 built, main at `33ea7f4`. Things left for later:
- **Plan 3:** chapters, exercises, review, progress in Dexie, export and import, tapped words joining review, and the dots fading.
- **Plan 4:** checked meanings, word and difference notes, carried grammar on today's words, today's headwords, guide notes, the story chapter, and the review build.
- **Stage 2:** the church year, and search by grammar and by Greek.
- **Stage 3:** Glagolitic.
- **Later: an iOS app**, which you'd like to make of this app (14 December 2026). No iOS work is in these plans. The likely way is to wrap this same web app in a native shell (Capacitor, for example), so there is one codebase. Before it starts, check whether Apple's terms fit the GPL-3.0 parts (the app's code and Ponomar's text) and the terms of CC BY-NC-SA 4.0, and budget Apple's $99 yearly fee. Meanwhile the installable web app already works on iPhones.

**No release.** No deployment, no tag and no announcement. CI builds the site as an artifact, which is the private preview ("It goes public only after their check"). The GitHub Pages workflow can be run only by hand, and this plan doesn't run it.

## Decisions this plan makes (please check these)

1. **Typefaces.** Ponomar lacks ꙇ, ꙑ and ꙉ, which the manuscripts use 9,000 times, so the old texts use **Monomakh**, a church typeface in the style of old manuscripts. Today's text uses **Ponomar**. The plain typeface is **Noto Serif**, because Gentium Plus lacks the old letters. Gentium Plus stays for English and Greek.
   - The npm builds of these fonts (Google Fonts subsets) lack the kamora (U+0311, 2,407 uses in today's text) and the paerok (U+033E, 442 uses). So Task 2 builds the Slavonic fonts from the full upstream files, and a test checks that they cover every letter and mark in the data.
2. **Only public data is shown** ("Drafts never appear in the public app"). The links between old and new words, the difference types, the grammar carried to today's words, today's headwords, and expansions made by rule or still drafts all wait for Plan 4's checks and its review build. A note on today's word shows the printed word, its written-out form where that is checked, and its source.
   - None of today's written-out forms is checked yet (3,494 were made by rule and 2,271 are drafts), so for now no note shows one.
   - For the same reason, typing "отче" finds Ѡ҃че and Отьче (through the dictionary word отьць) but not today's ѻ҆́ч҃е in Matthew 6:9, which is found as "оче" until its written-out form is checked.
3. **Every page is a shell, and the chapter or word is named in the URL's query string** (`read/?c=MATT.6&v=9`, `word/?l=L18ab257755`). Generated pages would hold treebank text in a GPL file.
4. **The passage is one Tab stop.** The arrow keys move between words and Enter opens a note, so the Psalter's longest psalm isn't 2,700 Tab presses.
5. **Settings live in `localStorage`.** They must be read before the first paint, so dark mode doesn't flash. Plan 3's export includes them. Nothing is stored in cookies.
6. **The pipeline gains one output:** `data/treebank/forms/<xx>.json`, the forms of each dictionary word with counts, for the dictionary's tables of forms (Task 4).
7. **"Report a mistake"** opens a prefilled issue at https://github.com/cwgilgalad/Iskoni and offers the same report to copy. Reports go to GitHub issues only, with no email address (your choice, 14 December 2026).

## Global Constraints

- **Licenses.** "No file mixes material under two licenses, and the browser puts them together at run time."
  - Data reaches the browser only through `fetch`, from `data/` (byte-identical to `build/data/`) and `content/` (byte-identical to `content/`).
  - No module imports data JSON, and no page, prop or script embeds it. `scripts/check-licenses.mjs` enforces this on every build.
- **Statuses.** "Drafts never appear in the public app."
  - An old word's reading form `rd` is shown when its status `rs` is absent or is `corpus`, `checked`, `exception`, `numeral` or `none`. For `rule` and `draft`, the manuscript form `ms` is shown.
  - Today's word shows `f`, and shows its written-out `e` only when `es` is `corpus`, `checked` or `exception`.
  - `pipeline/tests/vectors/shown.json` pins both rules for Python and TypeScript.
- **Sources.** "Every note shows its source and its status." Greek-based meanings are labeled with Dodson's lexicon and "not yet checked".
- **Privacy.** "The app makes no requests to anyone else at run time, and has no analytics and no cookies."
- **Fonts.** "Fonts are self-hosted as WOFF2." Each font ships with its OFL text.
- **Targets.** "Current Chrome, Safari (iOS 16 and later), Firefox and Edge." Local end-to-end runs use Chromium; CI runs Chromium, Firefox and WebKit.
- **Budgets.**
  - "Under 250 KB compressed on first visit, not counting fonts." The first visit is the home page's HTML, JS, CSS, manifest, service worker and `catalog.json`.
  - "Everything offline under about 15 MB."
  - The pipeline already checks "a Gospel chapter under 150 KB".
- **Accessibility.** "It works with a keyboard and a screen reader, meets WCAG 2.1 AA, respects reduced-motion settings, and works at 320 pixels wide. Slavonic words carry a Latin transliteration for screen readers." Slavonic text has `lang="cu"` and Greek has `lang="grc"`.
- **Look.** The mockups' palette: ink `#1d1b18`, soft `#6b665e`, line `#e6e1d8`, paper `#fbfaf7`, card `#ffffff`, red `#a33a2a`. Dark mode uses the same roles. Words in the passage get a faint dotted underline, since no word counts as learned until Plan 3.
- **Psalms.** "Psalm 50 is Psalm 51 in most English Bibles, and the app shows both numbers": `Psalm 50 (51)`, from the catalog's `hebrew`. Verse 0 is a psalm's title in every layer, so it is labeled "Title".
- **Gaps.** "Matthew 1:1–3:10 has no old text in the data. The reader shows today's text for it, with a note." "Damaged or missing words in a manuscript show as gaps. They're never filled in silently."
- **Paths.** The base path comes from `ISKONI_BASE` (default `/`), and every internal URL is built from `import.meta.env.BASE_URL`. In URLs, chapter keys write the space as a dot: `MATT 6` becomes `MATT.6`.
- **Room for an iOS app later**, at no cost now:
  - The app works without its service worker; offline use is an addition.
  - Data and content are fetched only with URLs from `dataUrl`, relative to the base path, so a native shell could bundle the files.
  - Pages respect the iPhone's safe areas: `viewport-fit=cover`, and padding from `env(safe-area-inset-*)`.
- **Versions** are pinned exactly in `app/package-lock.json`. CI uses Node 22.
- **Commits** end with the attribution lines this session supplies.

## Review Focus

1. **Dictionary forms the treebank leaves as placeholders.** Вѣхъ (PS 24.19), a word struck out in the Sinai Psalter, has the lemma `FIXME` (Сѩтъ, PS 35.2, is now filed under сѧти). A reader expects "dictionary form not settled yet", never "FIXME", in notes, handouts and dictionary pages, and search never lists the placeholder. Tests: Task 5 `a placeholder dictionary form is not settled`, Task 7 `a word with an unsettled dictionary form says so`, Task 9 `search never lists a placeholder`.
2. **Verses grouped or numbered differently in different layers.** Today's text joins PS 50.1–2 (the title) into one unit, and Matthew 1 has no old text at all. Two lines have no canonical number: the Alleluia that opens Psalm 115 in today's text, and Psalm 71's closing line ("The hymns of David the son of Jessæ are ended") in the three Psalm translations. A reader expects each verse once, in order, with nothing dropped. Tests: Task 5's rows tests, including `a line with no canonical number keeps its place`.
3. **Greek words without a Dodson meaning** (470 linked words) and Greek homographs (`εἰμί#1`). A reader expects the Greek word alone, or its meaning found without the number, never "undefined". Tests: Task 5 `a Greek lemma with a homograph number finds its meaning` and `a Greek word Dodson lacks shows without a meaning`.
4. **Data that can't be fetched**, offline and not downloaded or a missing file. A reader expects a plain message with a way to retry, never a blank page or a spinner that never stops. Tests: Task 3 `a failed fetch says what failed` and Task 12 `an unsaved chapter offline shows the message, not a blank page`.
5. **Addresses that name nothing real**: an old bookmark, a typo, a handout range past the chapter's end. A reader expects a plain "No such …" message with a way on, never a blank page. Tests: Task 6 `an unknown chapter in the address says so`, Task 8 `an unknown word id says so`, Task 10 `a handout range past the chapter's end is cut to the chapter`.

---

## File Structure

```
app/                                   GPL-3.0, the code (Astro project)
  package.json, astro.config.mjs, tsconfig.json, vitest.config.ts, playwright.config.ts
  fonts.json                           pinned upstream font files: url, sha256, role
  scripts/link-data.mjs                copies build/data and content into public/, writes public/version.json
                                       (all three git-ignored)
  scripts/types.mjs                    schemas -> src/lib/types.gen.ts (named aliases in src/lib/types.ts)
  scripts/check-licenses.mjs           no data in code files; data copied byte for byte
  scripts/fonts.mjs                    builds public/fonts from fonts.json
  scripts/sw.mjs                       data hash, file list, injects the precache manifest
  scripts/icons.mjs                    renders the app icons once (committed PNGs)
  scripts/zips.mjs                     one data download per license folder
  scripts/budget.mjs                   first-visit and offline sizes
  public/boot.js                       applies saved settings before first paint
  public/manifest.webmanifest, public/icons/*.png, public/fonts/*.woff2 + *-OFL.txt (SIL OFL 1.1)
  src/layouts/Base.astro               head, header, footer, skip link
  src/pages/{index,read,word,search,handout,settings,sources}.astro   shells, one island each
  src/islands/*.tsx                    Reader, Row, Word, WordNote, TodayNote, Dictionary, FormsTable,
                                       Occurrences, Search, Keyboard, Handout, Home, Settings, Sources,
                                       OfflinePanel, DataError
  src/lib/                             pure rules, unit-tested: types.gen, types, data, fold, shown, translit,
                                       refs, settings, rows, notes, grammar, forms, search, report, offline
  src/sw.ts                            the service worker
  src/styles/{base,reader,note,dictionary,print}.css
  tests/unit/*.test.ts                 Vitest
  tests/e2e/*.spec.ts                  Playwright, against the built site with real data
content/                               CC BY-SA 4.0, ours
  LICENSE.txt
  grammar/wording.json                 plain-English grammar wording
pipeline/                              Plan 1, plus the forms output (Task 4)
```

---

### Task 1: The app's skeleton, data wiring and the license check

**Files:**
- Create: `app/package.json`, `app/astro.config.mjs`, `app/tsconfig.json`, `app/vitest.config.ts`, `app/playwright.config.ts`, `app/.gitignore`, `app/scripts/link-data.mjs`, `app/scripts/check-licenses.mjs`, `app/src/layouts/Base.astro`, `app/src/pages/index.astro`, `app/src/styles/base.css`, `content/LICENSE.txt`
- Modify: `.github/workflows/data.yml` (a `site` job), `README.md` ("Running the app"; license rows for `app/public/fonts` and `content/grammar`)
- Test: `app/tests/unit/check-licenses.test.ts`

**Interfaces:**
- Produces:
  - npm scripts:
    - `data`: `link-data.mjs`; `ISKONI_DATA` defaults to `../build/data`
    - `dev`
    - `build`: `astro build`, then `sw.mjs` and `zips.mjs` once they exist, then `check-licenses.mjs dist`
    - `preview`, `test` (Vitest), `e2e` (Playwright), `check` (`astro check`)
  - `findMixing(dist: string): string[]` and `copiedExactly(copy: string, source: string): string[]` in `scripts/check-licenses.mjs`, exported for the test. `copiedExactly` lists every file under `source` that is missing from `copy` or differs from it, by relative path. The script checks `dist/data` against `ISKONI_DATA` and `dist/content` against `../content`.
  - `public/version.json`, written by `link-data.mjs`: `{"app": <short commit>, "data": <first 8 hex digits of a sha256 over the data files' sorted paths and bytes>}`. Reports (Task 7) and the service worker's cache name (Task 12) read it.
  - `Base.astro`'s props are `{title: string}`, and it has a `main` slot.
  - Playwright projects `chromium` (desktop) and `phone` (Chromium as a Pixel 7), so every end-to-end test also runs at phone width ("do all of it at phone width"). A test that needs one layout sets its own viewport.

- [ ] **Step 1: Write the failing test**

```ts
test("code files never carry data", () => {
  const dist = tmpDir({"_astro/a.js": 'x="L18ab257755"', "read/index.html": "<p>MATT.6.9:5</p>",
                       "data/treebank/lexicon.json": '{"L18ab257755":1}', "_astro/b.js": "ok"});
  expect(findMixing(dist).sort()).toEqual(["_astro/a.js", "read/index.html"]);
});
test("data is copied byte for byte", () => {
  expect(copiedExactly(tmpDir({"catalog.json": "{}"}), tmpDir({"catalog.json": "{ }", "lexicon.json": "{}"})))
    .toEqual(["catalog.json", "lexicon.json"]);
});
```

The patterns are: lemma ids `\bL[0-9a-f]{10}\b`, old ids `\b(marianus|zogr|psal-sin|supr):[0-9]+`, Greek ids `\bgreek-nt:[0-9]+`, and today's ids `\b(MATT|MARK|LUKE|JOHN|PS)\.[0-9]+\.[0-9]+:[0-9]+`. Files under `data/`, `content/` and `downloads/` are skipped.

- [ ] **Step 2: Run it.** `cd app && npx vitest run tests/unit/check-licenses.test.ts`. Expected: FAIL, because the module doesn't exist.
- [ ] **Step 3: Scaffold the app.**
  - Install every dependency in the Tech Stack with `npm install --save-exact`, in `app/`.
  - `astro.config.mjs`: `output: "static"`, `base: process.env.ISKONI_BASE ?? "/"`, `trailingSlash: "always"`, the Preact integration.
  - `Base.astro`: `<html lang="en">`, the viewport meta with `viewport-fit=cover`, `<script src={base + "boot.js"}>` in the head, the manifest link, the theme colour, a "Skip to the text" link, a header (wordmark `Искони`, Read, Search, Settings) and a footer ("Sources and licenses").
  - `base.css`: the palette as custom properties for light and dark, and padding from `env(safe-area-inset-*)`.
  - `content/LICENSE.txt` names CC BY-SA 4.0.
  - `link-data.mjs` copies the data and `content/`, and writes `public/version.json`.
  - `playwright.config.ts` builds and previews the site as its web server, with the two projects above.
  - Write the two functions in `check-licenses.mjs`.
- [ ] **Step 4: Run the test and a build.** `npx vitest run` passes, and `npm run data && npm run build` writes `dist/` with `dist/data/catalog.json`. Expected: `check-licenses: 0 files mix licenses; data copied exactly`.
- [ ] **Step 5: Add the CI job.** A `site` job needs `build`. It downloads the `iskoni-data` artifact to `build/`, runs `actions/setup-node` (22, npm cache), `npm ci`, `npm run check`, `npm test` and `npm run data && npm run build`, and uploads `app/dist` as the `iskoni-site` artifact.
- [ ] **Step 6: Commit.** `git commit -m "feat(app): Astro skeleton that loads the data at run time"`

### Task 2: Fonts that cover every letter and mark

**Files:**
- Create: `app/fonts.json`, `app/scripts/fonts.mjs`, `app/public/fonts/*.woff2`, `app/public/fonts/*-OFL.txt`, `app/src/styles/fonts.css`
- Test: `app/tests/unit/fonts.test.ts`

**Interfaces:**
- Consumes: `public/data/` (Task 1).
- Produces:
  - CSS font families:
    - `"Iskoni Old"`: Monomakh, for the old texts in church type
    - `"Iskoni Today"`: Ponomar, for today's text in church type
    - `"Iskoni Plain"`: Noto Serif, for both texts in plain type
    - `"Gentium Plus"`: English and Greek, from Fontsource
  - `codePoints(dataDir): {old: Set<number>, today: Set<number>, greek: Set<number>}` in `tests/unit/fonts.test.ts`'s helper.

- [ ] **Step 1: Write the failing test.** For each role, every code point the data uses must have a glyph (fontkit `hasGlyphForCodePoint`):

| Role | Code points | Fonts |
|---|---|---|
| old | `ms`, `rd`, `b` and `a` of every old word | `Iskoni Old` and `Iskoni Plain` |
| today | `f`, `e`, `b` and `a` of every word of today's text | `Iskoni Today` and `Iskoni Plain` |
| greek | Greek forms and lemmas in `old/`, and `grc` verses | `Gentium Plus` |

  - Combining marks (Unicode category Mn) have no exceptions.
  - Any other exception is listed in `fonts.json` under `"fallback"`, with the count of its uses.
  - The test is skipped when `public/data` is missing.
- [ ] **Step 2: Run it.** `npx vitest run tests/unit/fonts.test.ts`. Expected: FAIL, because there are no font files yet.
- [ ] **Step 3: Pin and build the fonts.**
  - `fonts.json` pins these `google/fonts` files, at the commit that is current when this task starts, each with its `sha256`:
    - `ofl/monomakh/Monomakh-Regular.ttf`
    - `ofl/ponomar/Ponomar-Regular.ttf`
    - `ofl/notoserif/NotoSerif[wdth,wght].ttf`, instanced at `wght=400, wdth=100`
    - the `OFL.txt` in each of those folders
  - `fonts.mjs` downloads each file and checks its hash. If its `OFL.txt` names no Reserved Font Name, it subsets the font to the role's code points plus printable ASCII. Otherwise it converts the whole font to WOFF2 unchanged, and records the choice in the ledger.
  - It writes `public/fonts/<family>.woff2` and `<family>-OFL.txt`.
  - `fonts.css` declares the families with `font-display: swap`.
  - The `fallback` list starts empty. Add a character only if no pinned font covers it, and only with a ruling.
- [ ] **Step 3a: If a font still misses a letter that occurs often** (more than 10 uses), rule on a replacement from `google/fonts` (Shafarik covers Glagolitic letters), pin it, and rerun.
- [ ] **Step 4: Run the test.** Expected: PASS. The test prints the families' sizes in KB.
- [ ] **Step 5: Commit** the fonts, their OFL texts, `fonts.json` and the script. Message: `feat(app): self-hosted Slavonic fonts that cover the data`

### Task 3: Data access and the rules shared with the pipeline

**Files:**
- Create:
  - `app/scripts/types.mjs`, `app/src/lib/types.gen.ts`, `app/src/lib/types.ts`, `app/src/lib/data.ts`, `app/src/lib/fold.ts`, `app/src/lib/shown.ts`, `app/src/lib/translit.ts`, `app/src/lib/refs.ts`, `app/src/lib/settings.ts`, `app/public/boot.js`
  - `pipeline/tests/vectors/shown.json`
- Test: `app/tests/unit/{data,fold,shown,translit,refs,settings}.test.ts`

**Interfaces:**
- Produces:

```ts
// types.ts: names for the generated types. The data's shapes, from the schemas:
//   Catalog {schema, texts: {[id]: {title, date, script, role, license, credits?}}, chapters: CatalogChapter[]}
//   CatalogChapter {key: "MATT 6", files: {old, elis, public, links: boolean}, gaps: string[],
//                   old: Manuscript[], verses: number, hebrew?: string}
//   OldChapter {chapter, manuscripts: {[ms]: OldGroup[]}, primary: {[ref]: ms}, greek: {[id]: GreekToken}}
//   OldGroup {refs, src, w: OldWord[]}   OldWord {id, ms, rd, rs?, rsrc?, k, l, p, m, g?, b?, a?}
//   GreekToken {f, l, m, p}   ElisChapter {chapter, units: ElisUnit[]}
//   ElisUnit {refs, src, w: ElisWord[], markers?, variants?}   ElisWord {id, f, e?, es?, k, b?, a?}
//   PublicChapter {chapter, texts: {[id]: PublicVerse[]}}   PublicVerse {refs, src, t, ua?}
//   Lexicon {entries: {[lemmaId]: LexiconEntry}}   LexiconEntry {lemma, hw, p, freq, rank, greek, usually?}
//   GreekLexicon {entries: {[lemma]: {brief, strongs}}}   SearchShard {keys: {[key]: string[]}}
//   Occurrences {occ: {[lemmaId]: [ref, tokenId][]}}
export type Manuscript = "marianus" | "zogr" | "psal-sin"
// data.ts: every file through here
export class DataError extends Error { path: string; offline: boolean; status?: number }
export function dataUrl(path: string, root?: "data" | "content"): string   // BASE_URL + root + "/" + path
export function getJson<T>(path: string, root?: "data" | "content"): Promise<T>   // memoized; rejects with DataError
export function chapterFiles(c: CatalogChapter): {old?: string; elis?: string; public?: string}
     // "treebank/old/MATT/6.json", "ponomar/elis/MATT/6.json", "public/text/MATT/6.json", as c.files says
export const loadCatalog: () => Promise<Catalog>
export const loadLexicon: () => Promise<Lexicon>
export const loadGreekLexicon: () => Promise<GreekLexicon>
export function shardOf(lemmaId: string): string                    // lemmaId.slice(1, 3)
export function searchShard(key: string): string                    // key[0] if in а-я, else "_"
// fold.ts
export function markKey(form: string): string
export function fold(form: string): string
// shown.ts
export const PUBLIC: ReadonlySet<string>                            // corpus, checked, exception
export function oldShown(w: OldWord, spelling: "reading" | "manuscript"): string
export function todayWrittenOut(w: ElisWord): string | undefined
// translit.ts
export function translit(form: string): string
// refs.ts
export const BOOKS: readonly ["MATT", "MARK", "LUKE", "JOHN", "PS"]
export function toParam(key: string): string                        // "MATT 6" -> "MATT.6"
export function fromParam(param: string): string | null
export function refLabel(ref: string): string                       // "MATT 6.9" -> "Matthew 6:9";
                                                                    // "PS 71.0" -> "Psalm 71, title"
export function chapterLabel(c: {key: string; hebrew?: string}): string
export function parseRefQuery(q: string): {chapter: string; verse?: number} | null
// settings.ts
export type Settings = {v: 1; size: "s" | "m" | "l" | "xl"; theme: "system" | "light" | "dark";
  face: "church" | "plain"; english: "traditional" | "modern"; spelling: "reading" | "manuscript";
  today: boolean; interlinear: boolean; last?: string}
export const DEFAULTS: Settings                                     // m, system, church, traditional, reading, false, false
export function readSettings(store: Pick<Storage, "getItem">): Settings
export function writeSettings(s: Settings, store: Pick<Storage, "setItem">): void
export function settingsAttributes(s: Settings): Record<string, string>   // data-size, data-theme, data-face
```

  - The settings are stored under `iskoni.settings`.
  - `boot.js` repeats `settingsAttributes` without imports, and a test checks that the two agree.

- [ ] **Step 1: Write the failing tests.** Fixtures are written by hand, never copied from `build/data`.

```ts
test("fold matches the pipeline's vectors", () => {
  for (const [form, folded, marks] of vectors("fold.json")) {
    expect(fold(form)).toBe(folded); expect(markKey(form)).toBe(marks);
  }
});
test("shown forms follow the statuses", () => {
  for (const c of vectors("shown.json").old) expect(oldShown(c.word, c.spelling)).toBe(c.shown);
  for (const c of vectors("shown.json").today) expect(todayWrittenOut(c.word)).toBe(c.shown);
});
test("translit gives a Latin reading of a Slavonic word", () => {
  expect(translit("Отьче")).toBe("otĭče"); expect(translit("Ꙇскони")).toBe("iskoni");
  expect(translit("бѫдетъ")).toBe("bǫdetŭ"); expect(translit("ꙗко")).toBe("jako");
  expect(translit("цѣсарьствие")).toBe("cěsarĭstvie"); expect(translit("Ѡ҃че")).toBe("ōče");
  expect(translit("вꙑ")).toBe("vy"); expect(translit("на́шъ")).toBe("našŭ");
  expect(translit("ѿ")).toBe("ot");
});
test("references read and print both ways", () => {
  expect(fromParam(toParam("MATT 6"))).toBe("MATT 6"); expect(fromParam("XX.1")).toBeNull();
  expect(refLabel("MATT 6.9")).toBe("Matthew 6:9"); expect(refLabel("PS 71.0")).toBe("Psalm 71, title");
  expect(chapterLabel({key: "PS 50", hebrew: "51"})).toBe("Psalm 50 (51)");
  expect(parseRefQuery("Mt 6:9")).toEqual({chapter: "MATT 6", verse: 9});
  expect(parseRefQuery("john 1")).toEqual({chapter: "JOHN 1"});
  expect(parseRefQuery("Пс 50")).toEqual({chapter: "PS 50"});
  expect(parseRefQuery("отче")).toBeNull();
});
test("broken or older saved settings fall back to the defaults", () => {
  expect(readSettings(store("{not json"))).toEqual(DEFAULTS);
  expect(readSettings(store('{"v":0,"theme":"dark"}'))).toEqual(DEFAULTS);
  expect(readSettings(store('{"v":1,"theme":"dark","size":"huge"}')))
    .toEqual({...DEFAULTS, theme: "dark"});
});
test("a failed fetch says what failed", async () => {
  mockFetch(404);
  await expect(getJson("treebank/old/MATT/6.json"))
    .rejects.toMatchObject({path: "treebank/old/MATT/6.json", status: 404});
});
```

  - **`shown.json`** has `old` cases `{word: {ms, rd, rs?}, spelling, shown}`. It covers:
    - each status, for example `rs: "rule"`, `ms: "и҃с"` and `rd: "исоусъ"` show `и҃с`, while `rs: "corpus"`, `ms: "и҃съ"` and `rd: "исоусъ"` show `исоусъ`
    - a plain word (no `rs`), `ms: "ꙇже"` and `rd: "иже"`, shown as `иже`
    - the manuscript spelling, which always shows `ms`

    Its `today` cases are `{word: {f, e?, es?}, shown}`, for example `es: "rule"` shows nothing.
  - **The transliteration table** (lower-cased; marks and titlos dropped; superscript letters read as in `fold`):

    | Letters | Latin |
    |---|---|
    | а б в г д е/є ж | a b v g d e ž |
    | ѕ/ꙃ з/ꙁ и/і/ї/ꙇ ꙉ | dz z i đ |
    | к л м н о/ѻ/ᲂ п р с т | k l m n o p r s t |
    | у/ꙋ/ѹ/оу ф х ц ч ш щ | u f x c č š št |
    | ъ ꙑ/ы ь ѣ ю ꙗ ѥ | ŭ y ĭ ě ju ja je |
    | ѧ ѩ ѫ ѭ ѯ ѱ ѳ ѵ ѡ/ꙍ ѿ | ę ję ǫ jǫ ks ps th ü ō ot |

    A letter the table doesn't name passes through unchanged.

  - **Book names:** Matthew, Mark, Luke, John and Psalm. Query abbreviations are Mt, Matt, Mk, Mar, Lk, Jn, Ps, Psa, Мф, Мк, Лк, Ин and Пс. A Psalm number is the Septuagint's.
- [ ] **Step 2: Run them.** Expected: FAIL, because the modules don't exist.
- [ ] **Step 3: Implement.**
  - `types.mjs` generates `types.gen.ts` from `pipeline/schemas/*.schema.json`, and the generated file is committed. The schemas' titles are sentences, so it names each top-level type from a fixed map (`catalog` → `Catalog`, `old` → `OldChapter`, `search` → `SearchShard`, and so on). `types.ts` names the inner shapes as indexed types, for example `type OldWord = OldGroup["w"][number]`.
  - `fold.ts` ports `pipeline/src/iskoni_data/text/fold.py` table for table: NFD, drop `\p{Mn}` and `\p{Me}`, then NFC.
  - `data.ts` marks a `DataError` as `offline` when `navigator.onLine` is false or the fetch throws.
  - A Vitest test also validates `public/data/catalog.json`, one chapter of each bundle kind, and `lexicon.json` against the schemas with ajv. It is skipped without data.
- [ ] **Step 4: Run them.** `npx vitest run`. Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -m "feat(app): data access and the rules shared with the pipeline"`

### Task 4: The forms of every dictionary word (pipeline)

**Files:**
- Create: `pipeline/schemas/forms.schema.json`
- Modify:
  - `pipeline/src/iskoni_data/text/reading.py` (`shown_reading`)
  - `pipeline/src/iskoni_data/build.py` (writes `treebank/forms/<xx>.json`)
  - `pipeline/src/iskoni_data/validate.py`
- Test: `pipeline/tests/test_reading.py`, `pipeline/tests/test_build.py`

**Interfaces:**
- Produces:
  - `shown_reading(ms: str, rd: str, rs: str | None) -> str`: `rd` when `rs` is absent, `plain`, `numeral`, `none` or in `abbrev.PUBLIC`; otherwise `ms`.
  - `data/treebank/forms/<xx>.json`, which is `{"schema": 1, "forms": {lemma id: [[spelling, morph, count], ...]}}`. A shard is named like `occ/` (characters 2–3 of the id). Rows are sorted by morph, then count (most first), then spelling.
  - The spelling is the one the public app shows in reading spelling.

- [ ] **Step 1: Write the failing tests.**

```python
def test_shown_reading_matches_the_shared_vectors(repo_root):
    for case in json.loads((repo_root / "pipeline/tests/vectors/shown.json").read_text("utf-8"))["old"]:
        if case["spelling"] == "reading":
            w = case["word"]
            assert shown_reading(w["ms"], w["rd"], w.get("rs")) == case["shown"]

@pytest.mark.sources
def test_forms_count_every_word_of_each_dictionary_word(built):
    out, _ = built
    forms = {k: v for shard in out.glob("data/treebank/forms/*.json")
             for k, v in json.loads(shard.read_text("utf-8"))["forms"].items()}
    lexicon = json.loads((out / "data/treebank/lexicon.json").read_text("utf-8"))["entries"]
    assert set(forms) == set(lexicon)
    assert all(sum(n for _, _, n in rows) == lexicon[k]["freq"] for k, rows in forms.items())

@pytest.mark.sources
def test_forms_show_the_public_spelling(built):
    # Marianus writes к҃рщаѭ in John 1, and its reading form крьщаѭ was made by rule, so the row
    # shows the word as written
    rows = forms_of(built, lemma_id("крьщати", "V-"))
    assert any(s == "к҃рщаѭ" for s, _, _ in rows)
```

  - `built` is the session fixture in `pipeline/tests/conftest.py`: a build of the chapters in `ONLY`, returned as `(out, ctx)`. A partial build's lexicon counts only the chapters built, so the sums match.
  - `forms_of(built, lemma)` is a small helper in the test file that reads the lemma's shard.
- [ ] **Step 2: Run them.** Expected: FAIL, because `shown_reading` and the forms files don't exist.
- [ ] **Step 3: Implement.**
  - `shown_reading` follows Global Constraints.
  - The build counts `(shown spelling, morph)` per lemma over all three manuscripts, and writes the shards next to `occ/`.
  - Validation checks the shards against `forms.schema.json`, and checks that every key is in `lexicon.json`.
- [ ] **Step 4: Run** the full suite, `.venv/bin/ruff check pipeline` and a full build. Expected: the suite passes, 0 problems. The build report gives the forms' compressed size, about 1 MB or less.
- [ ] **Step 5: Commit.** `git commit -m "feat(data): forms of every dictionary word, for the dictionary's tables"`

### Task 5: The reading model: verse rows, the facts in a note, and grammar wording

**Files:**
- Create: `app/src/lib/rows.ts`, `app/src/lib/notes.ts`, `app/src/lib/grammar.ts`, `content/grammar/wording.json`
- Test: `app/tests/unit/{rows,notes,grammar}.test.ts`

**Interfaces:**
- Consumes: `types.ts` (with `Manuscript`), `data.ts`, `shown.ts`, `translit.ts`, `refs.ts` (Task 3).
- Produces:

```ts
export type Row = {refs: string[];                           // [] for a line with no canonical number
  label: string;                                             // "9", "1–2", "Title", or a line's own "20"
  old: {ms: Manuscript; groups: OldGroup[]} | null; today: ElisUnit[];
  english: PublicVerse[]; greek: PublicVerse[];
  gap: boolean;                                              // no manuscript has this verse (the catalog's gaps)
  lacks?: Manuscript}                                        // the chosen manuscript lacks it; another has it
export function buildRows(c: CatalogChapter, d: {old?: OldChapter; elis?: ElisChapter; pub?: PublicChapter},
  opts: {ms?: Manuscript; english: "traditional" | "modern"}): Row[]
export type Headword = {text: string; homograph?: string; settled: boolean}
export function headword(e: LexiconEntry | undefined): Headword
export type GreekFact = {form?: string; lemma: string; brief?: string; strongs?: string; grammar?: string;
  how: "linked" | "usually"}
export function greekFact(w: OldWord, ch: OldChapter, lex: Lexicon, glex: GreekLexicon, wd: Wording): GreekFact | undefined
export function otherManuscript(w: OldWord, ch: OldChapter, ms: Manuscript): {ms: Manuscript; word: OldWord} | undefined
export type Wording = {pos: Record<string, string>; values: Record<string, Record<string, string>>;
  genderless: string[]}
export const loadWording: () => Promise<Wording>        // getJson("grammar/wording.json", "content")
export function describe(pos: string, morph: string, wd: Wording): string
```

- [ ] **Step 1: Write the failing tests** (hand-written fixtures):

```ts
test("one row per verse when every layer agrees", ...)            // labels "1","2","3"
test("verses grouped in any layer share a row", () => {           // PS 50: today's unit [50.1, 50.2]
  const rows = buildRows(ps50, layers, {english: "traditional"});
  expect(rows.map(r => r.label)).toEqual(["1–2", "3"]);
  expect(rows[0].old!.groups.map(g => g.refs)).toEqual([["PS 50.1"], ["PS 50.2"]]);
});
test("a line with no canonical number keeps its place", ...)
     // PS 115: today's unit with refs [] and src ["115.0"] (its Alleluia) is the first row, label "Title";
     // PS 71: brenton, grc and lxx2012 verses with refs [] and src ["71:20"] share one row, label "20",
     // right after row "19"
test("a title verse is labeled Title", ...)                                      // PS 120.0 -> "Title"
test("gap verses get a row with today's text and the gap flag", ...)              // MATT 1: gap true, today set
test("the chosen manuscript's words, or the one read for each verse", ...)        // MATT 6.9 zogr (primary);
                                                                                  // ms: marianus
test("a verse the chosen manuscript lacks says which one has it", ...)           // lacks: "marianus", gap false
test("translations follow the English setting", ...)                             // kjv/web, brenton/lxx2012
test("a placeholder dictionary form is not settled", () => {
  expect(headword({lemma: "FIXME", hw: "FIXME", p: "V-", freq: 1, rank: 2874, greek: []}))
    .toEqual({text: "dictionary form not settled yet", settled: false});
  expect(headword({lemma: "свѣтъ#1", hw: "свѣтъ", p: "Nb", freq: 1, rank: 9, greek: []}))
    .toEqual({text: "свѣтъ", homograph: "1", settled: true});
});
test("a linked word gets its Greek word and meaning", ...)     // πάτερ, πατήρ, "father, Father, ancestor", "3962"
test("a Greek lemma with a homograph number finds its meaning", ...)  // l "εἰμί#1" -> entries["εἰμί"]
test("a Greek word Dodson lacks shows without a meaning", ...)       // brief undefined, lemma kept
test("a word with no Greek link gets the Greek it usually translates", ...)   // how: "usually"
test("the other manuscript's word is the one linked to the same Greek word", ...)
test("grammar in plain words", () => {
  expect(describe("Nb", "-s---mv--i", wd)).toBe("noun · vocative singular");
  expect(describe("V-", "3siia----i", wd)).toBe("verb · 3rd person singular imperfect");
  expect(describe("V-", "3saia----i", wd)).toBe("verb · 3rd person singular aorist");
  expect(describe("V-", "2spma----i", wd)).toBe("verb · 2nd person singular imperative");
  expect(describe("V-", "--pna----i", wd)).toBe("verb · infinitive");
  expect(describe("V-", "-sppamn-si", wd))
    .toBe("verb · present active participle, nominative singular masculine, short form");
  expect(describe("A-", "-s---fdpwi", wd)).toBe("adjective · dative singular feminine, long form");
  expect(describe("Pp", "1s---ma--i", wd)).toBe("personal pronoun · 1st person accusative singular");
  expect(describe("C-", "---------n", wd)).toBe("conjunction");
});
test("every grammar code has wording", ...)   // every value of the treebank's header lists; with data, every
                                              // (pos, morph) in public/data gives wording with no "?"
```

  - **Grammar wording rules**, in `wording.json` and `describe`. The words come after the part of speech and " · ":

    | Kind | Order | Example |
    |---|---|---|
    | finite verb (mood `i`, `s`, `m`, `o` and the combined moods) | person, number, tense, mood, voice | 3rd person singular imperfect |
    | participle (mood `p`) | tense, voice, mood, then ", " case, number, gender, then ", " strength | present active participle, nominative singular masculine, short form |
    | infinitive and supine (mood `n`, `u`) | mood | infinitive |
    | everything else | person, case, number, gender, then ", " strength, then ", " degree | dative singular feminine, long form |

    - Leave out: indicative; active, except on participles; tense, with the imperative, the infinitive and the supine; the positive degree; any `-`, `x` (uncertain) or `z` (no case) value; and gender for `Nb`, `Ne`, `Pp` and `Pk` (the `genderless` list).
    - Strength reads `w` as "long form", `s` as "short form" and `t` as "long or short form".
    - Combined values read as "genitive or dative".
    - The part-of-speech words are ours: "noun" for `Nb`, "proper noun" for `Ne`, and so on.
    - In the data, the moods are `i`, `p`, `m`, `n`, `s` and `u`, and one finite verb is passive.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - **`buildRows`** unites the canonical refs of every old group, today's unit and translation verse that hold more than one ref. Each set of refs is one row, rows go in verse order, and labels use an en dash.
  - An item with empty `refs` gets a row of its own, right after the row of the item before it in its own layer (first, if there is none). Translation and Greek verses with the same `src` share that row. Its label is the verse number of its `src` ("Title" for 0).
  - Without `ms`, each verse's words come from `primary[ref]`. With `ms`, they come from that manuscript, and a verse it lacks gets `lacks`. `gap` is set when the row's refs are in the catalog's `gaps`.
  - **`greekFact`** takes a linked word's Greek from `ch.greek[w.g]`, or else the entry's `usually`. It strips `#n` before looking a lemma up in Dodson's lexicon.
- [ ] **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -m "feat(app): verse rows, note facts and plain-English grammar"`

### Task 6: The reading screen

**Files:**
- Create: `app/src/pages/read.astro`, `app/src/islands/{Reader,Row,Word,Switches,ChapterNav,DataError}.tsx`, `app/src/styles/reader.css`
- Test: `app/tests/e2e/reader.spec.ts`

**Interfaces:**
- Consumes: Tasks 3 and 5.
- Produces:
  - Each word is a `<button class="w" data-id lang="cu" aria-label={translit}>` inside `<div role="group" aria-label="Matthew 6:9">`.
  - The `onOpen(word, row)` callback is used by Task 7.
  - The reader's URL is `read/?c=MATT.6&v=9&ms=marianus&today=1`. `v` scrolls to the verse and highlights it. `ms` appears only when the reader picks a manuscript. `today=1` turns Today's text on (search results use it).
  - On load, the reader saves the chapter's `c` as the setting `last`, for "Continue reading".

- [ ] **Step 1: Write the failing end-to-end tests** (real data, `npm run data && npm run build && npm run preview`):

```ts
test("opens Matthew 6 at verse 9 from Zographensis", ...)   // h1 "Matthew 6"; verse 9's 6th word "Отьче";
                                                             // label "Codex Zographensis, about 1000"
test("the Manuscript switch shows the edition's letters", ...)       // "Ѡ҃че"; persists after reload
test("Today's text puts the service-book verse under each verse", ...)   // verse 9's line has "на́шъ"
test("Interlinear prints the Greek word under each word, marked as Greek", ...)  // "πάτερ" under Отьче
test("in the Psalter, Interlinear marks the Greek a word usually translates", ...)
     // PS 50.3: "≈ ἐλεέω" under Помилоуи, nothing under по (no Greek)
test("a translation stays hidden until asked", ...)   // KJV "Our Father which art in heaven" after a click;
                                                      // modern English gives "Our Father in heaven"
test("Matthew 1 shows today's text with a note for each verse", ...)   // 25 rows, each with the gap note
test("Psalm 50 shows both numbers and keeps its title verses together", ...)   // "Psalm 50 (51)", row "1–2"
test("Psalm 118 shows all 176 verses and a note opens in the last", ...)
test("the edition's brackets print as they are", ...)   // JOHN 1.11 (Zographensis): "п[риѧ]шѧ"
test("an unknown chapter in the address says so", ...)  // read/?c=MATT.99 and read/: "No such chapter",
                                                        // with a link to the home page
test("the passage is one tab stop and the arrow keys move word by word", ...)
test("the page fits 320 pixels without sideways scrolling", ...)   // scrollWidth <= innerWidth, MATT 6, PS 118
```

  - **The gap note reads:** "No old text survives for this verse in the data. Today's text is shown instead."
  - **The manuscript note reads:** "Codex Marianus lacks this verse." with a link, "Read it in Codex Zographensis". It appears on a row with `lacks`.
  - A row with no canonical refs shows its label in the soft colour and has no gap note.
- [ ] **Step 2: Run them.** `npx playwright test tests/e2e/reader.spec.ts --project chromium --trace off`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - The reader loads the catalog and the chapter's files as `chapterFiles` names them, then `buildRows`.
  - **Switches:**
    - Spelling is a two-button segmented control: "Reading spelling" and "Manuscript".
    - "Today's text" and "Interlinear" are toggles with `aria-pressed`.
    - These three persist through `settings.ts`.
    - A `<select aria-label="Read from">` appears only when the catalog lists two manuscripts. It sets `ms` in the URL.
  - **Interlinear** puts under each word, with `lang="grc"`: the linked Greek form, or `≈` and the Greek it usually translates, or nothing when the word has no Greek. A legend above the passage explains `≈`.
  - **Rows:**
    - The verse label comes first.
    - Then the old words, with `b` and `a` as text around each button. Words print exactly as the data has them, the edition's brackets and "..." included.
    - Then "Show translation", which reveals the English and the Greek verse, each labeled with its catalog title.
    - Then today's line, labeled "Today's service books (1751)" as in the mockup, with its own verse number in brackets where it differs.
  - Psalms show `chapterLabel`, and there are previous and next chapter links.
  - Every load failure renders `DataError` with the failed path, "Try again", and, offline, Task 12's message.
- [ ] **Step 4: Run them.** Expected: PASS in Chromium.
- [ ] **Step 5: Commit.** `git commit -m "feat(app): the reading screen with its three switches"`

### Task 7: Word notes and "Report a mistake"

**Files:**
- Create: `app/src/islands/{WordNote,TodayNote}.tsx`, `app/src/lib/report.ts`, `app/src/styles/note.css`
- Test: `app/tests/unit/report.test.ts`, `app/tests/e2e/note.spec.ts`

**Interfaces:**
- Consumes: Task 5's facts and Task 6's `onOpen`.
- Produces:

```ts
export const REPO = "https://github.com/cwgilgalad/Iskoni"
export type Report = {what: string; where: string; ids: string[]; shown: string; page: string; app: string; data: string}
export function reportText(r: Report): string
export function reportUrl(r: Report): string   // REPO + "/issues/new?title=…&body=…", both encoded;
                                               // the title is "Mistake: {shown}, {where}"
```

  - `app` and `data` come from `version.json` (Task 1).

- [ ] **Step 1: Write the failing tests.**

```ts
test("a report names the word, where it is and the versions", () => {
  expect(reportText(r)).toBe("What: word note\nWhere: Matthew 6:9 (zogr:3523813)\nShown: Отьче\n" +
    "Page: http://localhost/read/?c=MATT.6&v=9\nApp: abc1234 · Data: 0f1e2d3c\n\nWhat's wrong:\n");
  const url = new URL(reportUrl(r));
  expect(url.origin + url.pathname).toBe("https://github.com/cwgilgalad/Iskoni/issues/new");
  expect(url.searchParams.get("title")).toBe("Mistake: Отьче, Matthew 6:9");
  expect(url.searchParams.get("body")).toBe(reportText(r));
});
```

  End-to-end tests:

```ts
test("tapping a word opens its note, short answer first", ...)   // Отьче: "from отьць", "noun · vocative
                                                                  // singular", "Greek πάτερ (πατήρ): father,
                                                                  // Father, ancestor", "not yet checked"
test("More adds the Greek, the manuscript spelling, the full tag and the sources", ...)
     // "Ѡ҃че · Codex Zographensis", "Nb -s---mv--i", "Dodson", the treebank credit, and
     // "Codex Marianus: Ѡтьче" (Marianus writes Ѡ҅тьче; its reading spelling keeps the Ѡ)
test("Enter opens the note and Escape returns focus to the word", ...)
test("Report a mistake links to a prefilled issue", ...)            // href holds "zogr%3A3523813"
test("on a phone the note slides up from the bottom", ...)         // 375×667: the note's bottom = 667
test("a word with an unsettled dictionary form says so", ...)       // PS 24.19 Вѣхъ
test("today's word note shows the printed word and its source", ...)
     // MATT.6.9:5 "ѻ҆́ч҃е": no written-out form (its expansion was made by rule); "Elizabeth Bible, 1751";
     // "A full note on this word will appear once it has been checked."
```

- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - **The note** is `role="dialog"` with `aria-labelledby`. Above 640 pixels it is a popover next to the word; at 640 or below it is a sheet at the bottom. Focus moves into it. Escape, the close button or a tap outside closes it, and focus returns to the word.
  - **Short answer**, in this order, as in the mockup:
    1. the form as shown
    2. the meaning line, labeled "Dodson's Greek–English lexicon, not yet checked":
       - a linked word: "Greek {form} ({lemma}): {brief}", with "({lemma})" only when it differs from the form
       - otherwise: "usually translates Greek {lemma}: {brief}"
       - without `brief`, the Greek alone; with no Greek at all, "No meaning yet."
    3. "from {headword}", linked to `word/?l=`
    4. the grammar in words
  - **"More"** (`aria-expanded`) adds:
    - the Greek word with its grammar and Strong's number
    - the manuscript form, the manuscript's title and date, and its edition from the catalog's credits
    - the verse, with the manuscript's own number where it differs
    - the other manuscript's word
    - the raw tag
    - the sources and statuses: "Grammar, dictionary form and Greek link: PROIEL/TOROT treebank (CC BY-NC-SA 4.0)" and "Greek meaning: Dodson's Greek–English lexicon (CC0), not yet checked"
  - **Today's word note** shows the printed word, its written-out form when `todayWrittenOut` gives one, "Elizabeth Bible, 1751 (Ponomar project, GPL-3.0)", and "A full note on this word will appear once it has been checked."
  - **Every note** ends with "Report a mistake" (opens in a new tab) and "Copy the report".
- [ ] **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -m "feat(app): word notes with sources, statuses and Report a mistake"`

### Task 8: Dictionary pages

**Files:**
- Create: `app/src/pages/word.astro`, `app/src/islands/{Dictionary,FormsTable,Occurrences}.tsx`, `app/src/lib/forms.ts`, `app/src/styles/dictionary.css`
- Test: `app/tests/unit/forms.test.ts`, `app/tests/e2e/dictionary.spec.ts`

**Interfaces:**
- Consumes: Task 4's forms shards, `occ/`, and Tasks 3 and 5.
- Produces:

```ts
export type FormTable = {title: string; rows: string[]; cols: string[]; cells: [string, number][][][]}
export function formTables(pos: string, rows: [string, string, number][], wd: Wording): FormTable[]
```

- [ ] **Step 1: Write the failing tests.**
  - `forms.test.ts`:
    - **`a noun's forms make a case-by-number table`**: rows are nominative, accusative, genitive, dative, instrumental, locative and vocative; columns are singular, dual and plural; an empty cell is `[]`.
    - **`a verb's forms make one table per tense and mood`**: titles include "present", "aorist", "imperfect" and "imperative"; rows are 1st, 2nd and 3rd person.
    - **`forms that fit no table are listed by their wording`**: infinitive, supine and participles, as one table per gender for participles.
    - **`adjectives get one table per gender`**.
  - End-to-end:

```ts
test("the dictionary page for отьць", ...)   // "отьць", "noun", "335 times · the 41st most common word",
                                            // "πατήρ 303", the vocative singular cell holds "Отьче"
test("occurrences open the verse in the reader", ...)   // expand "Matthew 6" -> verse 9 -> reader at v=9
test("a placeholder's page says its dictionary form is not settled", ...)   // word/?l=Lfb30db639a
test("an unknown word id says so", ...)                 // word/?l=L0000000000 -> "No such dictionary word"
```

- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** The page shows, in order:
  1. the headword, with its homograph number as a superscript
  2. the part of speech
  3. the count and rank ("1st", "2nd", "3rd" and "41st"-style ordinals)
  4. the Greek-based meaning, labeled
  5. the Greek equivalents with counts and Dodson's meanings
  6. the forms tables
  7. the occurrences, grouped by chapter in canonical order with counts. Opening a group loads that chapter's old file and lists each verse's words, with the word marked and a link to `read/?c=…&v=…`
  8. "Report a mistake"
- [ ] **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -m "feat(app): dictionary pages with forms tables and every occurrence"`

### Task 9: Search and the Slavonic letter keyboard

**Files:**
- Create: `app/src/pages/search.astro`, `app/src/islands/{Search,Keyboard}.tsx`, `app/src/lib/search.ts`
- Test: `app/tests/unit/search.test.ts`, `app/tests/e2e/search.spec.ts`

**Interfaces:**
- Produces:

```ts
export type WordHit = {lemma: string; entry: LexiconEntry; exact: boolean}
export function findWords(query: string, lex: Lexicon, shard: SearchShard): WordHit[]   // at most 50
export function findVerses(query: string, shard: SearchShard): string[]
export const LETTERS: readonly string[]   // ѣ ѫ ѧ ѩ ѭ ꙗ ѥ ъ ь ꙑ і ѵ ѳ ѯ ѱ ѡ ꙋ ѕ and the titlo ҃
```

  - `Keyboard` takes `{target: HTMLInputElement | HTMLTextAreaElement}` and inserts at the caret.

- [ ] **Step 1: Write the failing tests.**
  - Unit:
    - **`exact spellings come first, then headwords, then words that start the same`**: results are ranked by `rank`.
    - **`search never lists a placeholder`**.
    - **`accents and titlos don't matter`**: `findWords("ѻ҆́тче", …)` equals `findWords("отче", …)`.
    - **`an empty or one-letter query finds nothing`**.
  - End-to-end:

```ts
test("отче finds the dictionary word отьць and verses of today's text", ...)  // "LUKE 15.12" is listed
test("today's abbreviated words are found by their letters", ...)            // "оче" lists "MATT 6.9"
test("a verse reference opens the reader", ...)                              // "Mt 6:9" -> read/?c=MATT.6&v=9
test("the letter keyboard types ѣ where the caret is", ...)
test("search keeps its query in the address", ...)                           // search/?q=отче after reload
```

- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - The query is folded with `fold`.
  - Loaded on demand: `treebank/search/<s>.json` for dictionary words (plus headword folds over `lexicon.json`) and `ponomar/search/<s>.json` for today's verses.
  - Results come in three sections: "Verse", "Dictionary words" (headword, part of speech, count) and "Today's text" (references, which open `read/?c=…&v=…&today=1`).
  - The letter keyboard is a toggle button, "Slavonic letters". Its buttons are labeled with the letter's name, for example "yat ѣ", and they keep focus in the box.
- [ ] **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -m "feat(app): search by spelling, dictionary word and verse, with a letter keyboard"`

### Task 10: Handouts

**Files:**
- Create: `app/src/pages/handout.astro`, `app/src/islands/Handout.tsx`, `app/src/styles/print.css`
- Modify: `app/src/islands/Reader.tsx` (the "Make a handout" link)
- Test: `app/tests/e2e/handout.spec.ts`

**Interfaces:**
- Consumes: Tasks 5 to 7.
- Produces: the handout URL is `handout/?c=MATT.6&from=9&to=13&parts=old,today,il,tr,notes`. The reader's "Make a handout" opens it.

- [ ] **Step 1: Write the failing end-to-end tests.**

```ts
test("a handout of the Lord's Prayer has the chosen parts and the credits", ...)
     // print media: verses 9–13 only; parts follow the checkboxes; credits name "Codex Zographensis",
     // "CC BY-NC-SA 4.0", "Elizabeth Bible, 1751 (Ponomar project, GPL-3.0)", "Dodson (CC0)"
test("the word list holds each word of the passage once", ...)     // with "dictionary form not settled yet"
                                                                    // for PS 24.19's Вѣхъ
test("the handout prints to PDF", ...)                             // Chromium: page.pdf() of MATT 6.9–13 with
                                                                    // parts=old,today,tr is 1 A4 page
test("a handout range past the chapter's end is cut to the chapter", ...)   // MATT 6, from=30&to=99: verses
                                                                            // 30–34; from > to: "No such verses"
```

- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - The parts are checkboxes: old text (on), today's text, interlinear meanings, translation, and word list. The word list holds each distinct word's shown form, dictionary form, grammar and Greek meaning.
  - The spelling follows the settings, and a "Print or save as PDF" button calls `window.print()`.
  - `print.css` hides the header, the footer and the controls, and avoids breaking a verse across pages.
  - The credits always print: every text used, with its title, date and license, plus "Made with Iskoni" and the page address.
- [ ] **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -m "feat(app): handouts that print with their credits"`

### Task 11: Home, settings, sources and the data download

**Files:**
- Create: `app/src/islands/{Home,Settings,Sources}.tsx`, `app/src/pages/{settings,sources}.astro`, `app/scripts/zips.mjs`
- Modify: `app/src/pages/index.astro`
- Test: `app/tests/unit/boot.test.ts`, `app/tests/e2e/{home,settings,sources}.spec.ts`

**Interfaces:**
- Consumes: `settings.ts` and `boot.js` (Task 3), and the catalog.
- Produces: `dist/downloads/iskoni-data-{treebank,ponomar,public}.zip`. Each zip holds its own folder with its `LICENSE.txt` or `README.txt`, and `catalog.json` is downloaded separately.

- [ ] **Step 1: Write the failing tests.**
  - **`boot.js and settings.ts set the same attributes`** (happy-dom: store dark and plain, run `boot.js`, compare with `settingsAttributes`).
  - End-to-end:

```ts
test("the home page offers the five books, and a book opens its chapters", ...)   // opening each shows 89
                     // Gospel chapters in all and Psalms 1–151; Psalm 1 marked "not in the Sinai Psalter"
test("continue reading returns to the last chapter", ...)
test("settings change the page at once and persist", ...)       // dark: html[data-theme=dark]; plain face; size xl
test("the sources page credits every text in the catalog", ...)  // all 12 catalog texts' titles and licenses;
                                                                 // links to the three license files and downloads
```

- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - **Home**, kept sparse: "Continue reading" (once there is a last chapter), a search box that goes to `search/`, and the five books (Matthew, Mark, Luke, John, Psalms). Each book is a disclosure button that shows its chapter grid in place. Nothing else.
  - **Settings:**
    - text size (4)
    - theme (system, light, dark)
    - Slavonic typeface (church, plain)
    - English (traditional, modern)
    - the defaults for the switches
    - "Read offline", Task 12's offline panel

    Each change applies at once.
  - **Sources:**
    - the catalog's texts with their credits
    - our list of the other sources (Ponomar, KJV, WEB, Brenton, LXX2012, the Patriarchal Text, Robinson–Pierpont, Dodson, the fonts) with licenses
    - the app's GPL-3.0 and the content's CC BY-SA 4.0
    - the three data downloads

    The zips are built with fflate.
- [ ] **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -m "feat(app): home, settings, sources and the open data download"`

### Task 12: Offline use and installing

**Files:**
- Create: `app/src/sw.ts`, `app/scripts/sw.mjs`, `app/scripts/icons.mjs`, `app/public/manifest.webmanifest`, `app/public/icons/{192,512,maskable-512,apple-180}.png`, `app/src/islands/OfflinePanel.tsx`, `app/src/lib/offline.ts`
- Test: `app/tests/unit/offline.test.ts`, `app/tests/e2e/offline.spec.ts`

**Interfaces:**
- Consumes: `dist/data-files.json`, which `sw.mjs` writes with each data file's path and size, and `dist/version.json` (Task 1).
- Produces:
  - `collections(catalog: Catalog, files: {path: string; size: number}[]): Record<"gospels" | "psalter" | "dictionary", {paths: string[]; bytes: number}>`. The dictionary collection is `occ/`, `forms/` and both `search/` folders.
  - The service worker:
    - precaches the app's shells, assets, fonts, `version.json`, `catalog.json`, `lexicon.json`, `greek-lexicon.json` and `content/`, and nothing else from `data/` or `downloads/`
    - answers a navigation with a query string from its shell
    - serves `data/` cache-first from the cache `data-<hash>`
    - on activate, deletes older `data-*` caches

- [ ] **Step 1: Write the failing tests.**
  - Unit:
    - **`collections hold every file the catalog names, and nothing from links/`**
    - **`sizes add up from data-files.json`**
  - End-to-end, in Chromium only (Playwright emulates going offline for service workers only in Chromium; the other engines still run the rest of the suite):

```ts
test("a chapter opened once reloads offline", ...)
test("a downloaded Psalter opens offline", ...)        // download "The Psalter" -> offline -> PS 50 renders
test("an unsaved chapter offline shows the message, not a blank page", ...)
     // "This chapter isn't saved for offline reading yet. Connect to the internet to open it, or download
     // the Gospels or the Psalter for offline reading." and "Try again"
test("the manifest and its icons are there", ...)      // name "Iskoni", display "standalone", 4 icons load
```

- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - `sw.mjs` bundles `src/sw.ts` with esbuild into `dist/sw.js`, names the data cache from `version.json`'s `data`, and writes `data-files.json`. It then runs `injectManifest` with `ignoreURLParametersMatching: [/.*/]`.
  - The offline panel lists the three collections with their sizes, fetches them with a progress bar, and calls `navigator.storage.persist()`. On failure it says how many files failed, with "Try again".
  - `icons.mjs` renders `Искони`'s first letter in Ponomar, red on paper, with Playwright. Run it once and commit the PNGs.
  - Manifest: `start_url` and `scope` `./`, `background_color` `#fbfaf7`, `theme_color` `#a33a2a`.
- [ ] **Step 4: Run them.** Expected: PASS in Chromium.
- [ ] **Step 5: Commit.** `git commit -m "feat(app): offline reading and installing"`

### Task 13: Quality gates and CI in three engines

**Files:**
- Create: `app/tests/e2e/{a11y,marks,privacy,motion}.spec.ts`, `app/scripts/budget.mjs`, `.github/workflows/pages.yml`
- Modify: `.github/workflows/data.yml`, `app/playwright.config.ts`, `README.md`

**Interfaces:**
- Consumes: everything above.
- Produces:
  - `budget.mjs DIST` prints the first-visit and offline sizes, compressed, and exits 1 past either budget.
  - Playwright projects: `chromium` and `phone` (Task 1) always, plus `firefox`, `webkit` and `iphone` (WebKit as an iPhone 13) when `PW_ALL=1`.

- [ ] **Step 1: Write the failing tests.**

```ts
test("no accessibility violations", ...)   // axe, tags wcag2a wcag2aa wcag21a wcag21aa, on: home; reader with each
                                           // switch; a note with More open; dictionary; search with results;
                                           // handout; settings; sources; light and dark
test("marks sit on their letters", ...)    // for "Ѡ҃че", "и҆́же", "є҆сѝ", "нб҃сѣ́хъ", "ст҃и́тсѧ", "гдⷭ҇и",
     // "є҆ди̑ны", "пред̾", "Ꙇскони", "бꙑстъ" in each Slavonic family: on a canvas, the ink each mark adds
     // has its horizontal centre inside its base letter's advance (±15%); screenshots kept as artifacts
test("the app makes no requests to anyone else", ...)   // all requests during every flow are same-origin
test("reduced motion turns off the note's slide", ...)  // prefers-reduced-motion: transition-duration 0s
```

- [ ] **Step 2: Run them.** Expected: FAIL where the earlier tasks left gaps. Fix each gap in the task's own files, and give each fix a test that failed first.
- [ ] **Step 3: Implement.**
  - **`budget.mjs`:** the first visit is `index.html` and what it loads (JS, CSS, `boot.js`, manifest, `sw.js`) plus `catalog.json`, gzip −9 (fonts excluded); it must be under 250,000 bytes. Everything offline (`dist/` without `downloads/`) must be under 15,000,000 bytes.
  - **The `site` job:** after the build it runs `npx playwright install --with-deps chromium firefox webkit`, `PW_ALL=1 npm run e2e -- --trace off` and `node scripts/budget.mjs dist`. It uploads the Playwright report and the mark screenshots, and keeps `iskoni-site`.
  - **`pages.yml`:** `on: workflow_dispatch` only. It builds and deploys with `actions/deploy-pages`. Nobody runs it until you choose to release.
  - **README:** "Running the app" covers `npm ci`, `npm run data`, `npm run dev`, the tests, and the private preview from the `iskoni-site` artifact.
- [ ] **Step 4: Run** `npm test`, `npm run e2e -- --project chromium --trace off` and `node scripts/budget.mjs dist`. Then push the branch so CI runs all three engines. Expected: all green, with both budgets printed under their limits.
- [ ] **Step 5: Commit.** `git commit -m "test(app): accessibility, rendering, privacy and budget gates in three engines"`
