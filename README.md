# Iskoni

Iskoni is a free web app for learning Old Church Slavonic, the language of the oldest Slavonic manuscripts, by reading them: the Gospels, the Psalms, prayers and sermons. Every word has a note. A traditional course of about 30 chapters leads you in, and a few minutes of review a day keeps what you've learned. Wherever a passage is still read in church, the Church Slavonic Bible of 1751 (the Elizabeth Bible) opens under it, and each difference between the two is explained. It runs entirely in your browser, with no accounts, no server, and no ads or tracking.

The approved design is in [docs/design](docs/design/2026-12-11-iskoni-design.md), and the build plans are in [docs/superpowers/plans](docs/superpowers/plans).

## Where it stands

Version 1.0, the first release, is the design's Stage 1 (plans 1 to 4). Download it from [Releases](https://github.com/cwgilgalad/Iskoni/releases): `iskoni-v1.0.html` is the whole app in one file, which you open by double-clicking it, and `iskoni-v1.0.zip` is the same app as a folder of pages. There is no public site yet. Version 1.0 has:

- a reader for the four Gospels and the Psalter, with the grammar of every word and, for most words of the Gospels, the Greek word it translates;
- the dictionary, search, handouts, offline reading and the daily review;
- the course's first 12 chapters, with the story of the language.

Part III of the course, chapters 13 to 22, has been added since (plan 5). It teaches the verb, through the Gospel story. So this repository's course has 22 chapters, and the next release will carry them all. Plans 6 to 8 will finish the design's Stage 2: chapters 23 to 30, then today's text matched word by word in all the Gospels and the Psalter, with the church year, and last, search by grammar and by Greek.

Every lesson, exercise, meaning and note written for these chapters has passed the build's checks and a second AI's check against published sources. No specialist has checked them yet, and the app says so.

To look at work newer than the release, download a build from CI, as [The private preview](#the-private-preview) describes.

## Links

- [Report a mistake or ask a question](https://github.com/cwgilgalad/Iskoni/issues)
- [The PROIEL and TOROT treebanks](https://github.com/syntacticus/syntacticus-treebank-data), through Syntacticus: the old texts, with every word's grammar, its dictionary form and its link to the Greek (CC BY-NC-SA 4.0)
- [The Ponomar project](https://github.com/typiconman/ponomar): the Elizabeth Bible (GPL-3.0)
- [eBible.org](https://ebible.org): the King James Version, the World English Bible, Brenton's English Septuagint and its 2012 update, and Brenton's Greek Septuagint (public domain)
- [The Patriarchal Text](https://github.com/byztxt/greektext-antoniades) (Antoniades, 1904/1912): the Greek Gospel verses, with accents from [the Robinson–Pierpont Byzantine Text](https://github.com/byztxt/byzantine-majority-text) (2005) (public domain)
- [Dodson's Greek–English lexicon](https://github.com/biblicalhumanities/Dodson-Greek-Lexicon) (2010): meanings of Greek words (public domain)
- [Licenses](#licenses): the license of each folder of this repository

## Building the data

The data pipeline needs Python 3.12 or later.

```sh
python3 -m venv .venv && .venv/bin/pip install -e "pipeline[dev]"
.venv/bin/iskoni-data fetch
.venv/bin/iskoni-data build
```

`fetch` downloads the pinned sources into `.cache/sources`. `build` writes the data into `build/data/`, checks it, and writes a report and an ID manifest into `build/reports/`. It exits with status 1 if a check fails.

- `build --only "MATT 6,PS 50"` builds just those chapters, for a quick look.
- `build --previous OLD/id-manifest.json` also checks that every dictionary word of an earlier build keeps its id, or that `data-src/public/id-migrations.json` moves the id to a new one, so that learners' saved words carry over.
- Every build of all the chapters also fails if it has lost the id of a word in a released version (`data-src/public/released-ids.json`), because learners' saved cards name words by id and the app doesn't move them.

## Running the app

The app in `app/` is a static website that reads the data in the browser. It needs Node 22.23.4 or later, and the data built as above.

```sh
cd app
npm ci
npm run data      # copies build/data and content/ into public/ (ISKONI_DATA names another data folder)
npm run dev       # serves the app at http://localhost:4321/
npm test          # unit tests
npm run check     # type checks
npm run build     # checks the course against the data, writes the site to dist/, and checks that no code file carries data
npm run e2e       # end-to-end tests against the built site, in Chromium, at desktop and phone width
node scripts/budget.mjs dist   # the first visit under 250 KB and everything offline under 15 MB, compressed
npm run standalone       # checks the course, then writes the copy that opens from its folder, and its zip, to standalone/
npm run e2e:standalone   # end-to-end tests of that copy, its pages opened as files
npm run single           # checks the course, then writes the copy that is one HTML file to single/
npm run e2e:single       # end-to-end tests of that file, opened by its address
```

The end-to-end tests include accessibility checks (axe, WCAG 2.1 AA, light and dark), marks drawn on their letters in each Slavonic typeface, no requests to anyone else, and reduced motion. `PW_ALL=1 npm run e2e` runs them in Firefox, WebKit and WebKit as an iPhone too, as CI does; install those browsers once with `npx playwright install firefox webkit`.

The fonts in `app/public/fonts` are committed. `npm run fonts` rebuilds them from the files pinned in `app/fonts.json`, subset to the letters the data uses; run it after `npm run data`, and only when a pin or the data's letters change (it downloads the pinned files, so behind a proxy run it with `NODE_USE_ENV_PROXY=1`). The app icons in `app/public/icons` are committed too; `npm run icons` draws them again.

### The private preview

Every CI run builds the site, runs all the checks above in the three engines, and keeps the site as the `iskoni-site` artifact (Actions, the run, Artifacts). It isn't put on the web, though anyone who can see the repository's Actions runs can download it. To look at it, unzip it and serve the folder at the root of a local address, for example:

```sh
npx serve iskoni-site        # or: python3 -m http.server -d iskoni-site 8000
```

The `pages` workflow publishes the site on GitHub Pages. It runs only by hand, once the repository's Pages settings name GitHub Actions as the source.

### The copies to download, and releases

The repository holds no built pages: `npm run build` makes them from `app/src`, with the data. `npm run standalone` makes a second copy of the site for people to download: unzip it, open `index.html` (double-click it), and it works with no server, no install and no internet. A browser reading files from disk runs no module scripts, fetches no files and keeps no service worker, so in that copy each page is a file (`read.html`), one classic script (`app.js`) brings each page to life, each data file is read from a script of the same name that hands its bytes, whole, to the page, and there is nothing to download for offline reading. Every CI run builds it, tests it in the three engines with its pages opened as files, and keeps its zip as the `iskoni-standalone` artifact.

`npm run single` makes a third copy: one HTML file of about 13 MB (`single/iskoni-preview.html`, or `iskoni-<release>.html` when `ISKONI_VERSION` is set) that holds every page, typeface and data file itself. Download it and double-click it: it needs no server, no folder and no internet. It holds no data downloads, and each link is a query on the file (`?page=read&c=MATT.6`), so each page change reloads the file. CI builds it, tests it in the three engines by its file address, and keeps it as the `iskoni-single` artifact.

To publish a release, first run `iskoni-data build` and `iskoni-data released-ids v1.0`, with the new tag in place of `v1.0`, and commit `data-src/public/released-ids.json`: from then on no build may lose a word that people may have saved. Then open Releases on GitHub, then Draft a new release; choose a new tag such as `v1.0`, give it a title and notes, and select Publish release. The `release` workflow then builds the data and both copies from that tag, checks them in Chromium, and attaches them to the release as `iskoni-v1.0.html` (the one file) and `iskoni-v1.0.zip` (the folder). Actions shows its progress. Nothing is built or published until you publish a release.

## The course and your progress

**Where your progress lives.** Your review cards, the chapter steps you've done and your settings are kept in your browser, on your device, and nowhere else. There are no accounts and no server. If the browser can't keep it, as in some private windows, Settings says so, and your progress lasts only while the page is open. A browser can also clear a site's data. On an iPhone, Safari can clear it after about a week without a visit; adding Iskoni to your Home Screen keeps it. The copy that opens from its folder keeps your progress in the browser's local storage, as it keeps your settings.

**Saving it to a file.** In Settings, under "Your progress", **Save my progress to a file** saves everything in one file, such as `iskoni-progress-2026-12-15.json`. **Load progress from a file**, on this device or another, merges that file with what is already there:

- for each card, the more recent review counts;
- a chapter step done in either place counts as done;
- the file's settings are applied.

Once you have 20 cards, the end of a review reminds you to save a file if you haven't saved one for 30 days. It reminds you at most once in 30 days.

**Where the course lives.** The course is ours, in `content/` (CC BY-SA 4.0): each chapter's lesson, guide notes, exercises, check items and forms in `content/course/<nn>.json`; the meanings of the course's words in `content/meanings.json`; the notes on each difference between an old text and today's, verse by verse, in `content/differences/<book>/<chapter>.json`, with the notes many verses share in `content/differences/common.json`; and the story of the texts in `content/story.json`. Today's words in each chapter's new verses are paired with the old words and given their grammar by hand, in `data-src/treebank/today/<book>/<chapter>.json`, in place of the build's own pairing. Those files extend the treebank's grammar, so they share its license, and name today's words by number, never quoting them.

**How course content is checked.** Each item carries a status:

- `draft`: written, not yet checked. It shows only in the review build, marked "Draft: not checked".
- `ai-checked`: drafted from the scholarly data, then checked by a second AI against published sources. It shows, marked "Not yet checked by a specialist".
- `checked`: checked by a specialist. It is marked with their name and their sources, where the record gives them.

Each course file is checked against its schema and against the data:

- every id it uses is in the data;
- every passage holds the words it marks;
- every form, Greek word or grammar label that an exercise calls right is right in the data, and every one it calls wrong is wrong;
- no item claims more checking than its record shows.

An item becomes AI-checked in three steps. The build checks it as above. A second AI, which didn't write it, checks it against published grammars, dictionaries and church-reading textbooks, following `docs/checking/ai-check.md`, and writes a verdicts file naming the references it opened. Then `node app/scripts/mark-checked.mjs <file> <verdicts.json>`, run from the repository root, marks the items that passed, and nothing else. Each record holds a **fingerprint** of what was checked: an item changed later no longer matches it, and the build fails until the item is checked again.

Many differences between an old word and today's follow a rule: accents, a titlo, a jer that fell silent, ѫ become ꙋ. `node scripts/draft-differences.mjs "LUKE 15" 11 16`, run from `app/`, drafts those of Luke 15:11–16 from the shared notes in `content/differences/common.json`, leaves alone the verses that have differences already, and lists the word pairs that need a writer. Its drafts are checked like any other.

`npm test` runs these checks, those against the data once the data is there. `npm run build` and `npm run standalone` run them before they make any page, and stop if the data is missing or a file fails, so neither the site nor a release is ever built from content that fails them.

**The report and the gate.** Every build prints a report of what the open chapters need and how much of it has passed. The course opens one chapter at a time: `open` in `content/course/outline.json` is the last chapter open to learners, now 22, and it goes up by one once everything in the next chapter has passed. The report has one line for each of lessons, guide notes, exercises, check items, meanings, story sections, today's verses and differences, counting those that are AI-checked, checked, draft or missing, then `Notes checked: <share>%`, the items that have passed out of all that the chapters need. What a chapter needs comes from the data: its readings and its words in the outline and the course's word list, the units of today's words that its new verses bring in; the story's ten sections count too. A unit of today's words with no hand work counts as missing. `node scripts/check-course.mjs --gate`, run from `app/`, fails on any gap in the open chapters, naming each one; `--gate 1-3` gates chapters 1 to 3 only, `--gate 1-23` the open chapters and the next one, once it is being written, and `--gate story` the story alone. The story counts in every gate. The `release` workflow runs the gate before it builds the copies, so a release can't carry an unfinished chapter.

Every lesson, exercise, review card and word note has a **Report a mistake** link, which opens an issue on GitHub.

**The review build.** `PUBLIC_ISKONI_DRAFTS=1 npm run build` builds the site with the drafts showing, for checking them before they are published. `PUBLIC_ISKONI_DRAFTS=1 npm run standalone` does the same for the copy that opens from its folder. The workflows that build the site and the releases don't set it, so drafts never reach them.

## Licenses

Each source keeps its own license, in its own files. No file mixes material under two licenses, and the browser puts them together at run time.

```
data-src/treebank/    CC BY-NC-SA 4.0  our fixes, abbreviation table and shortened spellings for the old texts, Greek aliases, and our hand-made
                                       pairs and grammar for today's words (today/)
data-src/ponomar/     GPL-3.0          our abbreviation table for today's text
data-src/public/      public domain    verse maps, stored translation lines, text facts (CC0)
build/data/treebank/  CC BY-NC-SA 4.0  old texts, grammar, Greek links and meanings, and the grammar carried to today's words
build/data/ponomar/   GPL-3.0          the Elizabeth Bible text, split into words
build/data/public/    public domain    English translations, Greek texts
content/              CC BY-SA 4.0     our lessons, notes, meanings, exercises, grammar wording
app/                  GPL-3.0          the code
app/public/fonts/     SIL OFL 1.1      the typefaces, each with its license text
```

Whatever is derived from the treebanks stays under their license, even where it concerns today's text: the grammar carried to today's words and the list of today's headwords live in `build/data/treebank/` and name today's words by id only, copying none of their text. Nothing derived from the treebanks goes in `build/data/ponomar/`.

Iskoni is published by Varangian Forge. The code is under GPL-3.0 (see [LICENSE](LICENSE)). The treebank's license forbids commercial use, so the app can never be sold.
