# Iskoni

Iskoni is a free web app for learning Old Church Slavonic, the language of the oldest Slavonic manuscripts, by reading them: the Gospels, the Psalms, prayers and sermons. Every word has a note. A traditional course of about 30 chapters leads you in, and a few minutes of review a day keeps what you've learned. Wherever a passage is still read in church, the Church Slavonic Bible of 1751 (the Elizabeth Bible) opens under it, and each difference between the two is explained. It runs entirely in your browser, with no accounts, no server, and no ads or tracking.

The approved design is in [docs/design](docs/design/2026-12-11-iskoni-design.md), and the build plans are in [docs/superpowers/plans](docs/superpowers/plans).

## Where it stands

Iskoni isn't released yet, and it has no public site. Version 1.0 will be the design's Stage 1: a reader for the four Gospels and the Psalter, with grammar and Greek on every word, and the course's first 12 chapters with the story of the language. Every item in them must pass the build's checks and a second AI's check against published sources. Releases start with 1.0.

- `main` has the data pipeline, the reader, the dictionary, search, handouts, offline reading, the daily review and the course pages (plans 1 to 3).
- [`claude/course-content`](https://github.com/cwgilgalad/Iskoni/tree/claude/course-content) has the lessons, exercises and notes of chapters 1 to 12 and the story of the language, as they are written and checked (plan 4).

To look at it before then, download a build from CI, as [The private preview](#the-private-preview) describes.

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
```

The end-to-end tests include accessibility checks (axe, WCAG 2.1 AA, light and dark), marks drawn on their letters in each Slavonic typeface, no requests to anyone else, and reduced motion. `PW_ALL=1 npm run e2e` runs them in Firefox, WebKit and WebKit as an iPhone too, as CI does; install those browsers once with `npx playwright install firefox webkit`.

The fonts in `app/public/fonts` are committed. `npm run fonts` rebuilds them from the files pinned in `app/fonts.json`, subset to the letters the data uses; run it after `npm run data`, and only when a pin or the data's letters change (it downloads the pinned files, so behind a proxy run it with `NODE_USE_ENV_PROXY=1`). The app icons in `app/public/icons` are committed too; `npm run icons` draws them again.

### The private preview

Every CI run builds the site, runs all the checks above in the three engines, and keeps the site as the `iskoni-site` artifact (Actions, the run, Artifacts). It isn't put on the web, though anyone who can see the repository's Actions runs can download it. To look at it, unzip it and serve the folder at the root of a local address, for example:

```sh
npx serve iskoni-site        # or: python3 -m http.server -d iskoni-site 8000
```

The `pages` workflow publishes the site on GitHub Pages. It runs only by hand, once the repository's Pages settings name GitHub Actions as the source.

### The copy that opens from its folder, and releases

The repository holds no built pages: `npm run build` makes them from `app/src`, with the data. `npm run standalone` makes a second copy of the site for people to download: unzip it, open `index.html` (double-click it), and it works with no server, no install and no internet. A browser reading files from disk runs no module scripts, fetches no files and keeps no service worker, so in that copy each page is a file (`read.html`), one classic script (`app.js`) brings each page to life, each data file is read from a script of the same name that hands its bytes, whole, to the page, and there is nothing to download for offline reading. Every CI run builds it, tests it in the three engines with its pages opened as files, and keeps its zip as the `iskoni-standalone` artifact.

To publish a release, open Releases on GitHub, then Draft a new release; choose a new tag such as `v0.1.0`, give it a title and notes, and select Publish release. The `release` workflow then builds the data and the copy from that tag, checks the copy in Chromium, and attaches it to the release as `iskoni-v0.1.0.zip` (it takes about ten minutes; Actions shows its progress). Nothing is built or published until you publish a release.

## The course and your progress

**Where your progress lives.** Your review cards, the chapter steps you've done and your settings are kept in your browser, on your device, and nowhere else. There are no accounts and no server. If the browser can't keep it, as in some private windows, Settings says so, and your progress lasts only while the page is open. A browser can also clear a site's data. On an iPhone, Safari can clear it after about a week without a visit; adding Iskoni to your Home Screen keeps it. The copy that opens from its folder keeps your progress in the browser's local storage, as it keeps your settings.

**Saving it to a file.** In Settings, under "Your progress", **Save my progress to a file** saves everything in one file, such as `iskoni-progress-2026-12-15.json`. **Load progress from a file**, on this device or another, merges that file with what is already there:

- for each card, the more recent review counts;
- a chapter step done in either place counts as done;
- the file's settings are applied.

Once you have 20 cards, the end of a review reminds you to save a file if you haven't saved one for 30 days. It reminds you at most once in 30 days.

**How course content is checked.** The lessons, exercises and checks are ours, in `content/course/` (CC BY-SA 4.0). Each one carries a status:

- `draft`: written, not yet checked. It shows only in the review build, marked "Draft: not checked".
- `ai-checked`: drafted from the scholarly data, then checked by a second AI against published sources. It shows, marked "Not yet checked by a specialist".
- `checked`: checked by a specialist. It is marked with their name and their sources, where the record gives them.

Each course file is checked against its schema and against the data:

- every id it uses is in the data;
- every passage holds the words it marks;
- every form, Greek word or grammar label that an exercise calls right is right in the data, and every one it calls wrong is wrong;
- no item claims more checking than its record shows.

`npm test` runs these checks, those against the data once the data is there. `npm run build` and `npm run standalone` run them before they make any page, and stop if the data is missing or a file fails, so neither the site nor a release is ever built from content that fails them.

Every lesson, exercise, review card and word note has a **Report a mistake** link, which opens an issue on GitHub.

**The review build.** `PUBLIC_ISKONI_DRAFTS=1 npm run build` builds the site with the drafts showing, for checking them before they are published. `PUBLIC_ISKONI_DRAFTS=1 npm run standalone` does the same for the copy that opens from its folder. The workflows that build the site and the releases don't set it, so drafts never reach them.

## Licenses

Each source keeps its own license, in its own files. No file mixes material under two licenses, and the browser puts them together at run time.

```
data-src/treebank/    CC BY-NC-SA 4.0  our fixes, abbreviation table and shortened spellings for the old texts, Greek aliases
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

The code is under GPL-3.0 (see [LICENSE](LICENSE)). The treebank's license forbids commercial use, so the app can never be sold.
