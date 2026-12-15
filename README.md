# Iskoni

Iskoni is a free web app for learning Old Church Slavonic, the language of the oldest Slavonic manuscripts, by reading them: the Gospels, the Psalms, prayers and sermons. Every word has a note. A traditional course of about 30 chapters leads you in, and a few minutes of review a day keeps what you've learned. Wherever a passage is still read in church, today's service-book text opens under it, and each difference between the two is explained. It runs entirely in your browser, with no accounts, no server, and no ads or tracking.

The approved design is in [docs/design](docs/design/2026-12-11-iskoni-design.md), and the build plans are in [docs/superpowers/plans](docs/superpowers/plans).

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
npm run build     # writes the site to dist/ and checks that no code file carries data
npm run e2e       # end-to-end tests against the built site, in Chromium, at desktop and phone width
node scripts/budget.mjs dist   # the first visit under 250 KB and everything offline under 15 MB, compressed
npm run standalone       # writes the copy that opens from its folder, and its zip, to standalone/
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
