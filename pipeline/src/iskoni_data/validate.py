"""The build's checks, and the ID manifest that keeps saved words valid from one build to the next.

`validate_tree` checks the written tree against what the build read:
- every file against its schema;
- every id a bundle names: Greek words in their bundle, lemma ids in the dictionary, linked
  words in the same chapter's old and Elizabeth bundles, and the course's words in the old
  bundles of their chapters, each taught once;
- the fixed files are there, and the catalog lists exactly the chapter bundles there are;
- every old word of the three manuscripts, and every one of today's words, is written once;
- the verse maps fit the sources;
- the size budgets, and the floors for the share of old words linked.
"""
from __future__ import annotations

import gzip
import json
import re
from collections import Counter, defaultdict
from collections.abc import Collection, Iterable, Iterator, Mapping
from pathlib import Path

from iskoni_data.align.versemap import BOOK_ORDER, chapter_order
from iskoni_data.align.words import MATCH
from iskoni_data.build import LICENSE_FILES, MANUSCRIPTS, BuildContext, map_problems
from iskoni_data.bundles import SCHEMAS, BundleWriter

FLOORS = {"MATT": 0.85, "MARK": 0.85, "LUKE": 0.85, "JOHN": 0.85, "PS": 0.75}
CHAPTER_BUDGET = 150 * 1024          # gzip bytes, all bundles of one chapter
TOTAL_BUDGET = 15 * 1024 * 1024      # gzip bytes, all of out/data
# Each chapter's bundles: folder -> its schema, which is also its key in the catalog's "files".
CHAPTER_FOLDERS = {"treebank/old": "old", "treebank/links": "links", "ponomar/elis": "elis",
                   "public/text": "public"}
SHARD_FOLDERS = {"treebank/occ": "occurrences", "treebank/forms": "forms",
                 "treebank/search": "search", "ponomar/search": "search"}
FIXED_FILES = {"catalog.json": "catalog", "treebank/lexicon.json": "lexicon",
               "treebank/headwords.json": "headwords",
               "treebank/greek-lexicon.json": "greek-lexicon",
               "treebank/course.json": "course"}
MANIFEST = "reports/id-manifest.json"
SHOWN = 5                            # ids a problem shows before saying how many more there are
PER_FILE = 20                        # problems listed for one file before the rest are counted
_CHAPTER_FILE = re.compile(
    rf"^({'|'.join(CHAPTER_FOLDERS)})/({'|'.join(BOOK_ORDER)})/([1-9][0-9]*)\.json$")
_SHARD_FILE = re.compile(rf"^({'|'.join(SHARD_FOLDERS)})/[^/]+\.json$")


def validate_tree(out: Path, ctx: BuildContext) -> list[str]:
    """What is wrong with the tree under out/data; [] means it passes."""
    data = out / "data"
    problems: list[str] = []
    files, bodies = _read(data, ctx.repo / SCHEMAS, problems)
    problems += _references(bodies)
    problems += _files_listed(files, bodies)
    problems += _written_once(bodies, ctx)
    problems += map_problems(ctx.maps, ctx.chapters, ctx.repo, ctx.cache)
    problems += _budgets(gzip_sizes(data))
    problems += _floors(ctx)
    return problems


# --- Files and schemas ------------------------------------------------------------------

def _chapter_file(rel: str) -> tuple[str, str] | None:
    """(folder, chapter) of a chapter bundle's path: "treebank/old/MATT/6.json" -> MATT 6."""
    m = _CHAPTER_FILE.match(rel)
    return (m[1], f"{m[2]} {m[3]}") if m else None


def _schema(rel: str) -> str | None:
    if rel in FIXED_FILES:
        return FIXED_FILES[rel]
    if found := _chapter_file(rel):
        return CHAPTER_FOLDERS[found[0]]
    m = _SHARD_FILE.match(rel)
    return SHARD_FOLDERS[m[1]] if m else None


def _read(data: Path, schemas: Path, problems: list[str]) -> tuple[list[str], dict[str, dict]]:
    """Every file's path under data, and the bodies of the files that fit their schemas."""
    validators = BundleWriter(data, schemas)        # for its validators: it writes nothing here
    files = sorted(p.relative_to(data).as_posix() for p in data.rglob("*") if p.is_file())
    bodies = {}
    for rel in files:
        if rel in LICENSE_FILES:
            continue
        schema = _schema(rel)
        if schema is None:
            problems.append(f"{rel}: no schema for this file")
            continue
        try:
            body = json.loads((data / rel).read_text("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError) as e:
            problems.append(f"{rel}: not JSON ({e})")
            continue
        errors = sorted(validators.validator(schema).iter_errors(body),
                        key=lambda e: [str(x) for x in e.absolute_path])
        if errors:
            problems += _capped(rel, [f"{rel}: {_cut(e.message)} (at {_where(e.absolute_path)})"
                                      for e in errors])
        else:
            bodies[rel] = body
    return files, bodies


def _where(path: Iterable[object]) -> str:
    return "/".join(str(x) for x in path) or "the top"


def _cut(text: str, limit: int = 200) -> str:
    return text if len(text) <= limit else text[:limit - 1] + "…"


def _capped(rel: str, problems: list[str]) -> list[str]:
    if len(problems) <= PER_FILE:
        return problems
    return [*problems[:PER_FILE], f"{rel}: and {len(problems) - PER_FILE} more problems like these"]


# --- References -------------------------------------------------------------------------

def _old_words(body: Mapping) -> Iterator[dict]:
    return (w for groups in body["manuscripts"].values() for g in groups for w in g["w"])


def _todays_words(body: Mapping) -> Iterator[dict]:
    return (w for u in body["units"] for w in u["w"])


def _references(bodies: Mapping[str, dict]) -> list[str]:
    lexicon = set(bodies.get("treebank/lexicon.json", {}).get("entries", {}))
    old_ids: dict[str, set[str]] = defaultdict(set)      # chapter -> its old words
    old_lemmas: dict[str, dict[str, str]] = defaultdict(dict)    # chapter -> old word -> lemma
    new_ids: dict[str, set[str]] = defaultdict(set)      # chapter -> its words of today
    for rel, body in bodies.items():
        folder, chapter = _chapter_file(rel) or ("", "")
        if folder == "treebank/old":
            old_ids[chapter].update(w["id"] for w in _old_words(body))
            old_lemmas[chapter].update((w["id"], w["l"]) for w in _old_words(body))
        elif folder == "ponomar/elis":
            new_ids[chapter].update(w["id"] for w in _todays_words(body))
    problems = []
    for rel in sorted(bodies):
        body = bodies[rel]
        folder, chapter = _chapter_file(rel) or ("", "")
        if folder == "treebank/old":
            found = _old_references(rel, body, lexicon)
        elif folder == "treebank/links":
            found = _link_references(rel, body, chapter, old_ids[chapter], new_ids[chapter],
                                     lexicon)
        elif rel == "treebank/headwords.json":
            found = _headword_references(rel, body, lexicon, new_ids)
        elif rel == "treebank/course.json":
            found = course_references(rel, body, lexicon, old_lemmas)
        elif rel.startswith("treebank/occ/"):
            found = _lemmas(rel, body["occ"], lexicon)
        elif rel.startswith("treebank/forms/"):
            found = _lemmas(rel, body["forms"], lexicon)
        elif rel.startswith("treebank/search/"):
            found = _lemmas(rel, (lid for lids in body["keys"].values() for lid in lids), lexicon)
        else:
            found = []
        problems += _capped(rel, found)
    return problems


def _old_references(rel: str, body: Mapping, lexicon: set[str]) -> list[str]:
    greek = body.get("greek", {})
    problems = []
    for w in _old_words(body):
        if "g" in w and w["g"] not in greek:
            problems.append(f"{rel}: word {w['id']} names Greek word {w['g']}, "
                            "which isn't in the bundle")
        if w["l"] not in lexicon:
            problems.append(f"{rel}: word {w['id']} names lemma {w['l']}, "
                            "which isn't in the dictionary")
    return problems


def _link_references(rel: str, body: Mapping, chapter: str, olds: set[str], news: set[str],
                     lexicon: set[str]) -> list[str]:
    old_words, new_words = f"{chapter}'s old words", f"{chapter}'s today's words"
    problems = []
    for u in body["units"]:
        for p in u["pairs"]:
            problems += [f"{rel}: a pair names old word {o}, which isn't in {old_words}"
                         for o in p["o"] if o not in olds]
            problems += [f"{rel}: a pair names today's word {n}, which isn't in {new_words}"
                         for n in p["n"] if n not in news]
        for word, tag in u.get("tags", {}).items():
            if word not in news:
                problems.append(f"{rel}: a tag is on today's word {word}, "
                                f"which isn't in {new_words}")
            if "from" in tag and tag["from"] not in olds:
                problems.append(f"{rel}: the tag on {word} comes from old word {tag['from']}, "
                                f"which isn't in {old_words}")
            if tag["l"] not in lexicon:
                problems.append(f"{rel}: the tag on {word} names lemma {tag['l']}, "
                                "which isn't in the dictionary")
    return problems


def _headword_references(rel: str, body: Mapping, lexicon: set[str],
                         news: Mapping[str, set[str]]) -> list[str]:
    """Each lemma is in the dictionary, and points at a word that the chapter file its id
    names has: the app finds the word there. Each lemma said to be checked has a headword."""
    today = body["today"]
    problems = _lemmas(rel, today, lexicon)
    problems += [f"{rel}: lemma {lid} is said to have a checked headword, but has none"
                 for lid in sorted(set(body["checked"]) - set(today))]
    for lid, word in sorted(today.items()):
        book, number, _ = word.split(".", 2)
        chapter = f"{book} {number}"
        if word not in news.get(chapter, ()):
            problems.append(f"{rel}: lemma {lid} points at today's word {word}, "
                            f"which isn't in {chapter}'s today's words")
    return problems


def course_references(rel: str, body: Mapping, lexicon: Collection[str],
                      old_lemmas: Mapping[str, Mapping[str, str]]) -> list[str]:
    """Each word a chapter teaches is in the dictionary and taught once, and a word of its
    readings names an old word of that lemma in its chapter's old bundle."""
    problems = []
    taught: dict[str, str] = {}
    for n in sorted(body["chapters"], key=int):
        for e in body["chapters"][n]:
            lid = e["l"]
            if lid not in lexicon:
                problems.append(f"{rel}: chapter {n} teaches lemma {lid}, "
                                "which isn't in the dictionary")
            if "t" in e and old_lemmas.get(e["c"], {}).get(e["t"]) != lid:
                problems.append(f"{rel}: chapter {n} names old word {e['t']}, which isn't a word "
                                f"of lemma {lid} in {e['c']}'s old words")
            if lid in taught:
                problems.append(f"{rel}: chapter {n} teaches lemma {lid} again: "
                                f"chapter {taught[lid]} teaches it")
            taught.setdefault(lid, n)
    return problems


def _lemmas(rel: str, lemma_ids: Iterable[str], lexicon: set[str]) -> list[str]:
    return [f"{rel}: lemma {lid} isn't in the dictionary"
            for lid in sorted(set(lemma_ids) - lexicon)]


def _files_listed(files: Iterable[str], bodies: Mapping[str, dict]) -> list[str]:
    """The fixed files are there, and the catalog lists exactly the chapter bundles there are."""
    there = set(files)
    problems = [f"{rel} is missing" for rel in (*FIXED_FILES, *LICENSE_FILES) if rel not in there]
    catalog = bodies.get("catalog.json")
    if catalog is None:
        return problems
    listed = {(folder, c["key"]) for c in catalog["chapters"]
              for folder, kind in CHAPTER_FOLDERS.items() if c["files"][kind]}
    found = {f for f in map(_chapter_file, there) if f}

    def order(item: tuple[str, str]) -> tuple:
        return list(CHAPTER_FOLDERS).index(item[0]), chapter_order(item[1])

    problems += [f"catalog.json: {chapter}'s {CHAPTER_FOLDERS[folder]} bundle isn't there"
                 for folder, chapter in sorted(listed - found, key=order)]
    problems += [f"{folder}/{chapter.replace(' ', '/')}.json isn't listed in catalog.json"
                 for folder, chapter in sorted(found - listed, key=order)]
    return problems


# --- Every word once --------------------------------------------------------------------

def _written_once(bodies: Mapping[str, dict], ctx: BuildContext) -> list[str]:
    olds: Counter[str] = Counter()
    news: Counter[str] = Counter()
    for rel, body in bodies.items():
        folder, _ = _chapter_file(rel) or ("", "")
        if folder == "treebank/old":
            olds.update(w["id"] for w in _old_words(body))
        elif folder == "ponomar/elis":
            news.update(w["id"] for w in _todays_words(body))
    read = {t.id for ms in MANUSCRIPTS for t in ctx.tokens.get(ms, ())}
    return (_once("old words", "old bundle", "old bundles", olds, read)
            + _once("today's words", "Elizabeth bundle", "Elizabeth bundles", news, set(ctx.news)))


def _once(words: str, bundle: str, bundles: str, seen: Counter[str], read: set[str]) -> list[str]:
    found = ((f"{words} written more than once", [i for i, n in seen.items() if n > 1]),
             (f"{words} in no {bundle}", read - seen.keys()),
             (f"{bundles} hold words the build didn't read", seen.keys() - read))
    return [f"{what} ({len(ids)}): {_some(ids)}" for what, ids in found if ids]


def _some(ids: Iterable[str]) -> str:
    ids = sorted(ids)
    more = f" and {len(ids) - SHOWN} more" if len(ids) > SHOWN else ""
    return ", ".join(ids[:SHOWN]) + more


# --- Sizes ------------------------------------------------------------------------------

def gzip_size(raw: bytes) -> int:
    return len(gzip.compress(raw, compresslevel=9, mtime=0))


def gzip_sizes(data: Path) -> dict[str, int]:
    """Every file under data -> its gzipped size in bytes."""
    return {p.relative_to(data).as_posix(): gzip_size(p.read_bytes())
            for p in sorted(data.rglob("*")) if p.is_file()}


def chapter_sizes(sizes: Mapping[str, int]) -> dict[str, int]:
    """Chapter -> the gzipped size of all its bundles, in canonical order."""
    total: dict[str, int] = defaultdict(int)
    for rel, n in sizes.items():
        if found := _chapter_file(rel):
            total[found[1]] += n
    return dict(sorted(total.items(), key=lambda item: chapter_order(item[0])))


def _budgets(sizes: Mapping[str, int]) -> list[str]:
    problems = [f"{chapter}: {n:,} bytes gzipped, over the {CHAPTER_BUDGET:,}-byte budget"
                for chapter, n in chapter_sizes(sizes).items() if n > CHAPTER_BUDGET]
    total = sum(sizes.values())
    if total > TOTAL_BUDGET:
        problems.append(f"data: {total:,} bytes gzipped, over the {TOTAL_BUDGET:,}-byte budget")
    return problems


# --- Links ------------------------------------------------------------------------------

def match_rates(ctx: BuildContext) -> dict[str, float]:
    """Book -> the share of the read manuscripts' words that are in a matched pair. A book read
    from a manuscript but with no links at all scores 0."""
    return _rates(ctx, today=False)


def todays_match_rates(ctx: BuildContext) -> dict[str, float]:
    """Book -> the share of today's words, in verses linked to an old text, that are in a
    matched pair. A book read from a manuscript but with no links at all scores 0."""
    return _rates(ctx, today=True)


def _rates(ctx: BuildContext, today: bool) -> dict[str, float]:
    linked: Counter[str] = Counter()
    words: Counter[str] = Counter({ref.split()[0]: 0 for ref in ctx.primary})
    for u in ctx.units:
        book = u.chapter.split()[0]
        words[book] += len(u.news if today else u.olds)
        linked[book] += sum(len(p.new if today else p.old) for p in u.pairs
                            if p.score >= MATCH and p.old and p.new)
    return {book: linked[book] / words[book] if words[book] else 0.0
            for book in sorted(words, key=BOOK_ORDER.index)}


def _floors(ctx: BuildContext) -> list[str]:
    rates = match_rates(ctx)
    return [f"{book}: {rates[book]:.1%} of old words linked, under the {floor:.0%} floor"
            for book, floor in FLOORS.items() if book in rates and rates[book] < floor]


# --- The ID manifest --------------------------------------------------------------------

def write_manifest(out: Path, ctx: BuildContext, only: Collection[str] | None = None) -> Path:
    """out/reports/id-manifest.json: the chapters built (`only`, or null for every chapter),
    every lemma id, and every word id of each source, sorted. Saved progress is keyed by these
    ids, so a later build compares its own with them (vanished_ids, vanished_word_ids)."""
    words = {ms: sorted(t.id for t in ctx.tokens.get(ms, ())) for ms in MANUSCRIPTS}
    words["elis"] = sorted(ctx.news)
    manifest = {"only": None if only is None else sorted(only),
                "lemmas": sorted(ctx.lexicon), "words": words}
    path = out / MANIFEST
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(manifest, ensure_ascii=False, indent=1) + "\n", "utf-8", newline="\n")
    return path


def vanished_ids(previous: Path, current: Path, migrations: Path) -> list[str]:
    """Lemma ids of the previous manifest that the current one lacks, unless a migration moves
    them to an id the current one has."""
    before = json.loads(previous.read_text("utf-8"))["lemmas"]
    now = set(json.loads(current.read_text("utf-8"))["lemmas"])
    moved = json.loads(migrations.read_text("utf-8"))
    return sorted(lid for lid in set(before) if lid not in now and moved.get(lid) not in now)


def vanished_word_ids(previous: Path, current: Path, migrations: Path) -> list[str]:
    """Word ids of the previous manifest that the current one lacks, unless a migration moves
    them to a word id the current one has."""
    before = json.loads(previous.read_text("utf-8"))["words"]
    now = {i for ids in json.loads(current.read_text("utf-8"))["words"].values() for i in ids}
    moved = json.loads(migrations.read_text("utf-8"))
    return sorted(i for ids in before.values() for i in ids
                  if i not in now and moved.get(i) not in now)
