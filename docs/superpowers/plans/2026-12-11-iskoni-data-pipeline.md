# Iskoni Data Pipeline Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Python build step that turns the pinned sources into license-separated JSON files for the four Gospels and the Psalter. They hold the old text with grammar and Greek links on every word, today's text split into words, the translations, old-to-new word links with typed differences, a dictionary, search indexes and a build report.

**Architecture:** A Python package in `pipeline/` reads each source with a streaming reader and normalizes spellings into keys. It lines verses up through hand-checked verse maps, and links old and new words within each verse with the same dynamic-programming aligner. It then writes one bundle per chapter or psalm into `build/data/<license>/`, one folder per license, so no file mixes licenses. Inputs we write ourselves (verse maps, abbreviation tables, corrections) live in `data-src/`, split by license the same way. Later plans only read the bundles. The bundles' shapes are fixed by JSON Schemas in `pipeline/schemas/`.

**Tech Stack:** Python 3.12+ (standard library: `xml.etree.ElementTree.iterparse`, `unicodedata`, `hashlib`, `difflib`, `tomllib`, `gzip`), `jsonschema` 4.x, pytest 8.x, ruff, git, GitHub Actions.

**Spec:** `docs/design/2026-12-11-iskoni-design.md`, approved 11 December 2026 and published at https://claude.ai/artifact/Yc77oHvAtXV5jSR1Cvqcfn. This plan implements these sections: "The texts", "Reading spelling", "Today's text, word by word", "Old and new", "Data pipeline", "Content model", "Licenses", the build report under "Quality", and the pipeline tests under "Tests".

**This is Plan 1 of 4 for Stage 1.** Each later plan is written once the one before it is built, against what was actually built.

1. **Data pipeline** (this plan).
2. **Reader app:** the Astro and Preact site, with the reading screen, word notes, the three switches, dictionary pages, search, handouts, offline use and installing, deployed to GitHub Pages. It reads `build/data/` through the schemas, and it renders the plain-English grammar from the grammar codes (spec step 8). Grammar wording happens there, in the browser, because its templates are our CC BY-SA content and the codes are treebank data. Keeping them apart follows the licenses section, and the spec's Tests section lists grammar wording among the Vitest tests.
3. **Course engine and review:** chapters, the exercise engine, FSRS review (ts-fsrs, 90% retention), progress in IndexedDB through Dexie, and export and import.
4. **Stage 1 content:** chapters 1–12, the story-of-the-language chapter, meanings for the course words, word and difference notes for the Stage 1 readings, checked abbreviation expansions for those readings, and the review build. It extends this pipeline's checks to content ("every word in a chapter reading has a note", "every exercise answer exists in the data") and assigns course chapters to dictionary words (spec step 7).

**Not in this plan:** the lectionary table and the church year (Stage 2); Codex Suprasliensis and the other Stage 3 texts; the plain-English grammar wording (Plan 2); content checks (Plan 4).

**Repository.** This session can't sign in to GitHub. So the user creates an empty public repository named `iskoni` under their GitHub account. Until it exists, the work happens in a local repository at `/home/user/iskoni`, which gets pushed once the repository is added to the session.

## Global Constraints

- **Pinned sources.** The spec pins two: syntacticus-treebank-data at commit `525cee4fb40590d7d514376c11acaed1bdd91c15` (26 April 2023), and Ponomar at commit `b1025b31f88cf2f7d660735224d34316bcadbceb`. This plan pins the rest:
  - byztxt/greektext-antoniades `0ed3c1fe2eb5e983a4729e255429a141dabf11ca`: the Patriarchal Text ("Public Domain. Copy freely.").
  - byztxt/byzantine-majority-text `ec71074459e13b7ef9c3831fcc804d5e364f2dfc`: accented RP2005 under CC0, used only to copy accents.
  - biblicalhumanities/Dodson-Greek-Lexicon `74f70358d4acfaf2f980bf2feb58ab7115cbbcbc`: CC0. This settles the spec's "the builder confirms Dodson's license".
  - eBible.org `eng-kjv2006`, `eng-web`, `eng-Brenton`, `eng-lxx2012` and `grcbrent`: public domain, stored in the repo as checksummed subsets.
- **Which treebank files.** "Read the treebank XML, not the Universal Dependencies export." "Skip empty tokens (`empty-token-sort`). Line up verses by these word-level references, never by sentence: a sentence can span verses."
- **Licenses.** "No file mixes material under two licenses, and the browser puts them together at run time." The output folders are:
  - `build/data/treebank/`: CC BY-NC-SA 4.0.
  - `build/data/ponomar/`: GPL-3.0.
  - `build/data/public/`: public domain.
  - `build/data/catalog.json`: references and credits only, CC0.
  - Our own lessons and notes (CC BY-SA 4.0) belong to Plan 4.
- **Carried grammar.** "The grammar carried to today's words is derived from the treebank, so it lives under `data/treebank/` and is keyed by today's word IDs, while the text itself stays in `data/ponomar/`." No form of today's text goes into a `treebank/` file, and no treebank form goes into a `ponomar/` file.
- **Stable IDs.** IDs come from the sources, never from where a word sits in a file:
  - Old word: `"<source id>:<token id>"`, for example `"zogr:3523813"`.
  - Greek word: `"greek-nt:<token id>"`.
  - Today's word: `"BOOK.chapter.verse:position"`, in Ponomar's own numbering, for example `"MATT.6.9:5"` and `"PS.50.0:3"`.
  - Dictionary word: `"L"` plus the first 10 hex digits of the SHA-256 of `"<lemma>|<part of speech>"`, with the lemma exactly as the treebank writes it, homograph marks included (`"миръ#2"`).
- **Verse references.** The format is `"MATT 6.9"`, `"MARK 16.1"`, `"LUKE 18.13"`, `"JOHN 1.1"` and `"PS 50.3"`.
  - The Gospels use the numbering the Elizabeth Bible, KJV, WEB and the Patriarchal Text share. All four have the same 3,779 verses.
  - The Psalter uses the Sinai Psalter's numbering ("mapping every source to the Septuagint numbering the Sinai Psalter uses"). Psalm 1, which it lacks, uses Brenton's.
- **Printed forms are never changed.** Manuscript forms and today's forms are stored byte for byte as the source has them. Only derived fields (reading form, keys) are normalized.
- **Gaps are flagged, never filled.** "Matthew 1:1–3:10 has no old text in the data", and "Psalm 1 is missing from the Sinai Psalter".
- **Budgets.** "A Gospel chapter under 150 KB", meaning all of one chapter's bundles together, gzip-compressed. "Everything offline under about 15 MB", gzip-compressed.
- **Accuracy.** "A polished app that teaches errors" is a failure. Anything derived by rule or by a guess carries a status, so that Plans 2 and 4 can keep drafts out of the public app.
- **Python and dependencies.** Python 3.12 or later. The only run-time dependency is `jsonschema`. Only `fetch` and `refresh-ebible` use the network.
- **Commits.** Each commit message ends with the attribution lines this session supplies.

## Review Focus

1. **Verses that don't line up one to one.** Ponomar numbers Psalm 50's title as verse 0 and has no verse 2. LXX2012 folds psalm titles into verse 1. Codex Marianus numbers John 1:49–51 as 1.50–1.52. The Sinai Psalter numbers its headings 0. A reader expects each verse's text under the right number, with no word shown twice or dropped. Tests are in Task 9: `test_every_source_verse_in_exactly_one_group`, plus the Psalm 50, Psalm 11 and John 1 map tests.
2. **Passages with no old text:** Matthew 1:1–3:10 and Psalm 1. A reader expects today's text and the translation, with a gap flag, not an empty page or a crash. Test: Task 12, `test_gap_chapters_have_todays_text_and_gap_flags`.
3. **Abbreviated words with no known expansion.** A reader expects the word shown as printed, still findable by its letters, and listed in the build report. Test: Task 7, `test_unexpanded_abbreviation_kept_and_flagged`.
4. **The same word with marks in a different order or normalization**: NFC or NFD, psili before or after the accent. Search and alignment must treat both as equal, while the printed form stays byte for byte. Tests: Task 3, `test_mark_order_does_not_change_keys`, and Task 5, `test_printed_form_kept_byte_for_byte`.
5. **Stray characters in sources**:
   - a byte-order mark inside a reference (`"﻿17.1"` in the Sinai Psalter);
   - a verse number in the middle of a line (the Patriarchal Text's John 4:2);
   - the abbreviated reading marker `**(Заⷱ҇ 2)**`;
   - bracketed letters (`[и҆]`).

   A reader expects every verse present once, with clean text. Tests: Task 1, `test_bom_in_citation_part`; Task 6, `test_inline_verse_marker_splits_verse`; Task 5, `test_abbreviated_zachalo_marker` and `test_bracketed_letters_stay_in_word`.

---

## File structure

```
iskoni/                                   repository root; code under GPL-3.0
  LICENSE  README.md  .gitignore  sources.toml
  .github/workflows/data.yml
  docs/design/…                           the approved design and its built page
  docs/superpowers/plans/…                this plan and the later ones
  data-src/                               inputs we write, split by license like the output
    treebank/LICENSE.txt                  CC BY-NC-SA 4.0, with the treebank citations
    treebank/abbreviations.tsv            manuscript abbreviations → written-out forms
    treebank/corrections.json             fixes to treebank data, each with a note
    ponomar/LICENSE.txt                   GPL-3.0 notice and Ponomar credit
    ponomar/abbreviations.tsv             today's abbreviations → written-out forms
    public/README.md                      public domain and CC0 statement
    public/texts.toml                     text facts the XML lacks (date, script, role)
    public/ebible/<id>.vpl.txt            stored Gospel and Psalm lines (public domain)
    public/maps/gospels/<source>.json     verse maps, references only
    public/maps/psalter/<source>.json
  pipeline/
    pyproject.toml
    schemas/*.schema.json                 bundle shapes, also read by Plan 2
    src/iskoni_data/
      cli.py  build.py  refs.py  sources.py
      text/fold.py  text/abbrev.py  text/reading.py
      readers/treebank.py  readers/elis.py  readers/public.py
      greek_accents.py
      align/dp.py  align/versemap.py  align/words.py  align/differences.py
      lexicon.py  bundles.py  search.py  validate.py  report.py
    tests/
      conftest.py  vectors/fold.json  fixtures/…  test_*.py
  build/                                  (ignored) output: data/, reports/
```

---

### Task 1: Repository, package skeleton and references

**Files:**
- Create: `/home/user/iskoni/` (new git repository), `LICENSE`, `README.md`, `.gitignore`
- Create: `docs/design/2026-12-11-iskoni-design.md` and `docs/design/site/` (copies of `/home/user/ocs-app/docs/2026-12-11-iskoni-design.md` and `/home/user/ocs-app/docs/site/`), and `docs/superpowers/plans/2026-12-11-iskoni-data-pipeline.md` (this plan)
- Create: `pipeline/pyproject.toml`, `pipeline/src/iskoni_data/__init__.py`, `pipeline/src/iskoni_data/cli.py`, `pipeline/src/iskoni_data/refs.py`
- Create: `pipeline/tests/conftest.py`, `pipeline/tests/test_refs.py`, `.github/workflows/data.yml`

**Interfaces:**
- Produces, in `refs.py`:
  - `BOOKS: dict[str, str] = {"MATT": "Mt", "MARK": "Mk", "LUKE": "Lk", "JOHN": "Jn", "PS": "Psalm"}`, mapping each book code to its Ponomar file stem.
  - `@dataclass(frozen=True, order=True) class Ref: book: str; chapter: int; verse: int`, with `Ref.parse(s: str) -> Ref`, `__str__` giving `"MATT 6.9"`, and a property `chapter_key -> str` giving `"MATT 6"`.
  - `treebank_ref(citation_part: str, source_id: str) -> Ref | None`
  - `todays_word_id(book: str, chapter: int, verse: int, position: int) -> str`
  - `lxx_to_hebrew(psalm: int) -> str | None`
- Produces, in `cli.py`: `main(argv: list[str] | None = None) -> int`, an argparse program with subcommands that later tasks add.
- Produces, in `conftest.py`: a session-scoped fixture `repo_root -> Path`.

- [ ] **Step 1: Create the repository and copy the docs**

```bash
mkdir -p /home/user/iskoni && cd /home/user/iskoni && git init -b main
mkdir -p docs/design docs/superpowers/plans
cp /home/user/ocs-app/docs/2026-12-11-iskoni-design.md docs/design/
cp -r /home/user/ocs-app/docs/site docs/design/site
cp /home/user/ocs-app/docs/superpowers/plans/2026-12-11-iskoni-data-pipeline.md docs/superpowers/plans/
curl -sSfo LICENSE https://www.gnu.org/licenses/gpl-3.0.txt
```

- `.gitignore` lists `build/`, `.cache/`, `.venv/`, `__pycache__/`, `*.egg-info/`, `.pytest_cache/` and `.ruff_cache/`.
- `README.md` has three parts:
  - one paragraph on what Iskoni is, from the spec's "In short";
  - how to run the pipeline: `python3 -m venv .venv && .venv/bin/pip install -e "pipeline[dev]"`, then `.venv/bin/iskoni-data fetch`, then `.venv/bin/iskoni-data build`;
  - the license tree from the spec's "Licenses" section, with `data-src/` added.

- [ ] **Step 2: Write `pipeline/pyproject.toml`**

| Setting | Value |
|---|---|
| Project name | `iskoni-data` |
| `requires-python` | `">=3.12"` |
| Dependencies | `["jsonschema>=4.21"]` |
| Optional `dev` | `["pytest>=8", "ruff>=0.6"]` |
| Script | `iskoni-data = "iskoni_data.cli:main"` |
| Layout | setuptools, `src/` layout, package data `schemas/*.json` |
| pytest | `testpaths = ["tests"]`, `markers = ["sources: needs the pinned sources (run iskoni-data fetch)"]` |
| ruff | `line-length = 100` |

Then: `python3 -m venv .venv && .venv/bin/pip install -e "pipeline[dev]"`.

- [ ] **Step 3: Write the failing tests**

```python
# pipeline/tests/test_refs.py
import pytest
from iskoni_data.refs import Ref, lxx_to_hebrew, todays_word_id, treebank_ref

def test_ref_round_trip():
    assert str(Ref.parse("MATT 6.9")) == "MATT 6.9"
    assert Ref.parse("PS 50.3") == Ref("PS", 50, 3)
    assert Ref.parse("PS 50.3").chapter_key == "PS 50"
    assert min(Ref.parse("MATT 6.10"), Ref.parse("MATT 6.9")) == Ref("MATT", 6, 9)

def test_treebank_ref():
    assert treebank_ref("MATT 5.24", "marianus") == Ref("MATT", 5, 24)
    assert treebank_ref("50.0", "psal-sin") == Ref("PS", 50, 0)
    assert treebank_ref("", "zogr") is None
    assert treebank_ref("MATT 5", "zogr") is None

def test_bom_in_citation_part():
    assert treebank_ref("﻿17.1", "psal-sin") == Ref("PS", 17, 1)

def test_todays_word_id():
    assert todays_word_id("MATT", 6, 9, 5) == "MATT.6.9:5"
    assert todays_word_id("PS", 50, 0, 3) == "PS.50.0:3"

@pytest.mark.parametrize("lxx,heb", [
    (1, "1"), (8, "8"), (9, "9–10"), (10, "11"), (50, "51"), (112, "113"), (113, "114–115"),
    (114, "116"), (115, "116"), (116, "117"), (145, "146"), (146, "147"), (147, "147"),
    (148, "148"), (150, "150"), (151, None)])
def test_lxx_to_hebrew(lxx, heb):
    assert lxx_to_hebrew(lxx) == heb
```

- [ ] **Step 4: Run them and see them fail**

Run: `.venv/bin/pytest pipeline/tests/test_refs.py -v`
Expected: FAIL, with `ModuleNotFoundError: No module named 'iskoni_data.refs'`.

- [ ] **Step 5: Implement `refs.py`**

- `treebank_ref` first removes U+FEFF and surrounding spaces. Gospel references match `^(MATT|MARK|LUKE|JOHN) (\d+)\.(\d+)$`. For source `"psal-sin"` only, `^(\d+)\.(\d+)$` gives book `"PS"`. Anything else returns `None`.
- `lxx_to_hebrew` follows this table, using an en dash (U+2013):

| Greek and Slavonic numbering | Hebrew and English numbering |
|---|---|
| 1–8 | the same |
| 9 | "9–10" |
| 10–112 | n + 1 |
| 113 | "114–115" |
| 114 and 115 | "116" |
| 116–145 | n + 1 |
| 146 and 147 | "147" |
| 148–150 | the same |
| 151 | `None` |

Also write `cli.py` with `main()` and an empty subparser set, and `conftest.py` with `repo_root = Path(__file__).resolve().parents[2]`.

- [ ] **Step 6: Add the CI workflow**

`.github/workflows/data.yml` has one job, `unit`, which runs on every push and pull request:
- runner `ubuntu-latest`;
- `actions/checkout@v4`;
- `actions/setup-python@v5` with Python `3.12`;
- `pip install -e "pipeline[dev]"`;
- `ruff check pipeline`;
- `pytest pipeline -m "not sources"`.

- [ ] **Step 7: Run the tests and see them pass**

Run: `.venv/bin/pytest pipeline/tests/test_refs.py -v && .venv/bin/ruff check pipeline`
Expected: 20 passed, and no lint findings.

- [ ] **Step 8: Commit**

```bash
git add -A && git commit -m "chore: repository, pipeline package and verse references"
```

If the GitHub repository `iskoni` exists by now, add it to the session, set it as `origin`, and run `git push -u origin main`.

---

### Task 2: Pinned sources and fetching

**Files:**
- Create: `sources.toml`, `pipeline/src/iskoni_data/sources.py`, `pipeline/tests/test_sources.py`
- Create: `data-src/treebank/LICENSE.txt`, `data-src/ponomar/LICENSE.txt`, `data-src/public/README.md`, and `data-src/public/ebible/*.vpl.txt` (generated in Step 6)
- Modify: `pipeline/src/iskoni_data/cli.py` (add `fetch` and `refresh-ebible`), `pipeline/tests/conftest.py` (add `pinned`)

**Interfaces:**
- Produces:
  - `@dataclass(frozen=True) class GitSource: name: str; url: str; commit: str; license: str; paths: list[str]`
  - `@dataclass(frozen=True) class EbibleSource: name: str; id: str; url: str; file: str; sha256: str`
  - `class SourceMismatch(Exception)`
  - `load_pins(path: Path) -> tuple[dict[str, GitSource], dict[str, EbibleSource]]`
  - `source_root(src: GitSource, cache: Path) -> Path`, which returns `cache / f"{src.name}@{src.commit[:12]}"`
  - `fetch_git(src: GitSource, cache: Path) -> Path`
  - `verify_ebible(src: EbibleSource, repo: Path) -> None`
  - `refresh_ebible(src: EbibleSource, repo: Path, download: Callable[[str], bytes] = http_get) -> str`, which returns the new SHA-256
- Produces, in `conftest.py`: a session-scoped fixture `pinned -> Callable[[str], Path]` (session scope, because Task 12's and Task 13's build fixtures use it). It returns `source_root(...)` for a source named in `sources.toml`, under the cache `.cache/sources`. It skips the test with "run `iskoni-data fetch` first" when the `.complete` marker is missing.
- Produces, on the CLI: `iskoni-data fetch [--cache .cache/sources]` and `iskoni-data refresh-ebible (--all | NAME…)`.

- [ ] **Step 1: Write `sources.toml`**

```toml
[git.treebank]
url = "https://github.com/syntacticus/syntacticus-treebank-data.git"
commit = "525cee4fb40590d7d514376c11acaed1bdd91c15"
license = "CC BY-NC-SA 4.0"
paths = ["proiel/marianus.xml", "proiel/greek-nt.xml", "torot/zogr.xml", "torot/psal-sin.xml",
         "proiel/README.md", "torot/README.md"]

[git.ponomar]
url = "https://github.com/typiconman/ponomar.git"
commit = "b1025b31f88cf2f7d660735224d34316bcadbceb"
license = "GPL-3.0"
paths = ["Ponomar/languages/cu/bible/elis"]

[git.antoniades]
url = "https://github.com/byztxt/greektext-antoniades.git"
commit = "0ed3c1fe2eb5e983a4729e255429a141dabf11ca"
license = "Public domain"
paths = ["textonly/unicode/MT.txt", "textonly/unicode/MR.txt", "textonly/unicode/LU.txt",
         "textonly/unicode/JOH.txt", "README.md"]

[git.rp2005]
url = "https://github.com/byztxt/byzantine-majority-text.git"
commit = "ec71074459e13b7ef9c3831fcc804d5e364f2dfc"
license = "CC0 1.0"
paths = ["editions/rp2005/csv/accented/no-variants/MAT.csv",
         "editions/rp2005/csv/accented/no-variants/MAR.csv",
         "editions/rp2005/csv/accented/no-variants/LUK.csv",
         "editions/rp2005/csv/accented/no-variants/JOH.csv", "LICENSE"]

[git.dodson]
url = "https://github.com/biblicalhumanities/Dodson-Greek-Lexicon.git"
commit = "74f70358d4acfaf2f980bf2feb58ab7115cbbcbc"
license = "CC0 1.0"
paths = ["dodson.xml", "LICENSE"]

[ebible.kjv]
id = "eng-kjv2006"
url = "https://ebible.org/Scriptures/eng-kjv2006_vpl.zip"
file = "data-src/public/ebible/eng-kjv2006.vpl.txt"
sha256 = ""
# Repeat the same four keys for: web = "eng-web", brenton = "eng-Brenton",
# lxx2012 = "eng-lxx2012", grcbrent = "grcbrent".
```

The Ponomar path is the whole `elis` folder, because the abbreviation table in Task 7 counts full spellings across the whole Elizabeth Bible.

- [ ] **Step 2: Write the failing tests**

```python
# pipeline/tests/test_sources.py
import hashlib, io, subprocess, zipfile
import pytest
from iskoni_data.sources import (EbibleSource, GitSource, SourceMismatch, fetch_git, load_pins,
                                 refresh_ebible, verify_ebible)

def make_repo(tmp_path):
    src = tmp_path / "src"; src.mkdir()
    def git(*a): return subprocess.run(["git", "-C", str(src), *a], check=True,
                                        capture_output=True, text=True).stdout.strip()
    git("init", "-q"); (src / "a.txt").write_text("A"); (src / "b.txt").write_text("B")
    git("add", "."); git("-c", "user.name=t", "-c", "user.email=t@example.org", "commit", "-qm", "x")
    for key in ("uploadpack.allowFilter", "uploadpack.allowAnySHA1InWant"):
        git("config", key, "true")
    return src, git("rev-parse", "HEAD")

def test_load_pins_reads_the_real_file(repo_root):
    git, ebible = load_pins(repo_root / "sources.toml")
    assert git["treebank"].commit == "525cee4fb40590d7d514376c11acaed1bdd91c15"
    assert git["ponomar"].commit == "b1025b31f88cf2f7d660735224d34316bcadbceb"
    assert ebible["brenton"].id == "eng-Brenton"
    assert set(ebible) == {"kjv", "web", "brenton", "lxx2012", "grcbrent"}

def test_fetch_git_checks_out_only_listed_paths(tmp_path):
    src, sha = make_repo(tmp_path)
    s = GitSource("t", src.as_uri(), sha, "x", ["a.txt"])
    out = fetch_git(s, tmp_path / "cache")
    assert (out / "a.txt").read_text() == "A" and not (out / "b.txt").exists()
    assert fetch_git(s, tmp_path / "cache") == out          # reused, not fetched again

def test_fetch_git_unknown_commit_raises(tmp_path):
    src, _ = make_repo(tmp_path)
    with pytest.raises(SourceMismatch):
        fetch_git(GitSource("t", src.as_uri(), "0" * 40, "x", ["a.txt"]), tmp_path / "cache")

def test_verify_ebible_mismatch_names_the_fix(tmp_path):
    (tmp_path / "f.txt").write_text("x")
    s = EbibleSource("kjv", "eng-kjv2006", "u", "f.txt", hashlib.sha256(b"y").hexdigest())
    with pytest.raises(SourceMismatch, match="refresh-ebible kjv"):
        verify_ebible(s, tmp_path)

def test_refresh_keeps_only_gospel_and_psalm_lines(tmp_path):
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr("eng-kjv2006_vpl.txt", "GEN 1:1 In the beginning\nMAT 1:1 The book\n"
                                          "PSA 50:3 Have mercy\nACT 1:1 The former\n")
    s = EbibleSource("kjv", "eng-kjv2006", "u", "f.txt", "")
    digest = refresh_ebible(s, tmp_path, download=lambda url: buf.getvalue())
    assert (tmp_path / "f.txt").read_text() == "MAT 1:1 The book\nPSA 50:3 Have mercy\n"
    assert digest == hashlib.sha256((tmp_path / "f.txt").read_bytes()).hexdigest()
```

- [ ] **Step 3: Run them and see them fail**

Run: `.venv/bin/pytest pipeline/tests/test_sources.py -v`
Expected: FAIL, with `ModuleNotFoundError: No module named 'iskoni_data.sources'`.

- [ ] **Step 4: Implement `sources.py` and the two commands**

- **`fetch_git`.** If `source_root(...)/.complete` holds the commit, return at once. Otherwise:
  ```
  git init
  git remote add origin <url>
  git fetch --depth 1 --filter=blob:none origin <commit>
  ```
  Check that `git rev-parse FETCH_HEAD` equals the pin, then run `git checkout FETCH_HEAD -- <paths>` and write `.complete`. If any step fails, delete the partial folder and raise `SourceMismatch` with the source name and commit.
- **`verify_ebible`.** Compare the SHA-256 of the file. The error message is: `"<file>: expected <pin>, found <actual>. Run `iskoni-data refresh-ebible <name>` and review the diff."`
- **`refresh_ebible`.** Download the zip and read `<id>_vpl.txt`. Keep the lines whose first field is `MAT`, `MAR`, `LUK`, `JOH` or `PSA`, in file order. Write them as UTF-8 with LF line endings, and return the SHA-256.
- **`fetch`.** Fetch every git source and verify every eBible file.
- **`refresh-ebible`.** Print `name sha256` lines to paste into `sources.toml`.

- [ ] **Step 5: Run the tests and see them pass**

Run: `.venv/bin/pytest pipeline/tests/test_sources.py -v`
Expected: 5 passed.

- [ ] **Step 6: Store the eBible subsets and fill in their pins**

Run: `.venv/bin/iskoni-data refresh-ebible --all`, paste the five hashes into `sources.toml`, then run `.venv/bin/iskoni-data fetch`.
Expected: five files in `data-src/public/ebible/`, each about 0.3–0.8 MB, and every source fetched into `.cache/sources/`.

- [ ] **Step 7: Write the license files**

- **`data-src/treebank/LICENSE.txt`** states that this folder and `build/data/treebank/` are under CC BY-NC-SA 4.0 (https://creativecommons.org/licenses/by-nc-sa/4.0/), derived from the PROIEL and TOROT treebanks. It quotes both required citations verbatim:
  - "Dag T. T. Haug and Marius L. Jøhndal. 2008. 'Creating a Parallel Treebank of the Old Indo-European Bible Translations'. In Caroline Sporleder and Kiril Ribarov (eds.). Proceedings of the Second Workshop on Language Technology for Cultural Heritage Data (LaTeCH 2008) (2008), pp. 27-34."
  - "Hanne Martine Eckhoff and Aleksandrs Berdicevskis. 2015. 'Linguistics vs. digital editions: The Tromsø Old Russian and OCS Treebank'. Scripta & e-Scripta 2015 14–15, pp. 9-25."
- **`data-src/ponomar/LICENSE.txt`** states GPL-3.0 and credits the Ponomar project (https://github.com/typiconman/ponomar).
- **`data-src/public/README.md`** states that the folder is public domain and dedicates our maps and tables in it under CC0 1.0. It lists the five eBible texts, the Patriarchal Text, RP2005 and Dodson, each with its license line as quoted under Global Constraints.

- [ ] **Step 8: Commit**

```bash
git add -A && git commit -m "feat(data): pinned sources, fetch and stored eBible subsets"
```

---

### Task 3: Folding: mark keys and search keys

**Files:**
- Create: `pipeline/src/iskoni_data/text/__init__.py`, `pipeline/src/iskoni_data/text/fold.py`
- Create: `pipeline/tests/vectors/fold.json`, `pipeline/tests/test_fold.py`

**Interfaces:**
- Produces:
  - `mark_key(form: str) -> str`: the letters as written, without marks, case or graphic variants. It drives the "Marks" difference type.
  - `fold(form: str) -> str`: the search and alignment key.
  - Tables `SUPERSCRIPTS`, `VARIANTS` and `SOUNDS` (dicts).
- `pipeline/tests/vectors/fold.json` is a contract: Plan 2's TypeScript `fold` must pass the same file.

- [ ] **Step 1: Write the vectors and the failing tests**

`fold.json` is a list of `[input, fold, mark_key]`:

```json
[["Отьче", "отче", "отьче"], ["ѻ҆́тче", "отче", "отче"], ["бѫдетъ", "будет", "бѫдетъ"],
 ["бꙋ́детъ", "будет", "будетъ"], ["нашь", "наш", "нашь"], ["на́шъ", "наш", "нашъ"],
 ["ꙇже", "иже", "иже"], ["и҆́же", "иже", "иже"], ["ꙇмѧ", "имя", "имѧ"], ["и҆́мѧ", "имя", "имѧ"],
 ["ѿ", "от", "от"], ["ᲂу҆̀бо", "убо", "убо"], ["Помилоуі", "помилуи", "помилуи"],
 ["Поми́лꙋй", "помилуи", "помилуи"], ["низъходѧштѧ", "низходящя", "низъходѧштѧ"],
 ["є҆ѵа́нгелїе", "евангелие", "еѵангелие"], ["гдⷭ҇и", "гдси", "гдси"], ["[и҆]", "и", "и"],
 ["вꙑ", "вы", "вы"], ["Ѣко", "еко", "ѣко"], ["моѩ", "моя", "моѩ"]]
```

```python
# pipeline/tests/test_fold.py
import json, unicodedata
from pathlib import Path
import pytest
from iskoni_data.text.fold import fold, mark_key

VECTORS = json.loads((Path(__file__).parent / "vectors" / "fold.json").read_text("utf-8"))

@pytest.mark.parametrize("form,folded,marked", VECTORS)
def test_vectors(form, folded, marked):
    assert fold(form) == folded and mark_key(form) == marked

def test_mark_order_does_not_change_keys():
    a = "и҆́же"       # psili, then acute
    b = "и́҆же"       # acute, then psili
    assert fold(a) == fold(b) == fold(unicodedata.normalize("NFC", a)) == "иже"
    assert mark_key("й") == mark_key("й") == "и"
```

- [ ] **Step 2: Run them and see them fail**

Run: `.venv/bin/pytest pipeline/tests/test_fold.py -v`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `fold.py`**

These tables and this order are the contract:

| Table | Mapping |
|---|---|
| `SUPERSCRIPTS` | U+2DE0–U+2DF4 → б в г д ж з к л м н о п р с т х ц ч ш щ ѳ; U+2DF5 → ст; U+2DF6 → а; U+2DF7 → е; U+2DF8 → ꙉ; U+2DF9 → у; U+2DFA → ѣ; U+2DFB → ю; U+2DFC → ꙗ; U+2DFD → ѧ; U+2DFE → ѫ; U+2DFF → ѭ; U+A674 → є; U+A675 → і; U+A676 → ї; U+A677 → у; U+A678 → ъ; U+A679 → ы; U+A67A → ь; U+A67B → ѡ; U+A69E → ф; U+A69F → є |
| `VARIANTS` | ѡ ѻ ꙍ ᲂ → о; ꙋ ѹ ᲈ → у; є → е; і ї ꙇ → и; ꙑ → ы; ꙁ → з; ꙃ → ѕ; ᲀ → в; ᲁ → д; ᲃ → с; ᲄ ᲅ → т; ᲆ → ъ; ᲇ → ѣ; then ѿ → от and the pair оу → у |
| `SOUNDS` | ѫ → у; ѭ → ю; ѧ ѩ ꙗ → я; ѥ → е; ѣ → е; ѳ → ф; ѯ → кс; ѱ → пс; ѕ → з; ꙉ → г; ѵ → в right after а or е, otherwise и |

`mark_key` runs these steps in order:
1. Convert to NFD.
2. Replace superscript letters by `SUPERSCRIPTS`.
3. Drop every remaining character of category Mn or Me.
4. Lowercase.
5. Apply `VARIANTS`.
6. Drop every character that isn't a letter (category L*).
7. Convert to NFC.

`fold` starts from `mark_key`, then:
1. Applies `SOUNDS`.
2. Replaces the pair шт with щ.
3. Drops ъ and ь.

`fold` never guesses what a letter stood for: the old word Ѣко folds to "еко". Its reading form Ꙗко folds to "яко", and Task 12 indexes both, so a search for "яко" still finds it.

- [ ] **Step 4: Run the tests and see them pass**

Run: `.venv/bin/pytest pipeline/tests/test_fold.py -v`
Expected: 22 passed.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat(data): mark keys and search keys with shared test vectors"
```

---

### Task 4: Treebank reader

**Files:**
- Create: `pipeline/src/iskoni_data/readers/__init__.py`, `pipeline/src/iskoni_data/readers/treebank.py`
- Create: `pipeline/tests/fixtures/treebank-mini.xml`, `pipeline/tests/test_treebank.py`, and `data-src/treebank/corrections.json` (initially `[]`)

**Interfaces:**
- Consumes: `Ref` and `treebank_ref` (Task 1), the `pinned` fixture (Task 2).
- Produces:

```python
@dataclass(frozen=True)
class OldToken:
    id: str              # "zogr:3523813"
    source: str          # "zogr"
    form: str            # manuscript form, byte for byte
    lemma: str           # "отьць"; homograph marks kept: "миръ#2"
    pos: str             # "Nb"
    morph: str           # 10 characters: "-s---mv--i"
    ref: Ref             # from citation-part, in the source's own numbering
    citation: str        # citation-part with U+FEFF removed
    before: str          # presentation-before, or ""
    after: str           # presentation-after, or ""
    greek_id: str | None # "greek-nt:269717"

@dataclass(frozen=True)
class GreekToken: id: str; form: str; lemma: str; pos: str; morph: str

@dataclass(frozen=True)
class TextInfo: id: str; title: str; fields: dict[str, str]   # <source> header fields, e.g. printed-text-editor

def read_treebank(path: Path, corrections: "Corrections | None" = None) -> Iterator[OldToken]
def read_source_info(path: Path) -> TextInfo
def read_greek(path: Path, wanted: set[str]) -> dict[str, GreekToken]   # keys like "greek-nt:269717"
def load_corrections(path: Path) -> "Corrections"
```

- `corrections.json` is a list of `{"token": "zogr:…", "field": "form|lemma|pos|morph|citation", "from": "…", "to": "…", "note": "…", "reported": "YYYY-MM-DD or empty"}`.
- A correction whose `from` doesn't match the current value raises `ValueError("stale correction …")`.

- [ ] **Step 1: Write the fixture and the failing tests**

The fixture is a `<proiel>` file with two sources:
- `<source id="zogr" language="chu" alignment-id="greek-nt">`, with `<title>Codex Zographensis</title>`, one `<div>`, one `<sentence>`, and these tokens:
  - `id="3523813"`, form `Ѡ҃че`, citation `MATT 6.9`, lemma `отьць`, pos `Nb`, morph `-s---mv--i`, `presentation-after=" "`, `alignment-id="269717"`;
  - `id="3523814"`, form `нашь`, lemma `нашь`, pos `Ps`, morph `1s---mv--i`, `presentation-after=". "`, `alignment-id="269718"`, with a child `<slash target-id="3523813" relation="atr"/>`;
  - an empty token, `id="3523899"`, with `empty-token-sort="V"` and no form.
- `<source id="psal-sin" language="chu">`, with one token: `id="9"`, form `Азъ`, citation `﻿17.1` (written as the BOM character itself), lemma `азъ`, pos `Pp`, morph `1s---mn--i`.

```python
# pipeline/tests/test_treebank.py
from pathlib import Path
import pytest
from iskoni_data.readers.treebank import load_corrections, read_greek, read_treebank
from iskoni_data.refs import Ref

FIX = Path(__file__).parent / "fixtures" / "treebank-mini.xml"

def test_reads_tokens_and_skips_empty():
    toks = list(read_treebank(FIX))
    assert [t.id for t in toks] == ["zogr:3523813", "zogr:3523814", "psal-sin:9"]
    t = toks[0]
    assert (t.form, t.lemma, t.pos, t.morph) == ("Ѡ҃че", "отьць", "Nb", "-s---mv--i")
    assert (t.ref, t.after, t.greek_id) == (Ref("MATT", 6, 9), " ", "greek-nt:269717")
    assert toks[2].ref == Ref("PS", 17, 1) and toks[2].citation == "17.1"

def test_correction_applied_and_stale_correction_raises(tmp_path):
    good = tmp_path / "c.json"
    good.write_text('[{"token": "zogr:3523814", "field": "lemma", "from": "нашь", "to": "нашь#1",'
                    ' "note": "test", "reported": ""}]', "utf-8")
    toks = list(read_treebank(FIX, load_corrections(good)))
    assert toks[1].lemma == "нашь#1"
    good.write_text(good.read_text("utf-8").replace('"from": "нашь"', '"from": "x"'), "utf-8")
    with pytest.raises(ValueError, match="stale correction"):
        list(read_treebank(FIX, load_corrections(good)))

@pytest.mark.sources
def test_real_counts(pinned):
    root = pinned("treebank")
    for name, words, linked in [("proiel/marianus.xml", 57556, 52154),
                                ("torot/zogr.xml", 11704, 10454), ("torot/psal-sin.xml", 30488, 0)]:
        toks = list(read_treebank(root / name))
        assert len(toks) == words and sum(t.greek_id is not None for t in toks) == linked

@pytest.mark.sources
def test_zographensis_lords_prayer(pinned):
    root = pinned("treebank")
    toks = [t for t in read_treebank(root / "torot/zogr.xml") if str(t.ref) == "MATT 6.9"]
    forms = [t.form for t in toks]
    i = forms.index("Ѡ҃че")
    assert forms[i:i + 7] == ["Ѡ҃че", "нашь", "ꙇже", "еси", "на", "небесехъ", "да"]
    assert toks[i + 2].greek_id is None                      # ꙇже has no Greek link
    g = read_greek(root / "proiel/greek-nt.xml", {toks[i].greek_id})[toks[i].greek_id]
    assert (g.form, g.lemma) == ("πάτερ", "πατήρ")
```

- [ ] **Step 2: Run them and see them fail**

Run: `.venv/bin/pytest pipeline/tests/test_treebank.py -v`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `treebank.py`**

- Use `ET.iterparse(path, events=("start", "end"))`. Track the current `<source id>` from `start` events, read tokens on `end` events, and call `el.clear()` after each token so memory stays flat on the 29 MB Greek file.
- Skip tokens that have `empty-token-sort` or no `form`. Ignore child elements such as `<slash>`.
- A token whose citation doesn't parse raises `ValueError` naming the token. Nothing is dropped silently.
- `read_source_info` collects the `<source>` element's direct text children (`title`, `license`, `printed-text-editor`, `printed-text-title`, `printed-text-date`, `editor`, `annotator`, `reviewer` and so on) into `fields`.

- [ ] **Step 4: Run the tests and see them pass**

Run: `.venv/bin/pytest pipeline/tests/test_treebank.py -v`
Expected: 4 passed (2 of them need the fetched sources).

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat(data): streaming treebank reader with corrections"
```

---

### Task 5: Elizabeth Bible reader

**Files:**
- Create: `pipeline/src/iskoni_data/readers/elis.py`, `pipeline/tests/test_elis.py`

**Interfaces:**
- Consumes: `todays_word_id` (Task 1).
- Produces:

```python
@dataclass(frozen=True)
class ElisWord: id: str; form: str; before: str; after: str        # form byte for byte

@dataclass(frozen=True)
class ElisMarker: kind: str; n: int | None; text: str; at: int      # kind "zachalo" | "other"; at = index of the next word

@dataclass(frozen=True)
class ElisVariant: text: str; at: int                               # contents of {…}; at = words before it

@dataclass(frozen=True)
class ElisVerse:
    book: str; chapter: int; verse: int
    label: str                                                      # "6.9", "50.0"
    words: tuple[ElisWord, ...]; markers: tuple[ElisMarker, ...]; variants: tuple[ElisVariant, ...]

def read_elis(text: str, book: str) -> list[ElisVerse]
```

- [ ] **Step 1: Write the failing tests**

```python
# pipeline/tests/test_elis.py
import pytest
from iskoni_data.readers.elis import ElisMarker, ElisVariant, read_elis

LINE_6_9 = ("9| Си́це ᲂу҆̀бо моли́тесѧ вы̀: ѻ҆́ч҃е на́шъ, и҆́же є҆сѝ на нб҃сѣ́хъ, "
            "да ст҃и́тсѧ и҆́мѧ твоѐ: ")

def test_matthew_6_9_words():
    v = read_elis("#6\n" + LINE_6_9 + "\n", "MATT")[0]
    assert [w.form for w in v.words] == ["Си́це", "ᲂу҆̀бо", "моли́тесѧ", "вы̀", "ѻ҆́ч҃е", "на́шъ",
        "и҆́же", "є҆сѝ", "на", "нб҃сѣ́хъ", "да", "ст҃и́тсѧ", "и҆́мѧ", "твоѐ"]
    assert v.label == "6.9" and v.words[4].id == "MATT.6.9:5" and v.words[3].after == ": "

def test_printed_form_kept_byte_for_byte():
    v = read_elis("#6\n" + LINE_6_9, "MATT")[0]
    assert "".join(w.before + w.form + w.after for w in v.words) == LINE_6_9[3:]

def test_zachalo_marker():
    v = read_elis("#1\n1| **(Зача́ло 1)** Зача́ло є҆ѵⷢ҇лїа\n", "MARK")[0]
    assert v.markers == (ElisMarker("zachalo", 1, "Зача́ло 1", 0),)
    assert [w.form for w in v.words] == ["Зача́ло", "є҆ѵⷢ҇лїа"]

def test_abbreviated_zachalo_marker():
    v = read_elis("#1\n5| **(Заⷱ҇ 2)** Бы́сть\n", "MARK")[0]
    assert (v.markers[0].kind, v.markers[0].n) == ("zachalo", 2)

def test_variant_braces():
    v = read_elis("#6\n34| не пецы́тесѧ ᲂу҆̀бо {попече́нїе} на ᲂу҆́трѣ:\n", "MATT")[0]
    assert v.variants == (ElisVariant("попече́нїе", 2),)
    assert [w.form for w in v.words] == ["не", "пецы́тесѧ", "ᲂу҆̀бо", "на", "ᲂу҆́трѣ"]

def test_bracketed_letters_stay_in_word():
    v = read_elis("#1\n1| сло́во [и҆] бг҃ъ\n", "JOHN")[0]
    assert [w.form for w in v.words] == ["сло́во", "[и҆]", "бг҃ъ"]

def test_psalm_title_is_verse_zero():
    vs = read_elis("#50\n0| Въ коне́цъ, ѱало́мъ дв҃дꙋ\n1| Поми́лꙋй мѧ̀\n", "PS")
    assert [v.label for v in vs] == ["50.0", "50.1"] and vs[0].words[0].id == "PS.50.0:1"

def test_unknown_line_raises():
    with pytest.raises(ValueError):
        read_elis("#1\nwhat is this\n", "MATT")

@pytest.mark.sources
def test_real_gospels_and_psalter(pinned):
    elis = pinned("ponomar") / "Ponomar/languages/cu/bible/elis"
    gospels = sum(len(read_elis((elis / f"{s}.text").read_text("utf-8"), b))
                  for b, s in [("MATT", "Mt"), ("MARK", "Mk"), ("LUKE", "Lk"), ("JOHN", "Jn")])
    assert gospels == 3779
    psalms = read_elis((elis / "Psalm.text").read_text("utf-8"), "PS")
    assert len({v.chapter for v in psalms}) == 151
    assert [v.verse for v in psalms if v.chapter == 50] == [0, 1] + list(range(3, 21))
```

- [ ] **Step 2: Run them and see them fail**

Run: `.venv/bin/pytest pipeline/tests/test_elis.py -v`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `read_elis`**

**Lines.**
- `^#(\d+)\s*$` sets the chapter.
- `^(\d+)\|(.*)$` is a verse.
- Blank lines are skipped.
- Any other line raises `ValueError` with its line number.

**Inside a verse:**
- `\*\*\((?:Зача́ло|Заⷱ҇)\s*(\d+)\)\*\*` is a zachalo marker. Any other `\*\*\(([^)]*)\)\*\*` is an `"other"` marker. Both are cut out of the text.
- `\{([^}]*)\}` is a variant, also cut out.
- A word is a maximal run of letters, combining marks (category M*) and the characters `[` and `]`, containing at least one letter.
- Everything between words goes to the previous word's `after`. Text before the first word goes to its `before`.
- Strip the one leading space after `|`. Keep everything else, so that joining `before + form + after` rebuilds the verse text exactly, minus markers and variants.

- [ ] **Step 4: Run the tests and see them pass**

Run: `.venv/bin/pytest pipeline/tests/test_elis.py -v`
Expected: 9 passed.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat(data): Elizabeth Bible reader with reading markers and variants"
```

---

### Task 6: Public texts: VPL, Patriarchal Text, RP2005 and Dodson

**Files:**
- Create: `pipeline/src/iskoni_data/readers/public.py`, `pipeline/tests/test_public.py`

**Interfaces:**
- Produces:

```python
@dataclass(frozen=True)
class PlainVerse: book: str; chapter: int; verse: int; text: str

VPL_BOOKS = {"MAT": "MATT", "MAR": "MARK", "LUK": "LUKE", "JOH": "JOHN", "PSA": "PS"}
ANT_FILES = {"MATT": "MT", "MARK": "MR", "LUKE": "LU", "JOHN": "JOH"}
RP_FILES  = {"MATT": "MAT", "MARK": "MAR", "LUKE": "LUK", "JOHN": "JOH"}

def read_vpl(path: Path) -> list[PlainVerse]                 # text kept as is (KJV's [supplied] words included)
def read_antoniades(text: str, book: str) -> list[PlainVerse]
def read_rp_csv(text: str, book: str) -> list[PlainVerse]    # "¶" removed

@dataclass(frozen=True)
class LexEntry: headword: str; strongs: str; brief: str
def read_dodson(path: Path) -> dict[str, LexEntry]           # key: NFC headword
def greek_lookup_key(lemma: str) -> str                      # "εἰμί#1" -> "εἰμί", NFC
```

- [ ] **Step 1: Write the failing tests**

```python
# pipeline/tests/test_public.py
import pytest
from iskoni_data.readers.public import (greek_lookup_key, read_antoniades, read_dodson,
                                        read_rp_csv, read_vpl)

def test_inline_verse_marker_splits_verse():
    text = ("4:1 ως ουν εγνω ο κυριος η ιωαννης4:2— καιτοιγε ιησους αυτος ουκ εβαπτιζεν, αλλ οι\r\n"
            " μαθηται αυτου—\r\n4:3 αφηκεν την ιουδαιαν\r\n")
    vs = read_antoniades(text, "JOHN")
    assert [(v.chapter, v.verse) for v in vs] == [(4, 1), (4, 2), (4, 3)]
    assert vs[0].text.endswith("ιωαννης")
    assert vs[1].text == "— καιτοιγε ιησους αυτος ουκ εβαπτιζεν, αλλ οι μαθηται αυτου—"

def test_vpl_keeps_only_known_books(tmp_path):
    p = tmp_path / "x.txt"
    p.write_text("MAT 6:9 After this manner [was]\nPSA 50:3 Have mercy\nACT 1:1 no\n", "utf-8")
    vs = read_vpl(p)
    assert [(v.book, v.chapter, v.verse) for v in vs] == [("MATT", 6, 9), ("PS", 50, 3)]
    assert vs[0].text == "After this manner [was]"

def test_rp_csv_drops_pilcrow():
    vs = read_rp_csv('chapter,verse,text\n1,2,¶Ἀβραὰμ ἐγέννησεν\n', "MATT")
    assert vs[0].text == "Ἀβραὰμ ἐγέννησεν"

def test_greek_lookup_key():
    assert greek_lookup_key("εἰμί#1") == "εἰμί"

@pytest.mark.sources
def test_real_public_texts(pinned, repo_root):
    from iskoni_data.readers.public import ANT_FILES
    ant = pinned("antoniades") / "textonly/unicode"
    ant_refs = {(v.book, v.chapter, v.verse) for b, f in ANT_FILES.items()
                for v in read_antoniades((ant / f"{f}.txt").read_text("utf-8"), b)}
    kjv = {(v.book, v.chapter, v.verse) for v in read_vpl(repo_root / "data-src/public/ebible/eng-kjv2006.vpl.txt") if v.book != "PS"}
    web = {(v.book, v.chapter, v.verse) for v in read_vpl(repo_root / "data-src/public/ebible/eng-web.vpl.txt") if v.book != "PS"}
    assert len(kjv) == 3779 and ant_refs == kjv == web
    lex = read_dodson(pinned("dodson") / "dodson.xml")
    assert lex["πατήρ"].brief == "father, Father, ancestor"
    assert lex["οὐρανός"].brief == "the sky, the heaven" and len(lex) > 5000
```

- [ ] **Step 2: Run them and see them fail**

Run: `.venv/bin/pytest pipeline/tests/test_public.py -v`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `public.py`**

- **VPL.** `^(\S+) (\d+):(\d+) (.*)$`, keeping only `VPL_BOOKS`.
- **Patriarchal Text.**
  - Normalize CRLF.
  - Find verse markers anywhere with `(?<!\d)(\d+):(\d+)(?!\d)`. Each verse's text runs to the next marker.
  - Join line breaks with single spaces, collapse runs of spaces, and strip.
- **RP2005.** `csv.DictReader` with the columns `chapter`, `verse` and `text`.
- **Dodson.**
  - Parse with ElementTree in the namespace `http://www.crosswire.org/2008/TEIOSIS/namespace`.
  - For each `<entry n="ἄλφα | 0001">`, `strongs` is the part after `|`, stripped.
  - `headword` is the `<orth>` text before the first comma, NFC.
  - `brief` is `<def role="brief">`, with runs of white space collapsed.

- [ ] **Step 4: Run the tests and see them pass**

Run: `.venv/bin/pytest pipeline/tests/test_public.py -v`
Expected: 5 passed.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat(data): readers for translations, Patriarchal Text, RP2005 and Dodson"
```

---

### Task 7: Abbreviations and reading spelling

The data facts behind this task: the old Gospels and Psalter hold 7,530 abbreviated words in 1,592 spellings.
- 5,655 of them (75%) can be written out from the manuscripts' own full spellings of the same dictionary word.
- The other 1,875, mostly holy names such as и҃с and г҃ь, are never written in full.

So written-out forms come from four places, each recorded with a status:
- `corpus`: the most frequent full spelling found in the manuscripts (data-sourced);
- `rule`: a form built from the dictionary form by rule;
- `draft`: a form the builder wrote by hand;
- `checked` or `exception`: confirmed or written by a reviewer.

The public app shows only `corpus`, `checked` and `exception` forms. It shows `rule` and `draft` forms only in the review build, until they are checked (Plans 2 and 4). Linking old and new words uses every status, because a link is only data until a note is shown.

**Files:**
- Create: `pipeline/src/iskoni_data/text/abbrev.py`, `pipeline/src/iskoni_data/text/reading.py`
- Create: `pipeline/tests/test_abbrev.py`, `pipeline/tests/test_reading.py`
- Create (generated in Step 7, then committed): `data-src/treebank/abbreviations.tsv`, `data-src/ponomar/abbreviations.tsv`
- Modify: `pipeline/src/iskoni_data/cli.py` (add `abbrev --write`)

**Interfaces:**
- Consumes: `mark_key`, `fold` (Task 3); `OldToken` (Task 4); `ElisVerse` (Task 5).
- Produces:

```python
NUMERAL_POS = {"Ma", "Mo"}
def is_abbreviated(form: str) -> bool     # has U+0483 titlo, U+0487 pokrytie, or a superscript letter
def candidates(abbr: str, plain: Counter[str]) -> list[tuple[str, int]]
def stem_rule(abbr: str, lemma: str, pos: str, morph: str) -> str | None

@dataclass
class AbbrevRow: form: str; expansion: str; count: int; status: str   # corpus | rule | draft | checked | exception

class AbbrevTable:
    @classmethod
    def load(cls, path: Path) -> "AbbrevTable"
    @classmethod
    def from_rows(cls, rows: Iterable[AbbrevRow]) -> "AbbrevTable"
    def save(self, path: Path) -> None              # TSV: form, expansion, count, status; sorted by form
    def rows(self) -> Iterator[AbbrevRow]
    def lookup(self, form: str) -> AbbrevRow | None # key: NFC(form).lower()
    def merge_generated(self, rows: Iterable[AbbrevRow]) -> None  # never replaces draft, checked or exception rows

def build_old_rows(tokens: Iterable[OldToken]) -> list[AbbrevRow]
def build_elis_rows(verses: Iterable[ElisVerse]) -> list[AbbrevRow]
def reading_form(form: str, table: AbbrevTable, pos: str = "") -> tuple[str, str]
    # returns (reading form, status): status is "plain", "numeral", "none",
    # or the expansion's status: "corpus", "rule", "draft", "checked", "exception"
def expand_todays(form: str, table: AbbrevTable) -> tuple[str | None, str]   # (written-out form or None, status)
```

- [ ] **Step 1: Write the failing tests**

```python
# pipeline/tests/test_reading.py
import pytest
from iskoni_data.text.abbrev import AbbrevRow, AbbrevTable
from iskoni_data.text.fold import fold
from iskoni_data.text.reading import reading_form

T = AbbrevTable.from_rows([AbbrevRow("ѡ҃че", "отьче", 30, "corpus"),
                           AbbrevRow("с҃титъ", "свѧтитъ", 3, "corpus"),
                           AbbrevRow("и҃съ", "исоусъ", 0, "rule")])

@pytest.mark.parametrize("ms,rd", [
    ("Ѡ҃че", "Отьче"), ("с҃титъ", "свѧтитъ"), ("ꙇмѧ", "имѧ"), ("ꙇже", "иже"), ("ѣко", "ꙗко"),
    ("Ѣко", "Ꙗко"), ("вол҄ѣ", "волꙗ"), ("биѣаше", "биꙗаше"), ("хотѣаше", "хотѣаше"),
    ("безаконньѣ", "безаконньꙗ"), ("небесехъ", "небесехъ"), ("о҅твръста", "отвръста")])
def test_reading_form(ms, rd):
    assert reading_form(ms, T)[0] == rd

def test_statuses():
    assert reading_form("Ѡ҃че", T) == ("Отьче", "corpus")
    assert reading_form("и҃съ", T) == ("исоусъ", "rule")
    assert reading_form("нашь", T) == ("нашь", "plain")
    assert reading_form("р҃", T, pos="Ma") == ("р҃", "numeral")

def test_unexpanded_abbreviation_kept_and_flagged():
    assert reading_form("б҃же", T) == ("б҃же", "none")
    assert fold("б҃же") == "бже"            # still findable by its letters
```

```python
# pipeline/tests/test_abbrev.py
from collections import Counter
from iskoni_data.text.abbrev import (AbbrevRow, AbbrevTable, candidates, is_abbreviated,
                                     stem_rule)

def test_is_abbreviated():
    assert is_abbreviated("Ѡ҃че") and is_abbreviated("гдⷭ҇и") and not is_abbreviated("на́шъ")

def test_candidates_pick_most_frequent_full_spelling():
    got = candidates("Ѡ҃че", Counter({"отьче": 30, "отче": 2, "оче": 1, "отьчь": 4}))
    assert got == [("отьче", 30), ("отче", 2)]

def test_stem_rule():
    assert stem_rule("г҃ю", "господь", "Nb", "-s---md--i") == "господю"
    assert stem_rule("и҃са", "исоусъ", "Ne", "-s---mg--i") == "исоуса"
    assert stem_rule("и҃с", "исоусъ", "Ne", "-s---mn--i") == "исоусъ"

def test_merge_keeps_checked_rows(tmp_path):
    t = AbbrevTable.from_rows([AbbrevRow("г҃ѣ", "господѣ", 9, "checked")])
    t.merge_generated([AbbrevRow("г҃ѣ", "господи", 9, "rule"), AbbrevRow("д҃хъ", "доухъ", 4, "corpus")])
    assert t.lookup("г҃ѣ").expansion == "господѣ" and t.lookup("Д҃хъ").status == "corpus"
    t.save(tmp_path / "a.tsv")
    assert AbbrevTable.load(tmp_path / "a.tsv").lookup("г҃ѣ").status == "checked"
```

- [ ] **Step 2: Run them and see them fail**

Run: `.venv/bin/pytest pipeline/tests/test_abbrev.py pipeline/tests/test_reading.py -v`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `abbrev.py`**

**`candidates`.** Let `k = mark_key(abbr)`. A plain form `f` qualifies when all of these hold:
- `not is_abbreviated(f)`;
- with `m = mark_key(f)`, `m[0] == k[0]` and `m[-1] == k[-1]`;
- `k` is a subsequence of `m`;
- `1 <= len(m) - len(k) <= 5`.

Sort by count, highest first, then by form.

**`stem_rule`.** This is for words the manuscripts never write in full:
1. Strip `#N` from the lemma.
2. Find the stem. For verbs (pos `V-`), drop a final `ти`. For other words, drop final letters while they are among `ъьаꙗоеиꙑѫѧ`.
3. Match `k = mark_key(abbr)` against `mark_key(stem)`: `k[0]` must match `stem[0]`, then the remaining letters of `k` match as far right as possible.
4. If every letter of `k` matched the stem, the abbreviation has no ending:
   - return the lemma, without its `#N`, when the morph is the citation form: case `n` (position 7) and number `s` (position 2) for nominal words, or mood `n` (position 4) for verbs;
   - otherwise return `None`.
5. If not, return the stem plus the unmatched tail of `k`.

**`build_old_rows`.**
- Old tokens with pos in `NUMERAL_POS` are numerals, not abbreviations.
- For every other abbreviated spelling, use the best `candidates` among full spellings with the same lemma and morph. If there are none, use full spellings with the same lemma. Both give status `corpus`.
- Otherwise use `stem_rule`, with status `rule`.
- Otherwise there is no row.
- Expansions are stored in lower case. `count` is the number of tokens.

**`build_elis_rows`.** Use the same candidate rule over the full spellings of the whole Elizabeth Bible (every `*.text` file in the pinned `elis` folder), with status `corpus`. Today's words have no dictionary form yet, so there is no stem rule here.

- [ ] **Step 4: Implement `reading.py`**

`reading_form` applies these rules in order:
1. If the table has a row with status `exception` for the form, return that row's expansion with status `exception`.
2. If `pos` is in `NUMERAL_POS` and the form is abbreviated, return the form unchanged with status `numeral`.
3. If the form is abbreviated, look it up:
   - with no row, return the form unchanged with status `none`;
   - with a row, continue with the expansion, matching the case of the original first letter.
4. Replace ꙇ, і and ї (and Ꙇ, І, Ї) with и (И).
5. Replace ѣ (Ѣ) with ꙗ (Ꙗ) when any of these holds:
   - it begins the word;
   - the previous letter, ignoring combining marks, is one of `аеєиіїꙇоѡѻꙋуюꙗѧѩѫѭъьꙑѣ`;
   - the previous letter carries U+0484 (the softness hook).
6. Remove U+0484 and every other combining mark in U+0300–U+036F, U+0483–U+0489 and U+A66F–U+A67D.
7. Return the result with the row's status, or `plain` if the form wasn't abbreviated.

`expand_todays` returns `(row.expansion, row.status)` when the form is abbreviated and has a row, `(None, "none")` when it is abbreviated without one, and `(None, "plain")` otherwise. Today's forms keep their accents in the expansion, because the corpus candidates come from printed, accented full spellings.

- [ ] **Step 5: Run the tests and see them pass**

Run: `.venv/bin/pytest pipeline/tests/test_abbrev.py pipeline/tests/test_reading.py -v`
Expected: 18 passed.

- [ ] **Step 6: Add `iskoni-data abbrev --write`, with a test on real data**

The command builds both sets of rows from the pinned sources, merges them into the two TSV files with `merge_generated`, and prints counts by status.

```python
# appended to pipeline/tests/test_abbrev.py
import pytest

@pytest.mark.sources
def test_tables_cover_the_old_text(repo_root):
    t = AbbrevTable.load(repo_root / "data-src/treebank/abbreviations.tsv")
    assert t.lookup("ѡ҃че").expansion == "отьче" and t.lookup("ѡ҃че").status in {"corpus", "checked"}
    rows = list(t.rows())   # AbbrevTable.rows() -> Iterator[AbbrevRow]
    corpus = sum(r.count for r in rows if r.status == "corpus")
    assert corpus >= 5600   # about 5,655 of 7,530 abbreviated old words
```

- [ ] **Step 7: Generate the tables, look over them and commit**

Run: `.venv/bin/iskoni-data abbrev --write && .venv/bin/pytest pipeline/tests/test_abbrev.py -v`
Expected: both TSV files written, and the tests pass. Then do two things by hand:
- Read the 30 most frequent `rule` rows. Wherever `stem_rule` gives a form the manuscripts' own spelling habits contradict, correct it and set its status to `draft`.
- In `data-src/ponomar/abbreviations.tsv`, write expansions with status `draft` for the 40 most frequent of today's spellings left without one. These are mostly holy names, such as і҆и҃съ → і҆исꙋ́съ, гдⷭ҇ь → госпо́дь and бг҃ъ → бо́гъ.

Reviewers confirm these rows in Plan 4.

```bash
git add -A && git commit -m "feat(data): abbreviation tables and reading spelling"
```

---

### Task 8: Accents for the Patriarchal Text

The free Patriarchal Text has no accents or capitals. Its words match the accented RP2005 text in the same verse 98.5% of the time. A further 0.4% have only one accented spelling anywhere in RP2005's Gospels. The remaining 1% or so stay unaccented and are listed for a reviewer.

**Files:**
- Create: `pipeline/src/iskoni_data/greek_accents.py`, `pipeline/tests/test_greek_accents.py`

**Interfaces:**
- Consumes: `PlainVerse`, `read_antoniades`, `read_rp_csv` (Task 6).
- Produces:

```python
@dataclass(frozen=True)
class GreekWord: before: str; text: str; after: str; accented: bool

def greek_key(word: str) -> str     # NFD, marks dropped, lowercase, ς→σ, letters only
def build_accent_lexicon(rp: Iterable[PlainVerse]) -> dict[str, set[str]]
def accent_verse(ant_text: str, rp_text: str | None, lexicon: dict[str, set[str]]) -> list[GreekWord]
def render(words: list[GreekWord]) -> str
```

- [ ] **Step 1: Write the failing tests**

```python
# pipeline/tests/test_greek_accents.py
import pytest
from iskoni_data.greek_accents import accent_verse, render

ANT = "ουτως ουν προσευχεσθε υμεις· πατερ ημων ο εν τοις ουρανοις· αγιασθητω το ονομα σου·"
RP = "Οὕτως οὖν προσεύχεσθε ὑμεῖς· Πάτερ ἡμῶν ὁ ἐν τοῖς οὐρανοῖς, ἁγιασθήτω τὸ ὄνομά σου."

def test_matthew_6_9_takes_rp_letters_and_patriarchal_punctuation():
    words = accent_verse(ANT, RP, {})
    assert render(words) == ("Οὕτως οὖν προσεύχεσθε ὑμεῖς· Πάτερ ἡμῶν ὁ ἐν τοῖς οὐρανοῖς· "
                             "ἁγιασθήτω τὸ ὄνομά σου·")
    assert all(w.accented for w in words)

def test_unique_lexicon_entry_fills_a_gap_with_grave_before_a_word():
    words = accent_verse("και ιδου ηλθεν", "Καὶ ἦλθεν", {"ιδου": {"ἰδού"}})
    assert render(words) == "Καὶ ἰδοὺ ἦλθεν"

def test_ambiguous_word_left_unaccented():
    words = accent_verse("ο λογος", None, {"ο": {"ὁ", "ὃ"}, "λογοσ": {"λόγος"}})
    assert render(words) == "ο λόγος" and [w.accented for w in words] == [False, True]

def test_elision_mark_kept():
    assert render(accent_verse("αλλ οι", "ἀλλ᾽ οἱ", {})) == "ἀλλ᾽ οἱ"

def test_leading_dash_kept():
    assert render(accent_verse("— καιτοιγε", "καίτοιγε", {})) == "— καίτοιγε"
```

- [ ] **Step 2: Run them and see them fail**

Run: `.venv/bin/pytest pipeline/tests/test_greek_accents.py -v`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `greek_accents.py`**

- **Splitting.** A word is a run of letters and combining marks, plus a directly following elision mark (U+1FBD, U+2019, U+02BC or `'`). Everything else is `before` (first word only) or `after`.
- **Aligning.** Align the `greek_key` lists with `difflib.SequenceMatcher(autojunk=False)`.
- **Matched words** take RP's text (letters, case, accents and elision mark) with the Patriarchal Text's `before` and `after`.
- **Unmatched words** take the lexicon's single form for their key, if there is exactly one. That form is stored with any final grave turned to acute. When the word is followed by another word in the same verse (its `after` has no punctuation), a final acute becomes grave.
- **Anything else** keeps the Patriarchal Text's form, with `accented=False`.
- **The lexicon** maps each RP2005 Gospel word's `greek_key` to its forms, with grave turned to acute.

- [ ] **Step 4: Add a real-data test, then run all tests and see them pass**

```python
# appended to pipeline/tests/test_greek_accents.py
@pytest.mark.sources
def test_gospels_are_at_least_99_percent_accented(pinned):
    from iskoni_data.greek_accents import build_accent_lexicon
    from iskoni_data.readers.public import ANT_FILES, RP_FILES, read_antoniades, read_rp_csv
    ant_root, rp_root = pinned("antoniades"), pinned("rp2005")
    rp = {b: read_rp_csv((rp_root / f"editions/rp2005/csv/accented/no-variants/{f}.csv")
                         .read_text("utf-8"), b) for b, f in RP_FILES.items()}
    lex = build_accent_lexicon(v for vs in rp.values() for v in vs)
    total = accented = 0
    for b, f in ANT_FILES.items():
        rp_by = {(v.chapter, v.verse): v.text for v in rp[b]}
        for v in read_antoniades((ant_root / f"textonly/unicode/{f}.txt").read_text("utf-8"), b):
            ws = accent_verse(v.text, rp_by.get((v.chapter, v.verse)), lex)
            total += len(ws); accented += sum(w.accented for w in ws)
    assert accented / total >= 0.99
```

Run: `.venv/bin/pytest pipeline/tests/test_greek_accents.py -v`
Expected: 6 passed.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat(data): accents for the Patriarchal Text from RP2005"
```

---

### Task 9: Verse maps

The verse numbering differs between sources, so each text is lined up with its canonical numbering through a map:

| Collection | Canonical numbering | Mapped sources and how |
|---|---|---|
| Gospels | Elizabeth Bible = KJV = WEB = Patriarchal Text (asserted equal, 3,779 verses) | Codex Marianus and Codex Zographensis, by Slavonic text similarity against the Elizabeth Bible, with a bonus for equal numbers |
| Psalter | Sinai Psalter; Brenton for Psalm 1 | Ponomar, by Slavonic similarity against the Sinai Psalter, with no number bonus because Ponomar's titles are verse 0. Brenton, by length with the number bonus. Brenton's Greek (`grcbrent`) reuses Brenton's map after asserting equal verse numbers. LXX2012 is mapped to Brenton by English word overlap, then composed with Brenton's map. Ponomar's Psalm 1 is mapped to Brenton by length. |

`iskoni-data maps --write` computes the maps and writes them to `data-src/public/maps/`, keeping any chapter already marked as checked. The build only reads the committed files.

**Files:**
- Create: `pipeline/src/iskoni_data/align/__init__.py`, `pipeline/src/iskoni_data/align/dp.py`, `pipeline/src/iskoni_data/align/versemap.py`
- Create: `pipeline/tests/test_dp.py`, `pipeline/tests/test_versemap.py`
- Create (generated in Step 6, then checked and committed): `data-src/public/maps/gospels/{marianus,zogr}.json` and `data-src/public/maps/psalter/{ponomar,brenton,grcbrent,lxx2012}.json`
- Modify: `pipeline/src/iskoni_data/cli.py` (add `maps --write`, which also writes `build/reports/verse-maps.md`)

**Interfaces:**
- Consumes: `fold` (Task 3); the readers (Tasks 4–6); `reading_form` (Task 7), whose reading forms make the Slavonic text comparable.
- Produces:

```python
# align/dp.py
Group = tuple[tuple[int, ...], tuple[int, ...]]       # indexes into a and into b
def align(n_a: int, n_b: int, score: Callable[[range, range], float],
          moves: Sequence[tuple[int, int]], skip: float, merge: float) -> list[Group]

# align/versemap.py
@dataclass(frozen=True)
class VerseGroup: canon: tuple[str, ...]; src: tuple[str, ...]    # ("PS 50.1", "PS 50.2"), ("50.0",)

VERSE_MOVES = ((1, 1), (1, 0), (0, 1), (2, 1), (1, 2), (3, 1), (1, 3))
def slavonic_score(a: Sequence[str], b: Sequence[str]) -> float   # Dice on character trigrams of folded text
def length_score(a: Sequence[str], b: Sequence[str], ratio: float) -> float
def english_score(a: Sequence[str], b: Sequence[str]) -> float    # Dice on lower-case word multisets
def map_chapter(canon: Sequence[tuple[str, str]], src: Sequence[tuple[str, str]],
                score: Callable[[Sequence[str], Sequence[str]], float],
                number_bonus: bool) -> list[VerseGroup]           # items are (label, text)
def compose(src_to_mid: list[VerseGroup], mid_to_canon: list[VerseGroup]) -> list[VerseGroup]
def merge_ref_groups(*group_lists: Iterable[tuple[str, ...]]) -> list[tuple[str, ...]]   # sorted by Ref
def check_complete(groups: list[VerseGroup], canon: Iterable[str], src: Iterable[str]) -> list[str]
def verse_labels(collection: str, source: str, chapter: str, repo: Path, cache: Path) -> tuple[list[str], list[str]]
    # (canonical refs the source should cover in this chapter, the source's own verse labels)

@dataclass
class VerseMap:
    source: str; collection: str; groups: dict[str, list[VerseGroup]]; checked: set[str]   # keyed by chapter, "PS 50"
    @classmethod
    def load(cls, path: Path) -> "VerseMap"
    def save(self, path: Path) -> None
```

The map file holds `{"source": "ponomar", "collection": "psalter", "checked": ["PS 50"], "chapters": {"PS 50": [{"canon": ["PS 50.1", "PS 50.2"], "src": ["50.0"]}, …]}}`.

- [ ] **Step 1: Write the failing aligner tests**

```python
# pipeline/tests/test_dp.py
import random
from iskoni_data.align.dp import align

M = ((1, 1), (1, 0), (0, 1), (2, 1), (1, 2))

def words_score(a, b):
    def s(r, xs): return " ".join(xs[i] for i in r).split()
    def score(ra, rb):
        x, y = set(s(ra, a)), set(s(rb, b))
        return 2 * len(x & y) / (len(x) + len(y)) if x and y else 0.0
    return score

def test_identity():
    a = b = ["x", "y", "z"]
    assert align(3, 3, words_score(a, b), M, 0.6, 0.1) == [((0,), (0,)), ((1,), (1,)), ((2,), (2,))]

def test_two_to_one_merge():
    a, b = ["x y", "z"], ["x", "y", "z"]
    assert align(2, 3, words_score(a, b), M, 0.6, 0.1) == [((0,), (0, 1)), ((1,), (2,))]

def test_unmatched_heading_is_skipped():
    a, b = ["heading", "x", "y"], ["x", "y"]
    assert align(3, 2, words_score(a, b), M, 0.6, 0.1)[0] == ((0,), ())

def test_every_index_appears_once():
    rnd = random.Random(7)
    for _ in range(50):
        na, nb = rnd.randint(0, 8), rnd.randint(0, 8)
        groups = align(na, nb, lambda ra, rb: rnd.random(), M, 0.6, 0.1)
        assert [i for g in groups for i in g[0]] == list(range(na))
        assert [j for g in groups for j in g[1]] == list(range(nb))
```

- [ ] **Step 2: Run them and see them fail, then implement `align`**

Run: `.venv/bin/pytest pipeline/tests/test_dp.py -v`
Expected: FAIL (module not found).

`align` uses dynamic programming over `(i, j)` and minimizes total cost:
- A move `(da, db)` with both parts above 0 costs `(1 - score(range(i, i+da), range(j, j+db))) + merge * (da + db - 2)`.
- `(1, 0)` and `(0, 1)` cost `skip` each.
- Ties go to the move listed first in `moves`.
- Backtrack to ordered groups.

Run the tests again. Expected: 4 passed.

- [ ] **Step 3: Write the failing verse-map tests**

```python
# pipeline/tests/test_versemap.py
import pytest
from iskoni_data.align.versemap import (VerseGroup, VerseMap, check_complete, compose,
                                        merge_ref_groups)

def test_compose_joins_through_the_middle():
    lxx_to_brenton = [VerseGroup(("50.1", "50.2", "50.3"), ("50.1",)), VerseGroup(("50.4",), ("50.2",))]
    brenton_to_canon = [VerseGroup(("PS 50.1",), ("50.1",)), VerseGroup(("PS 50.2",), ("50.2",)),
                        VerseGroup(("PS 50.3",), ("50.3",)), VerseGroup(("PS 50.4",), ("50.4",))]
    assert compose(lxx_to_brenton, brenton_to_canon) == [
        VerseGroup(("PS 50.1", "PS 50.2", "PS 50.3"), ("50.1",)), VerseGroup(("PS 50.4",), ("50.2",))]

def test_merge_ref_groups():
    assert merge_ref_groups([("PS 50.1",), ("PS 50.2",)], [("PS 50.1", "PS 50.2")], [("PS 50.3",)]) == [
        ("PS 50.1", "PS 50.2"), ("PS 50.3",)]

def test_check_complete_finds_duplicates_and_gaps():
    groups = [VerseGroup(("PS 1.1",), ("1",)), VerseGroup(("PS 1.1",), ("2",))]
    problems = check_complete(groups, ["PS 1.1", "PS 1.2"], ["1", "2", "3"])
    assert any("PS 1.1" in p for p in problems) and any("PS 1.2" in p for p in problems)
    assert any("3" in p for p in problems)

def maps(repo_root, coll, name):
    return VerseMap.load(repo_root / f"data-src/public/maps/{coll}/{name}.json")

@pytest.mark.sources
def test_psalm_50_ponomar(repo_root):
    g = maps(repo_root, "psalter", "ponomar").groups["PS 50"]
    assert g[0] == VerseGroup(("PS 50.1", "PS 50.2"), ("50.0",))
    assert g[1] == VerseGroup(("PS 50.3",), ("50.1",))
    assert g[2] == VerseGroup(("PS 50.4",), ("50.3",))
    assert g[-1] == VerseGroup(("PS 50.21",), ("50.20",)) and len(g) == 20

@pytest.mark.sources
def test_psalm_50_lxx2012_and_brenton(repo_root):
    g = maps(repo_root, "psalter", "lxx2012").groups["PS 50"]
    assert g[0] == VerseGroup(("PS 50.1", "PS 50.2", "PS 50.3"), ("50.1",))
    assert g[1] == VerseGroup(("PS 50.4",), ("50.2",)) and g[-1] == VerseGroup(("PS 50.21",), ("50.19",))
    b = maps(repo_root, "psalter", "brenton").groups["PS 50"]
    assert b == [VerseGroup((f"PS 50.{v}",), (f"50.{v}",)) for v in range(1, 22)]

@pytest.mark.sources
def test_psalm_11_ponomar_title_is_verse_1(repo_root):
    g = maps(repo_root, "psalter", "ponomar").groups["PS 11"]
    assert g[0] == VerseGroup(("PS 11.1",), ("11.0",)) and g[1] == VerseGroup(("PS 11.2",), ("11.1",))

@pytest.mark.sources
def test_marianus_john_1_numbering(repo_root):
    g = maps(repo_root, "gospels", "marianus").groups["JOHN 1"]
    by_src = {x.src: x.canon for x in g}
    assert by_src[("JOHN 1.52",)] == ("JOHN 1.51",) and by_src[("JOHN 1.50",)] == ("JOHN 1.49",)

@pytest.mark.sources
def test_every_source_verse_in_exactly_one_group(repo_root, pinned):
    from iskoni_data.align.versemap import verse_labels
    pinned("treebank")                            # skip if the sources aren't fetched
    for coll, names in [("gospels", ["marianus", "zogr"]),
                        ("psalter", ["ponomar", "brenton", "grcbrent", "lxx2012"])]:
        for name in names:
            vm = maps(repo_root, coll, name)
            for chapter, groups in vm.groups.items():
                canon, src = verse_labels(coll, name, chapter, repo_root, repo_root / ".cache/sources")
                assert check_complete(groups, canon, src) == [], (name, chapter)
```

`verse_labels` reads a chapter's canonical verses and the source's verses with the readers. The `maps` command uses it too.

`check_complete` reports these problems:
- a canonical verse in more than one group;
- a source verse in more than one group, or in none;
- a canonical verse the source should cover but doesn't.

A canonical verse may be missing from every group only when the source lacks it, which is how Marianus's gaps come out. So `verse_labels` returns only the canonical verses that fall within the source's first and last mapped verse of that chapter.

- [ ] **Step 4: Run them and see them fail**

Run: `.venv/bin/pytest pipeline/tests/test_versemap.py -v`
Expected: FAIL (module not found).

- [ ] **Step 5: Implement `versemap.py` and `maps --write`**

**Scores.**
- `slavonic_score` folds each word, joins with spaces and pads with two spaces on each side. It returns `2·|A∩B| / (|A|+|B|)` over trigram multisets (`Counter &`).
- `length_score` counts the letters on each side (`str.isalpha`). With `ratio` = total letters of the b-side over total letters of the a-side across the whole collection, it returns `min(la·ratio, lb) / max(la·ratio, lb)`, or 0 when either side is empty.
- `english_score` is Dice on `re.findall(r"[a-z]+", text.lower())` multisets.

**`map_chapter`** calls `align(..., VERSE_MOVES, skip=0.6, merge=0.1)`. With `number_bonus`, it adds 0.25 (capped at 1.0) to a one-to-one group whose verse numbers are equal.

**`compose`** joins groups through shared middle labels with union-find. Each connected component becomes one `VerseGroup`, sorted by canonical order.

**`maps --write`** runs each chapter as in the table above, skipping chapters in `checked`. It saves the files and writes `build/reports/verse-maps.md`. That report lists every group that isn't one-to-one with equal numbers, each side's text cut to 80 characters, so a person can check it.

For the Gospels, `maps --write` first asserts that KJV, WEB, the Patriarchal Text and the Elizabeth Bible have identical verse sets. Those four need no map files.

- [ ] **Step 6: Generate the maps, check them by hand and commit**

Run: `.venv/bin/iskoni-data maps --write && .venv/bin/pytest pipeline/tests/test_versemap.py -v`
Expected: 8 passed.

Then read `build/reports/verse-maps.md` for the course readings: Psalms 50, 103, 140, 90 and 33, Luke 1, 2, 11, 15, 18 and 24, John 1, 4, 9, 11 and 20, Matthew 5 and 6, and Mark 16. Wherever a group puts a verse's text under the wrong number, correct the group in the JSON file. Add each chapter you've read to its map's `checked` list.

```bash
git add -A && git commit -m "feat(data): verse maps for the Gospels and the Psalter, course chapters checked"
```

---

### Task 10: Linking old and new words, carried grammar and difference types

**Files:**
- Create: `pipeline/src/iskoni_data/ids.py`, `pipeline/src/iskoni_data/align/words.py`, `pipeline/src/iskoni_data/align/differences.py`
- Create: `pipeline/tests/wordkit.py`, `pipeline/tests/test_words.py`, `pipeline/tests/test_differences.py`
- Modify: `pipeline/pyproject.toml` (pytest `pythonpath = ["tests"]`, so tests can import `wordkit`)

**Interfaces:**
- Consumes: `align` (Task 9); `fold`, `mark_key` (Task 3); `reading_form`, `expand_todays`, `is_abbreviated` (Task 7); `OldToken` (Task 4); `ElisWord` (Task 5).
- Produces:

```python
# ids.py: its own module, so words.py and lexicon.py can both import it without importing each other
def lemma_id(lemma: str, pos: str) -> str     # "L" + sha256(f"{NFC(lemma)}|{pos}").hexdigest()[:10]

# align/words.py
@dataclass(frozen=True)
class OldWord: token: OldToken; rd: str; rs: str; key: str; mark: str      # key = fold(rd), mark = mark_key(rd)
@dataclass(frozen=True)
class NewWord: word: ElisWord; expanded: str | None; es: str; key: str; mark: str
    # key/mark come from `expanded` when there is one, otherwise from the printed form
@dataclass(frozen=True)
class Pair: old: tuple[str, ...]; new: tuple[str, ...]; type: str; by: str; score: float
    # type: "same" | "marks" | "sound" | "forms" | "words" | "text";  by: "rule" | "suggested"
@dataclass(frozen=True)
class CarriedTag: lemma_id: str; pos: str; morph: str; source: str; score: float

WORD_MOVES = ((1, 1), (1, 0), (0, 1), (2, 1), (1, 2))
def word_score(olds: Sequence[OldWord], news: Sequence[NewWord], forms: Mapping[str, str]) -> float
def align_verse(olds: Sequence[OldWord], news: Sequence[NewWord], forms: Mapping[str, str]) -> list[Pair]
def build_forms_dict(matched: Iterable[tuple[OldWord, NewWord, float]],
                     min_share: float = 0.6, min_count: int = 2) -> dict[str, str]   # new key -> lemma id
def carry_grammar(pairs: list[Pair], olds: Mapping[str, OldWord], news: Mapping[str, NewWord]) -> dict[str, CarriedTag]

# differences.py
def classify(olds: Sequence[OldWord], news: Sequence[NewWord], forms: Mapping[str, str],
             skeleton_match: bool) -> tuple[str, str]   # (type, by)
```

- [ ] **Step 1: Write the failing unit tests**

```python
# pipeline/tests/wordkit.py: helpers shared by test_words.py and test_differences.py
from iskoni_data.align.words import NewWord, OldWord
from iskoni_data.readers.elis import ElisWord
from iskoni_data.readers.treebank import OldToken
from iskoni_data.refs import Ref
from iskoni_data.text.abbrev import is_abbreviated
from iskoni_data.text.fold import fold, mark_key

def status(form, expanded):
    return "corpus" if expanded else ("none" if is_abbreviated(form) else "plain")

def old(i, form, rd, lemma, pos="Nb", morph="-s---mn--i"):
    t = OldToken(f"zogr:{i}", "zogr", form, lemma, pos, morph, Ref("MATT", 6, 9), "MATT 6.9", "", " ", None)
    return OldWord(t, rd, status(form, rd if rd != form else None), fold(rd), mark_key(rd))

def new(i, form, expanded=None):
    base = expanded or form
    return NewWord(ElisWord(f"MATT.6.9:{i}", form, "", " "), expanded,
                   status(form, expanded), fold(base), mark_key(base))
```

```python
# pipeline/tests/test_differences.py
from iskoni_data.align.differences import classify
from iskoni_data.ids import lemma_id
from wordkit import new, old

def test_types():
    assert classify([old(1, "ꙇже", "иже", "иже")], [new(1, "и҆́же")], {}, False) == ("marks", "rule")
    assert classify([old(1, "еси", "еси", "бꙑти")], [new(1, "є҆сѝ")], {}, False) == ("marks", "rule")
    assert classify([old(1, "бѫдетъ", "бѫдетъ", "бꙑти")], [new(1, "бꙋ́детъ")], {}, False) == ("sound", "rule")
    assert classify([old(1, "нашь", "нашь", "нашь")], [new(1, "на́шъ")], {}, False) == ("sound", "rule")
    assert classify([old(1, "на", "на", "на")], [new(1, "на")], {}, False) == ("same", "rule")
    forms = {"бе": lemma_id("бꙑти", "V-")}
    assert classify([old(1, "бѣаше", "бѣаше", "бꙑти", "V-")], [new(1, "бѣ̀")], forms, False) == ("forms", "suggested")
    assert classify([old(1, "отъпоусти", "отъпоусти", "отъпоустити", "V-")], [new(1, "ѡ҆ста́ви")], {}, False) == ("words", "suggested")
    assert classify([old(1, "Искони", "Искони", "искони", "Df")], [new(1, "Въ"), new(2, "нача́лѣ")], {}, False) == ("words", "suggested")
    assert classify([old(1, "ѥще", "ѥще", "ѥще", "Df")], [], {}, False) == ("text", "suggested")
    assert classify([old(1, "богъ", "богъ", "богъ")], [new(1, "бг҃ъ")], {}, True) == ("sound", "suggested")
```

```python
# pipeline/tests/test_words.py
from iskoni_data.align.words import align_verse, carry_grammar, word_score
from wordkit import new, old

def test_two_old_words_become_one():
    olds = [old(1, "с҃титъ", "свѧтитъ", "свѧтити", "V-", "3spia----i"), old(2, "сѧ", "сѧ", "себе", "Pk")]
    news = [new(1, "ст҃и́тсѧ", "свѧти́тсѧ")]
    pairs = align_verse(olds, news, {})
    assert [(p.old, p.new, p.type) for p in pairs] == [(("zogr:1", "zogr:2"), ("MATT.6.9:1",), "sound")]
    tags = carry_grammar(pairs, {o.token.id: o for o in olds}, {n.word.id: n for n in news})
    assert tags["MATT.6.9:1"].source == "zogr:1" and tags["MATT.6.9:1"].morph == "3spia----i"

def test_substitution_between_anchors_is_one_words_pair():
    olds = [old(1, "тако", "тако", "тако", "Df"), old(2, "оубо", "оубо", "оубо", "Df")]
    news = [new(1, "Си́це"), new(2, "ᲂу҆̀бо")]
    pairs = align_verse(olds, news, {})
    assert [(p.old, p.new, p.type) for p in pairs] == [
        (("zogr:1",), ("MATT.6.9:1",), "words"), (("zogr:2",), ("MATT.6.9:2",), "marks")]

def test_unexpanded_abbreviation_matches_by_skeleton():
    assert word_score([old(1, "богъ", "богъ", "богъ")], [new(1, "бг҃ъ")], {}) >= 0.8
```

The skeleton rule only catches abbreviations whose letters appear in order in the full word: бг҃ъ is a subsequence of богъ. Holy names whose spelling changed as well, such as і҆и҃съ beside исоусъ, are linked through the hand-written expansions from Task 7.

- [ ] **Step 2: Run them and see them fail**

Run: `.venv/bin/pytest pipeline/tests/test_words.py pipeline/tests/test_differences.py -v`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `words.py` and `differences.py`**

**`word_score`.** Let `a` = the old keys joined and `b` = the new keys joined. The score is the first of these that applies:
- `a == b` → 1.0.
- One side is a single abbreviated word with no expansion (`rs` or `es` is `"none"`), and its key is a subsequence of the other side's key with the same first letter → 0.8.
- Otherwise → `1 - lev(a, b) / max(len(a), len(b))`, with an `lru_cache`d Levenshtein distance.

In a one-to-one group whose new key `forms` maps to the old word's lemma id, the score is raised to at least 0.9.

**`align_verse`.**
1. Run `align(..., WORD_MOVES, skip=0.55, merge=0.05)`.
2. A group with both sides and a score of at least 0.5 is a matched pair, typed by `classify`.
3. All other old and new words are unmatched. The unmatched words between two matched pairs, or between a pair and either end of the verse, become one `Pair`:
   - if both sides are present: `("words", "suggested")`;
   - if one side only: `("text", "suggested")`.

**`classify`** gives the first type that applies:
1. `same` (by rule): the joined printed forms are identical.
2. `marks` (by rule): the joined mark keys are equal.
3. `sound` (by rule): the joined keys are equal.
4. `sound` (suggested): `skeleton_match` is true, meaning the pair was matched through an unexpanded abbreviation.
5. `forms` (suggested): the old word with the longest key has the lemma id that `forms` gives for the joined new key.
6. `words` (suggested): anything else.

**`build_forms_dict`.** From one-to-one pairs scoring at least 0.8, count new key → lemma id. Keep a key when its top lemma has at least `min_share` of its count and at least `min_count` occurrences.

**`carry_grammar`.** Only pairs scoring at least 0.5 carry grammar:
- one to one: the old word's lemma id, pos and morph go to the new word;
- two old words to one new word: the old word with the longest key gives its grammar;
- one old word to two new words: the new word whose own key is closest to the old key receives it.

**Two passes.** The build (Task 12) links every verse twice:
1. Pass 1 uses an empty forms dictionary.
2. `build_forms_dict` runs over pass 1's pairs.
3. Pass 2 uses that dictionary.

The tests on real data, `test_lords_prayer_links` and `test_alignment_floors`, need the build, so they live in Tasks 12 and 13.

- [ ] **Step 4: Run the tests and see them pass**

Run: `.venv/bin/pytest pipeline/tests/test_words.py pipeline/tests/test_differences.py -v`
Expected: 4 passed.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat(data): old-to-new word links, carried grammar and difference types"
```

---

### Task 11: Dictionary, Greek meanings and occurrences

**Files:**
- Create: `pipeline/src/iskoni_data/lexicon.py`, `pipeline/tests/test_lexicon.py`

**Interfaces:**
- Consumes: `lemma_id` (Task 10's `ids.py`; `lexicon.py` re-exports it); `OldToken`, `GreekToken` (Task 4); `LexEntry`, `greek_lookup_key` (Task 6); `CarriedTag` (Task 10).
- Produces:

```python
def headword(lemma: str) -> str            # "миръ#2" -> "миръ"

@dataclass
class LexiconEntry:
    id: str; lemma: str; hw: str; pos: str
    freq: int; rank: int                    # rank 1 = most frequent; ties broken by lemma
    greek: list[tuple[str, int]]            # top 5 Greek lemmas (lookup keys) with counts, Gospels only
    usually: str | None                     # top Greek lemma when its share >= 0.5 and count >= 2

def build_lexicon(tokens: Iterable[OldToken], greek: Mapping[str, GreekToken]) -> dict[str, LexiconEntry]
def coverage(entries: Mapping[str, LexiconEntry]) -> dict[str, int]
    # {"tokens": …, "lemmas": …, "lemmas_for_90": …, "lemmas_for_95": …, "lemmas_for_98": …}
def occurrences(items: Iterable[tuple[OldToken, str]]) -> dict[str, list[tuple[str, str]]]
    # lemma id -> [(canonical ref, token id)] in canonical order
def todays_headwords(tags: Mapping[str, CarriedTag], news: Mapping[str, str],
                     entries: Mapping[str, LexiconEntry]) -> dict[str, str]
    # lemma id -> today's printed (expanded) form, from words carrying the lemma in its citation form
def greek_glosses(entries: Mapping[str, LexiconEntry], dodson: Mapping[str, LexEntry]) -> tuple[dict[str, dict], list[str]]
    # ({greek lemma: {"brief": …, "strongs": …}}, [Greek lemmas with no Dodson entry])
```

- [ ] **Step 1: Write the failing tests**

```python
# pipeline/tests/test_lexicon.py
import hashlib
import pytest
from iskoni_data.lexicon import build_lexicon, coverage, headword, lemma_id
from iskoni_data.readers.treebank import GreekToken, OldToken
from iskoni_data.refs import Ref

def tok(i, lemma, pos="Nb", g=None):
    return OldToken(f"zogr:{i}", "zogr", lemma, lemma, pos, "-s---mn--i", Ref("MATT", 6, 9),
                    "MATT 6.9", "", " ", g)

def test_lemma_id_is_the_sha256_rule():
    assert lemma_id("отьць", "Nb") == "L" + hashlib.sha256("отьць|Nb".encode()).hexdigest()[:10]

def test_homographs_and_parts_of_speech_differ():
    assert lemma_id("миръ#1", "Nb") != lemma_id("миръ#2", "Nb")
    assert lemma_id("да", "Df") != lemma_id("да", "G-") and headword("миръ#2") == "миръ"

def test_collision_raises(monkeypatch):
    import iskoni_data.lexicon as lx
    monkeypatch.setattr(lx, "lemma_id", lambda lemma, pos: "L0000000000")
    with pytest.raises(ValueError, match="lemma id collision"):
        build_lexicon([tok(1, "а"), tok(2, "б")], {})

def test_usually_translates():
    g = {f"greek-nt:{i}": GreekToken(f"greek-nt:{i}", "πάτερ", "πατήρ", "Nb", "-s---mv--i") for i in (1, 2, 3)}
    e = build_lexicon([tok(i, "отьць", g=f"greek-nt:{i}") for i in (1, 2, 3)] + [tok(4, "и", "C-")], g)
    assert e[lemma_id("отьць", "Nb")].usually == "πατήρ" and e[lemma_id("отьць", "Nb")].rank == 1

@pytest.mark.sources
def test_real_coverage_close_to_the_design(pinned):
    from iskoni_data.readers.treebank import read_treebank
    root = pinned("treebank")
    toks = [t for f in ("proiel/marianus.xml", "torot/zogr.xml", "torot/psal-sin.xml")
            for t in read_treebank(root / f)]
    c = coverage(build_lexicon(toks, {}))
    assert c["tokens"] == 99748 and 4150 <= c["lemmas"] <= 4260
    assert 860 <= c["lemmas_for_90"] <= 910 and 1530 <= c["lemmas_for_95"] <= 1600
    assert 2490 <= c["lemmas_for_98"] <= 2600
```

Measured from the pinned XML, with one dictionary word per lemma and part of speech: 99,748 words, 4,206 dictionary words, and 884, 1,565 and 2,542 dictionary words for 90%, 95% and 98%. The design uses these numbers. The bounds leave room for the corrections file.

- [ ] **Step 2: Run them and see them fail**

Run: `.venv/bin/pytest pipeline/tests/test_lexicon.py -v`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `lexicon.py`**

- Import `lemma_id` with `from iskoni_data.ids import lemma_id` at module level, and call it by that bare name inside `build_lexicon`, so that `test_collision_raises` can replace it with monkeypatch.
- `build_lexicon` counts every token, raises `ValueError("lemma id collision: …")` when two `(lemma, pos)` pairs share an id, and ranks by frequency.
- `greek` counts `greek_lookup_key(greek[t.greek_id].lemma)` over linked tokens.
- `coverage` sorts lemmas by frequency and counts how many it takes to reach 90%, 95% and 98% of all tokens.
- In `todays_headwords`, the citation form means:
  - nominal words: number `s` (position 2) and case `n` (position 7), plus gender `m` (position 6) for adjectives (`A-`);
  - verbs: mood `n` (position 4).

  The most frequent expanded form wins.
- `greek_glosses` matches by exact NFC headword first. If there is no exact match, it matches the accent-stripped key when exactly one Dodson headword has that key.

- [ ] **Step 4: Run the tests and see them pass**

Run: `.venv/bin/pytest pipeline/tests/test_lexicon.py -v`
Expected: 5 passed.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat(data): dictionary words, Greek meanings and occurrences"
```

---

### Task 12: Bundles, catalog, search and the build

**Files:**
- Create: `pipeline/src/iskoni_data/build.py`, `pipeline/src/iskoni_data/bundles.py`, `pipeline/src/iskoni_data/search.py`
- Create: `pipeline/schemas/{old,elis,links,public,lexicon,occurrences,search,greek-lexicon,headwords,catalog}.schema.json`
- Create: `data-src/public/texts.toml`, `pipeline/tests/test_build.py`

**Interfaces:**
- Consumes: everything above.
- Produces:
  - `run_build(repo: Path, cache: Path, out: Path, only: set[str] | None = None) -> BuildContext`. It writes `out/data/…` and returns the context. `only` restricts it to chapter keys such as `{"MATT 6", "PS 50"}`, for tests.
  - `@dataclass class BuildContext`: the readers' outputs, maps, tables, pairs, lexicon, counts and problem lists that Task 13's report needs. Its `counts: dict[str, int]` has the keys `"elis_words"` and `"old_words:<source>"` (for example `"old_words:zogr"`), counted over the chapters built.
  - `shard_of(key: str) -> str`: the key's first character when it is between а and я, otherwise `"_"`.

**Output files.** Every file has `"schema": 1`. Optional fields are left out when empty.

```
out/data/catalog.json                        CC0: texts, chapters, verse counts, gaps
out/data/treebank/LICENSE.txt                copy of data-src/treebank/LICENSE.txt
out/data/treebank/old/<BOOK>/<n>.json        old words by manuscript
out/data/treebank/links/<BOOK>/<n>.json      old↔today pairs and carried grammar
out/data/treebank/lexicon.json               dictionary words
out/data/treebank/occ/<xx>.json              occurrences, xx = lemma id characters 2–3
out/data/treebank/search/<s>.json            key -> lemma ids
out/data/ponomar/LICENSE.txt
out/data/ponomar/elis/<BOOK>/<n>.json        today's words
out/data/ponomar/headwords.json              lemma id -> today's headword candidate
out/data/ponomar/search/<s>.json             key -> canonical refs
out/data/public/README.txt
out/data/public/text/<BOOK>/<n>.json         translations and Greek verses
out/data/public/greek-lexicon.json           Greek lemma -> Dodson meaning
```

`BOOK` is `MATT`, `MARK`, `LUKE`, `JOHN` or `PS`, and `n` is the chapter or psalm number. These examples fix the shapes, and the schema files formalize them:

```jsonc
// treebank/old/MATT/6.json
{"schema": 1, "chapter": "MATT 6",
 "manuscripts": {"zogr": [{"refs": ["MATT 6.9"], "src": ["MATT 6.9"], "w": [
   {"id": "zogr:3523813", "ms": "Ѡ҃че", "rd": "Отьче", "rs": "corpus", "k": "отче", "l": "L…",
    "p": "Nb", "m": "-s---mv--i", "g": "greek-nt:269717", "a": " "}]}],
   "marianus": [ … ]},
 "primary": {"MATT 6.1": "marianus", "MATT 6.9": "zogr"},
 "greek": {"greek-nt:269717": {"f": "πάτερ", "l": "πατήρ", "p": "Nb", "m": "-s---mv--i"}}}
// ponomar/elis/MATT/6.json
{"schema": 1, "chapter": "MATT 6",
 "units": [{"refs": ["MATT 6.9"], "src": ["6.9"],
   "w": [{"id": "MATT.6.9:5", "f": "ѻ҆́ч҃е", "e": "ѻ҆́тче", "es": "corpus", "k": "отче", "a": " "}],
   "markers": [{"kind": "zachalo", "n": 16, "at": 0}], "variants": [{"text": "…", "at": 2}]}]}
// treebank/links/MATT/6.json
{"schema": 1, "chapter": "MATT 6",
 "units": [{"refs": ["MATT 6.9"], "old": "zogr",
   "pairs": [{"o": ["zogr:3523813"], "n": ["MATT.6.9:5"], "t": "sound", "by": "rule", "s": 1.0}],
   "tags": {"MATT.6.9:5": {"l": "L…", "p": "Nb", "m": "-s---mv--i", "from": "zogr:3523813", "s": 1.0}}}]}
// public/text/MATT/6.json  (PS chapters hold "brenton", "lxx2012" and "grc")
{"schema": 1, "chapter": "MATT 6",
 "texts": {"kjv": [{"refs": ["MATT 6.9"], "src": ["6:9"], "t": "After this manner therefore pray ye: …"}],
           "web": [ … ], "grc": [{"refs": ["MATT 6.9"], "src": ["6:9"], "t": "Οὕτως οὖν …", "ua": 0}]}}
// catalog.json
{"schema": 1,
 "texts": {"marianus": {"title": "Codex Marianus", "date": "about 1000", "script": "Glagolitic",
                        "role": "…", "license": "CC BY-NC-SA 4.0", "credits": {"printed-text-editor": "Vatroslav Jagić", …}}, …},
 "chapters": [{"key": "MATT 6", "verses": 34, "old": ["marianus", "zogr"], "gaps": [],
               "files": {"old": true, "links": true, "elis": true, "public": true}},
              {"key": "PS 50", "hebrew": "51", "verses": 21, "old": ["psal-sin"], "gaps": [], …}]}
```

Other shapes:
- `lexicon.json`: `{"schema": 1, "entries": {"L…": {"lemma", "hw", "p", "freq", "rank", "greek": [["πατήρ", 398]], "usually"}}}`.
- `occ/<xx>.json`: `{"schema": 1, "occ": {"L…": [["MATT 6.9", "zogr:3523813"], …]}}`.
- `search/<s>.json`: `{"schema": 1, "keys": {"отче": [ … ]}}`.
- `greek-lexicon.json`: `{"schema": 1, "entries": {"πατήρ": {"brief": "father, Father, ancestor", "strongs": "3962"}}}`.
- `headwords.json`: `{"schema": 1, "today": {"L…": "оте́цъ"}}`.

**`data-src/public/texts.toml`** holds, for `marianus`, `zogr`, `psal-sin`, `elis`, `kjv`, `web`, `brenton`, `lxx2012`, `grc-gospels` and `grc-psalms`: the title, date, script and role, as given in the spec's tables. For example: `marianus = {title = "Codex Marianus", date = "about 1000", script = "Glagolitic", role = "Main Gospel text"}`. Treebank credits come from `read_source_info`.

**Primary manuscript per canonical Gospel verse:**
1. `"zogr"` for MATT 6.9–6.13 (the spec's Lord's Prayer choice).
2. Otherwise `"marianus"` if it has the verse.
3. Otherwise `"zogr"` if it has it.
4. Otherwise none, and the verse is a gap.

The Psalter's primary is `"psal-sin"`, or none.

**Units for linking.** Each set of verses linked together is `merge_ref_groups` over the primary manuscript's groups and the Elizabeth Bible's groups. The old words of that manuscript in those groups are aligned with the today's words in them.

**Search keys.**
- Treebank search: keys from every old word's `fold(rd)` and `fold(ms)`, and each headword's `fold`, each pointing to lemma ids.
- Ponomar search: keys from every today's word's `fold` of its expanded form or printed form, each pointing to sorted, de-duplicated canonical refs.

**Order of work in `run_build`:**
1. Read the sources.
2. Apply the corrections and reading forms.
3. Load the maps and check them with `check_complete`.
4. Group by chapter.
5. Accent the Greek.
6. Link old and new words in two passes.
7. Build the lexicon, occurrences and headwords.
8. Write the bundles and search shards.
9. Copy the license files.

- [ ] **Step 1: Write the failing tests**

```python
# pipeline/tests/test_build.py
import json
import pytest
from iskoni_data.build import run_build
from iskoni_data.ids import lemma_id

ONLY = {"MATT 1", "MATT 3", "MATT 5", "MATT 6", "JOHN 1", "PS 1", "PS 11", "PS 50"}

@pytest.fixture(scope="session")
def built(tmp_path_factory, pinned, repo_root):
    pinned("treebank")                           # skip early if the sources aren't fetched
    out = tmp_path_factory.mktemp("build")
    return out, run_build(repo_root, repo_root / ".cache/sources", out, only=ONLY)

def load(out, rel): return json.loads((out / "data" / rel).read_text("utf-8"))

@pytest.mark.sources
def test_gap_chapters_have_todays_text_and_gap_flags(built):
    out, _ = built
    cat = {c["key"]: c for c in load(out, "catalog.json")["chapters"]}
    assert cat["MATT 1"]["old"] == [] and len(cat["MATT 1"]["gaps"]) == 25
    assert cat["MATT 3"]["gaps"] == [f"MATT 3.{v}" for v in range(1, 11)]
    assert cat["MATT 5"]["old"] == ["marianus", "zogr"] and cat["MATT 5"]["gaps"] == []
    assert cat["PS 1"]["old"] == [] and cat["PS 1"]["files"]["old"] is False
    assert cat["PS 11"]["old"] == ["psal-sin"] and cat["PS 11"]["gaps"] == []
    assert not (out / "data/treebank/old/MATT/1.json").exists()
    assert len(load(out, "ponomar/elis/MATT/1.json")["units"]) == 25
    assert load(out, "public/text/PS/11.json")["texts"]["brenton"][0]["refs"] == ["PS 11.1"]

@pytest.mark.sources
def test_lords_prayer_links(built):
    out, _ = built
    unit = next(u for u in load(out, "treebank/links/MATT/6.json")["units"] if u["refs"] == ["MATT 6.9"])
    assert unit["old"] == "zogr"
    pairs = {(tuple(p["o"]), tuple(p["n"])): p["t"] for p in unit["pairs"]}
    assert pairs[(("zogr:3523813",), ("MATT.6.9:5",))] == "sound"       # Ѡ҃че → ѻ҆́ч҃е
    assert pairs[(("zogr:3523814",), ("MATT.6.9:6",))] == "sound"       # нашь → на́шъ
    assert pairs[(("zogr:3523815",), ("MATT.6.9:7",))] == "marks"       # ꙇже → и҆́же
    assert pairs[(("zogr:3523808",), ("MATT.6.9:1",))] == "words"       # тако → Си́це
    tag = unit["tags"]["MATT.6.9:5"]
    assert (tag["l"], tag["m"], tag["from"]) == (lemma_id("отьць", "Nb"), "-s---mv--i", "zogr:3523813")

@pytest.mark.sources
def test_no_license_mixing(built):
    out, _ = built
    today = [w["f"] for u in load(out, "ponomar/elis/MATT/6.json")["units"] for w in u["w"]]
    accented = [f for f in today if "́" in f and len(f) > 4][:20]   # today's spellings carry accents; the treebank never does
    assert len(accented) == 20
    for p in (out / "data/treebank").rglob("*.json"):
        text = p.read_text("utf-8")
        assert not any(f in text for f in accented), p
    for p in (out / "data/ponomar").rglob("*.json"):
        assert "Ѡ҃че" not in p.read_text("utf-8"), p

@pytest.mark.sources
def test_every_word_once(built):
    out, ctx = built
    seen = [w["id"] for p in (out / "data/ponomar/elis").rglob("*.json")
            for u in json.loads(p.read_text("utf-8"))["units"] for w in u["w"]]
    assert len(seen) == len(set(seen)) == ctx.counts["elis_words"]
```

`test_no_license_mixing` looks for 20 accented today's spellings in every treebank file, and for a manuscript spelling in every Ponomar file. No file is exempt: today's headwords live in `ponomar/headwords.json`, not in the treebank's `lexicon.json`.

The gap facts in the first test come from the pinned XML. Matthew 5:16 (Zographensis) and Psalm 11 (Sinai Psalter) are missing from the Universal Dependencies export but present in the XML. In the XML, Psalm 11's words sit inside the `div` titled "Psalms 10", so only reading by `citation-part` finds them.

- [ ] **Step 2: Run them and see them fail**

Run: `.venv/bin/pytest pipeline/tests/test_build.py -v`
Expected: FAIL (module not found).

- [ ] **Step 3: Write the JSON Schemas, then implement `bundles.py`, `search.py` and `build.py`**

- The schemas follow the shapes above.
- Every writer validates its output against its schema before writing.
- Files are written as compact JSON (`separators=(",", ":")`, `ensure_ascii=False`), with keys sorted for deterministic output.
- For speed, cache `word_score` per pair of key tuples.

- [ ] **Step 4: Run the tests and see them pass**

Run: `.venv/bin/pytest pipeline/tests/test_build.py -v`
Expected: 4 passed.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat(data): license-separated bundles, catalog, search and the build"
```

---

### Task 13: Checks, build report and the full build in CI

**Files:**
- Create: `pipeline/src/iskoni_data/validate.py`, `pipeline/src/iskoni_data/report.py`, `pipeline/tests/test_validate.py`
- Modify: `pipeline/src/iskoni_data/cli.py` (add `build [--only KEYS] [--previous MANIFEST]`), `pipeline/tests/test_build.py` (add the `full_build` fixture, `test_alignment_floors` and `test_full_build_validates`), `.github/workflows/data.yml` (add the `build` job)

**Interfaces:**
- Consumes: `run_build`, `BuildContext` (Task 12); `check_complete` (Task 9).
- Produces:

```python
FLOORS = {"MATT": 0.85, "MARK": 0.85, "LUKE": 0.85, "JOHN": 0.85, "PS": 0.75}
CHAPTER_BUDGET = 150 * 1024          # gzip bytes, all bundles of one chapter
TOTAL_BUDGET = 15 * 1024 * 1024      # gzip bytes, all of out/data
def validate_tree(out: Path, ctx: BuildContext) -> list[str]          # problems; empty means pass
def match_rates(ctx: BuildContext) -> dict[str, float]               # book -> share of old words in matched pairs
def write_report(out: Path, ctx: BuildContext, problems: list[str]) -> None   # out/reports/build-report.{json,md}
def write_manifest(out: Path, ctx: BuildContext) -> Path              # out/reports/id-manifest.json
def vanished_ids(previous: Path, current: Path, migrations: Path) -> list[str]
```

`validate_tree` checks:
- each file against its schema;
- that every `g` resolves within its bundle's `greek`, and every `l` resolves in `lexicon.json`;
- that every pair's `o` and `n` and every key of `tags` exist in the same chapter's old and Elizabeth bundles;
- that every old token of the three manuscripts appears exactly once across the `old` bundles, and every today's word exactly once across the `elis` bundles;
- `check_complete` for every map;
- both budgets;
- the `FLOORS`.

**The report.** In JSON for machines and Markdown for people, it contains:
- word counts per source;
- the share of Gospel words with a Greek link;
- reading-spelling and today's-expansion statuses with counts, and the 50 most frequent spellings still `none`;
- the unaccented Greek words, with references;
- verse-map groups that aren't one to one;
- match rates per book;
- counts of each difference type and of `by`;
- the coverage numbers (90, 95 and 98%);
- Greek lemmas with no Dodson meaning;
- each chapter's compressed size;
- the total size;
- the problems.

**The manifest.** It lists every lemma id, and a SHA-256 over the sorted old-token and today's-word ids for each source. With `--previous`, any lemma id that disappeared must be listed in `data-src/public/id-migrations.json` (`{"old id": "new id"}`), or the build fails.

- [ ] **Step 1: Write the failing tests**

```python
# pipeline/tests/test_validate.py
import json
from iskoni_data.validate import vanished_ids

def test_vanished_ids_need_a_migration(tmp_path):
    prev = tmp_path / "prev.json"; cur = tmp_path / "cur.json"; mig = tmp_path / "mig.json"
    prev.write_text(json.dumps({"lemmas": ["L1", "L2", "L3"]})); cur.write_text(json.dumps({"lemmas": ["L1", "L4"]}))
    mig.write_text(json.dumps({"L2": "L4"}))
    assert vanished_ids(prev, cur, mig) == ["L3"]
```

```python
# appended to pipeline/tests/test_build.py
@pytest.fixture(scope="session")
def full_build(tmp_path_factory, pinned, repo_root):
    pinned("treebank")
    out = tmp_path_factory.mktemp("full")
    return out, run_build(repo_root, repo_root / ".cache/sources", out)   # one full build, shared

@pytest.mark.sources
def test_alignment_floors(full_build):
    from iskoni_data.validate import FLOORS, match_rates
    rates = match_rates(full_build[1])
    assert all(rates[b] >= floor for b, floor in FLOORS.items()), rates

@pytest.mark.sources
def test_full_build_validates(full_build):
    from iskoni_data.validate import validate_tree
    out, ctx = full_build
    assert validate_tree(out, ctx) == []
```

A rough baseline, made without expanding abbreviations, already linked 80–84% of the old Gospel words. If a floor still fails, stop and show the user the measured rates and the report before changing anything. Floors are not lowered without the user's agreement.

- [ ] **Step 2: Run them and see them fail**

Run: `.venv/bin/pytest pipeline/tests/test_validate.py pipeline/tests/test_build.py -v`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `validate.py`, `report.py` and the `build` command**

`iskoni-data build` runs `run_build` into `build/`, then `validate_tree` and `write_report`. It exits with status 1 and prints the problems if there are any, otherwise 0.

- [ ] **Step 4: Run all tests and the full build**

Run: `.venv/bin/pytest pipeline -v && .venv/bin/iskoni-data build`
Expected: all tests pass, the build prints `0 problems`, and `build/reports/build-report.md` exists. Open the report and check that:
- the Greek link share for Marianus is about 90.6% (52,154 of 57,556);
- the Gospels have 3,779 verses;
- the total compressed size is under 15 MB.

- [ ] **Step 5: Add the CI build job**

Add a job `build` to `.github/workflows/data.yml`, after `unit`:
- `actions/cache@v4` on `.cache/sources`, keyed on `hashFiles('sources.toml')`;
- `iskoni-data fetch`;
- `pytest pipeline`;
- `iskoni-data build`;
- `actions/upload-artifact@v4` with `build/` (named `iskoni-data`).

Plan 2 adds the site build and deployment to this workflow.

- [ ] **Step 6: Commit and push**

```bash
git add -A && git commit -m "feat(data): checks, build report, ID manifest and CI build"
git push -u origin main      # once the GitHub repository exists and is added to the session
```

---

## Done when

- `iskoni-data fetch && iskoni-data build` runs from a clean checkout and reports 0 problems.
- Every test passes, including those marked `sources`.
- The course chapters' verse maps are checked, and their chapter keys are in each map's `checked` list.
- `build/reports/build-report.md` shows these counts:
  - words per manuscript: Marianus 57,556, Zographensis 11,704, Sinai Psalter 30,488;
  - the Greek link share;
  - match rates at or above the floors;
  - the abbreviation and accent work left for reviewers.
- The CI workflow passes on GitHub, once the repository exists.
