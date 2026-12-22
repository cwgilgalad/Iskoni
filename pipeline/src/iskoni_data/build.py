"""The build: read the pinned sources, line their verses up, link old and today's words, and
write the license-separated bundles under out/data/.

    data/treebank/     CC BY-NC-SA 4.0  old words, links and carried grammar, the dictionary,
                                        today's headwords, occurrences, search keys to
                                        dictionary words, Greek meanings, the words each
                                        chapter of the course teaches
    data/ponomar/      GPL-3.0          today's words, search keys to verses
    data/public/       public domain    translations, Greek verses
    data/catalog.json  CC0              the texts, and what each chapter holds

No file mixes two licenses: nothing derived from the treebank goes in data/ponomar/, and the
files of data/treebank/ that concern today's text (links, carried grammar, today's headwords)
name its words by id only.
"""
from __future__ import annotations

import json
import shutil
import tomllib
from collections import Counter, defaultdict
from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass, field
from pathlib import Path

from iskoni_data import bundles
from iskoni_data.align.versemap import (
    BOOK_ORDER,
    GOSPEL_TEXTS,
    MAPS,
    PSALTER_TEXT,
    VerseGroup,
    VerseMap,
    chapter_order,
    check_complete,
    check_gospel_numbering,
    load_chapters,
    merge_ref_groups,
    verse_labels,
)
from iskoni_data.align.words import (
    CarriedTag,
    GroupScores,
    NewWord,
    OldWord,
    Pair,
    align_verse,
    build_forms_dict,
    carry_grammar,
)
from iskoni_data.course import (
    Outline,
    Reading,
    course_words,
    load_outline,
    reading_words,
    words_by_reading,
)
from iskoni_data.greek_accents import accent_verse, build_accent_lexicon, render
from iskoni_data.ids import lemma_id
from iskoni_data.lexicon import (
    LexiconEntry,
    build_lexicon,
    coverage,
    greek_glosses,
    load_greek_aliases,
    occurrences,
    todays_headwords,
)
from iskoni_data.readers.elis import ElisVerse, read_elis
from iskoni_data.readers.public import (
    ANT_FILES,
    RP_FILES,
    read_antoniades,
    read_dodson,
    read_rp_csv,
    read_vpl,
)
from iskoni_data.readers.treebank import (
    GreekToken,
    OldToken,
    load_corrections,
    read_greek,
    read_lemmas,
    read_source_info,
    read_treebank,
)
from iskoni_data.refs import BOOKS, canonical_order, lxx_to_hebrew
from iskoni_data.search import SearchIndex, ponomar_index, treebank_index
from iskoni_data.sources import ELIS_DIR, SPELLING_TEXTS, load_pins, source_root, verify_ebible
from iskoni_data.text.abbrev import STATUSES, AbbrevTable, is_abbreviated
from iskoni_data.text.fold import fold, mark_key
from iskoni_data.text.reading import expand_todays, reading_form, shown_reading
from iskoni_data.today import (
    apply_today,
    checked_words,
    load_today,
    tokens_elsewhere,
    words_named,
)

GOSPELS = BOOK_ORDER[:4]
GOSPEL_MANUSCRIPTS = tuple(GOSPEL_TEXTS)          # marianus, then zogr: the order they are read
PSALTER_MANUSCRIPT = "psal-sin"
MANUSCRIPTS = (*GOSPEL_MANUSCRIPTS, PSALTER_MANUSCRIPT)
TREEBANK_FILES = {**GOSPEL_TEXTS, PSALTER_MANUSCRIPT: PSALTER_TEXT}
GREEK_FILE = "proiel/greek-nt.xml"
LORDS_PRAYER = frozenset(f"MATT 6.{v}" for v in range(9, 14))     # read from Zographensis
LORDS_PRAYER_ORDER = ("zogr", "marianus")
RP_DIR = "editions/rp2005/csv/accented/no-variants"
ANT_DIR = "textonly/unicode"
GOSPEL_TRANSLATIONS = ("kjv", "web")
PSALTER_TRANSLATIONS = ("brenton", "lxx2012")
PSALTER_GREEK = "grcbrent"
NOT_CREDITS = frozenset({"title", "citation-part", "license", "license-url"})
# Each output folder's license file, from these files joined. The GPL's full text goes with the
# Elizabeth Bible, since the data folder is published without the repository around it.
LICENSE_FILES = {"treebank/LICENSE.txt": ("data-src/treebank/LICENSE.txt",),
                 "ponomar/LICENSE.txt": ("data-src/ponomar/LICENSE.txt", "LICENSE"),
                 "public/README.txt": ("data-src/public/README.md",)}


@dataclass
class LinkUnit:
    """A set of verses linked together: the read manuscript's words and today's words."""
    chapter: str
    refs: tuple[str, ...]
    old: str
    olds: list[OldWord]
    news: list[NewWord]
    pairs: list[Pair] = field(default_factory=list)
    tags: dict[str, CarriedTag] = field(default_factory=dict)
    status: str | None = None           # of the hand work on this unit (data-src/treebank/today)
    checked: dict | None = None         # its check record


@dataclass
class BuildContext:
    """What the build read, made and wrote, for the checks and the report."""
    repo: Path
    out: Path
    cache: Path                                                  # the fetched sources
    chapters: list[str] = field(default_factory=list)            # canonical order
    texts: dict[str, dict] = field(default_factory=dict)         # catalog facts by text id
    tokens: dict[str, list[OldToken]] = field(default_factory=dict)   # by manuscript
    greek: dict[str, GreekToken] = field(default_factory=dict)
    elis: dict[str, list[ElisVerse]] = field(default_factory=dict)    # by chapter
    maps: dict[str, VerseMap] = field(default_factory=dict)
    olds: dict[str, OldWord] = field(default_factory=dict)       # by token id
    news: dict[str, NewWord] = field(default_factory=dict)       # by today's word id
    canon: dict[str, list[str]] = field(default_factory=dict)    # chapter -> canonical verses
    primary: dict[str, str] = field(default_factory=dict)        # verse -> manuscript read
    gaps: dict[str, list[str]] = field(default_factory=dict)     # chapter -> verses without old text
    groups: dict[str, dict[str, list[VerseGroup]]] = field(default_factory=dict)  # chapter -> ms ->
    ms_words: dict[str, dict[str, list[OldWord]]] = field(default_factory=dict)   # ms -> label ->
    units: list[LinkUnit] = field(default_factory=list)
    forms: dict[str, str] = field(default_factory=dict)
    lexicon: dict[str, LexiconEntry] = field(default_factory=dict)
    occurrences: dict[str, list[tuple[str, str]]] = field(default_factory=dict)
    headwords: dict[str, str] = field(default_factory=dict)      # lemma id -> today's word id
    headwords_checked: list[str] = field(default_factory=list)   # lemma ids whose headword is checked
    glosses: dict[str, dict] = field(default_factory=dict)
    outline: Outline = field(default_factory=lambda: Outline(0, ()))
    course: dict[int, list[dict]] = field(default_factory=dict)  # chapter -> the words it teaches
    greek_missing: list[str] = field(default_factory=list)
    unaccented: list[tuple[str, str]] = field(default_factory=list)   # (verse, Greek word)
    coverage: dict[str, int] = field(default_factory=dict)
    counts: dict[str, int] = field(default_factory=dict)
    files: list[Path] = field(default_factory=list)

    @property
    def tags(self) -> dict[str, CarriedTag]:
        return {word: tag for u in self.units for word, tag in u.tags.items()}

    def reading_words(self, r: Reading) -> tuple[list[OldWord], list[str]]:
        """A course reading's words in its manuscript, and its verses that have none."""
        return reading_words(r, self.groups.get(r.chapter, {}).get(r.ms, ()),
                             self.ms_words.get(r.ms, {}), self.canon.get(r.chapter, ()))


# --- Reading ----------------------------------------------------------------------------

def _fetched_roots(repo: Path, cache: Path) -> dict[str, Path]:
    git, ebible = load_pins(repo / "sources.toml")
    roots = {}
    for name, src in git.items():
        root = source_root(src, cache)
        marker = root / ".complete"
        if not (marker.is_file() and marker.read_text("utf-8").strip() == src.commit):
            raise FileNotFoundError(f"{name} is not fetched; run `iskoni-data fetch` first")
        roots[name] = root
    for src in ebible.values():
        verify_ebible(src, repo)
    return roots


def _ebible_texts(repo: Path) -> dict[str, dict[str, str]]:
    """eBible text name -> {"BOOK c.v[letter]": text}, for the Gospels and Psalms."""
    _, ebible = load_pins(repo / "sources.toml")
    return {name: {f"{v.book} {v.chapter}.{v.verse}{v.suffix}": v.text
                   for v in read_vpl(repo / src.file)} for name, src in ebible.items()}


def _texts(repo: Path, infos: Mapping[str, Mapping[str, str]]) -> dict[str, dict]:
    facts = tomllib.loads((repo / "data-src/public/texts.toml").read_text("utf-8"))["texts"]
    texts = {}
    for name, fact in facts.items():
        credits = {k: v for k, v in infos.get(name, {}).items() if k not in NOT_CREDITS and v}
        texts[name] = {**fact, **({"credits": credits} if credits else {})}
    return texts


# --- Lining up --------------------------------------------------------------------------

def map_problems(maps: Mapping[str, VerseMap], chapters: Sequence[str], repo: Path,
                 cache: Path) -> list[str]:
    """What is wrong with the verse maps in these chapters; [] when they fit the sources."""
    problems = []
    for collection, names in MAPS.items():
        for name in names:
            vm = maps[name]
            for chapter in chapters:
                if (chapter.startswith("PS ")) != (collection == "psalter"):
                    continue
                canon, src = verse_labels(collection, name, chapter, repo, cache)
                groups = vm.groups.get(chapter, [])
                if not groups and not src:
                    continue
                known = set(_canon_labels(collection, chapter, repo, cache))
                problems += [f"{name} {chapter}: {p}" for p in check_complete(groups, canon, src)]
                problems += [f"{name} {chapter}: {c} is not a canonical verse"
                             for g in groups for c in g.canon if c not in known]
    return problems


def _check_maps(maps: Mapping[str, VerseMap], chapters: Sequence[str], repo: Path,
                cache: Path) -> None:
    problems = map_problems(maps, chapters, repo, cache)
    if problems:
        raise ValueError("verse maps don't fit the sources:\n" + "\n".join(problems))


def _canon_labels(collection: str, chapter: str, repo: Path, cache: Path) -> list[str]:
    return [label for label, _ in load_chapters(collection, "canon", repo, cache).get(chapter, ())]


def _anchors(groups: Sequence[VerseGroup], canon: Sequence[str]) -> list[str]:
    """Each group's canonical verse: its first; for a group without one, the canonical verse
    before it (or, at the start of the chapter, the first one)."""
    anchors, last = [], canon[0] if canon else ""
    for g in groups:
        last = g.canon[0] if g.canon else last
        anchors.append(last)
    return anchors


def _primary(chapter: str, canon: Sequence[str],
             ms_groups: Mapping[str, Sequence[VerseGroup]]) -> dict[str, str]:
    """Canonical verse -> the manuscript read for it: Zographensis for the Lord's Prayer,
    otherwise Marianus, otherwise Zographensis; the Sinai Psalter for the Psalms."""
    has = {ms: {r for g in groups if g.src for r in g.canon} for ms, groups in ms_groups.items()}
    primary = {}
    for ref in canon:
        if chapter.startswith("PS "):
            order: Sequence[str] = (PSALTER_MANUSCRIPT,)
        elif ref in LORDS_PRAYER:
            order = LORDS_PRAYER_ORDER
        else:
            order = GOSPEL_MANUSCRIPTS
        ms = next((m for m in order if ref in has.get(m, ())), None)
        if ms is not None:
            primary[ref] = ms
    return primary


def _link_units(chapter: str, primary: Mapping[str, str],
                ms_groups: Mapping[str, Sequence[VerseGroup]],
                ms_words: Mapping[str, Mapping[str, list[OldWord]]],
                elis_groups: Sequence[VerseGroup],
                elis_words: Mapping[str, list[NewWord]]) -> list[LinkUnit]:
    """The verses linked together: the read manuscript's groups and today's groups, joined
    where they share a verse. Verses no manuscript gives are left out."""
    read = {ms: [g for g in groups if g.src and any(primary.get(r) == ms for r in g.canon)]
            for ms, groups in ms_groups.items()}
    units = []
    for refs in merge_ref_groups([g.canon for g in elis_groups],
                                 [g.canon for groups in read.values() for g in groups]):
        readers = sorted({primary[r] for r in refs if r in primary})
        if not readers:
            continue
        if len(readers) > 1:
            raise ValueError(f"{chapter}: verses {refs} are read from {readers}")
        ms, inside = readers[0], set(refs)
        olds = [w for g in read[ms] if inside & set(g.canon)
                for label in g.src for w in ms_words[ms].get(label, ())]
        news = [w for g in elis_groups if inside & set(g.canon)
                for label in g.src for w in elis_words.get(label, ())]
        units.append(LinkUnit(chapter, refs, ms, olds, news))
    return units


# --- The build --------------------------------------------------------------------------

def run_build(repo: Path, cache: Path, out: Path, only: set[str] | None = None) -> BuildContext:
    """Build out/data/ from the pinned sources; `only` limits it to some chapters."""
    ctx = BuildContext(repo, out, cache)

    # 1. Read the sources.
    roots = _fetched_roots(repo, cache)
    corrections = load_corrections(repo / "data-src/treebank/corrections.json")
    treebank = roots["treebank"]
    all_tokens = {ms: list(read_treebank(treebank / f, corrections))
                  for ms, f in TREEBANK_FILES.items()}
    if unused := corrections.unused():           # every file is read whole, whatever `only` is
        raise ValueError("corrections for words the treebank doesn't have:\n" + "\n".join(unused))
    infos = {ms: read_source_info(treebank / f).fields
             for ms, f in {**TREEBANK_FILES, "greek-nt": GREEK_FILE, **SPELLING_TEXTS}.items()}
    ctx.texts = _texts(repo, infos)
    elis_dir = roots["ponomar"] / ELIS_DIR
    all_elis = {book: read_elis((elis_dir / f"{stem}.text").read_text("utf-8"), book)
                for book, stem in BOOKS.items()}
    ebible = _ebible_texts(repo)
    ant = {book: read_antoniades((roots["antoniades"] / ANT_DIR / f"{f}.txt").read_text("utf-8"),
                                 book) for book, f in ANT_FILES.items()}
    rp = {book: read_rp_csv((roots["rp2005"] / RP_DIR / f"{f}.csv").read_text("utf-8"), book)
          for book, f in RP_FILES.items()}
    dodson = read_dodson(roots["dodson"] / "dodson.xml")
    aliases = load_greek_aliases(repo / "data-src/treebank/greek-aliases.tsv")

    canon = {**{c: _canon_labels("gospels", c, repo, cache)
                for c in load_chapters("gospels", "canon", repo, cache)},
             **{c: _canon_labels("psalter", c, repo, cache)
                for c in load_chapters("psalter", "canon", repo, cache)}}
    chapters = sorted(canon, key=chapter_order)
    if only is not None:
        unknown = sorted(set(only) - set(canon))
        if unknown:
            raise ValueError(f"no such chapters: {unknown}")
        chapters = [c for c in chapters if c in only]
    built = set(chapters)
    ctx.chapters = chapters
    ctx.canon = {c: canon[c] for c in chapters}

    # 2. Corrections (applied while reading) and reading forms.
    old_table = AbbrevTable.load(repo / "data-src/treebank/abbreviations.tsv")
    new_table = AbbrevTable.load(repo / "data-src/ponomar/abbreviations.tsv")
    ctx.tokens = {ms: [t for t in tokens if t.ref.chapter_key in built]
                  for ms, tokens in all_tokens.items()}
    for tokens in ctx.tokens.values():
        ctx.olds.update((t.id, _old_word(t, old_table)) for t in tokens)
    for book, verses in all_elis.items():
        for v in verses:
            chapter = f"{book} {v.chapter}"
            if chapter not in built:
                continue
            ctx.elis.setdefault(chapter, []).append(v)
            for w in v.words:
                expanded, es = expand_todays(w.form, new_table)
                spelled = expanded or w.form
                ctx.news[w.id] = NewWord(w, expanded, es, fold(spelled), mark_key(spelled))
    wanted = {t.greek_id for tokens in ctx.tokens.values() for t in tokens if t.greek_id}
    ctx.greek = read_greek(treebank / GREEK_FILE, wanted)

    # 3. The verse maps, checked against the sources.
    folder = repo / "data-src/public/maps"
    ctx.maps = {name: VerseMap.load(folder / collection / f"{name}.json")
                for collection, names in MAPS.items() for name in names}
    _check_maps(ctx.maps, chapters, repo, cache)
    check_gospel_numbering(repo, cache)

    # 4. By chapter.
    ms_words: dict[str, dict[str, list[OldWord]]] = {ms: defaultdict(list) for ms in MANUSCRIPTS}
    ctx.ms_words = ms_words
    ms_labels: dict[str, dict[str, dict[str, None]]] = {ms: defaultdict(dict) for ms in MANUSCRIPTS}
    for ms, tokens in ctx.tokens.items():
        for t in tokens:
            ms_words[ms][str(t.ref)].append(ctx.olds[t.id])
            ms_labels[ms][t.ref.chapter_key][str(t.ref)] = None
    chapter_groups: dict[str, dict[str, list[VerseGroup]]] = {}
    elis_groups: dict[str, list[VerseGroup]] = {}
    for chapter in chapters:
        if chapter.startswith("PS "):
            labels = ms_labels[PSALTER_MANUSCRIPT].get(chapter, {})
            groups = {PSALTER_MANUSCRIPT: [VerseGroup((r,), (r,)) for r in labels]}
            elis_groups[chapter] = ctx.maps["ponomar"].groups[chapter]
        else:
            groups = {ms: ctx.maps[ms].groups.get(chapter, []) for ms in GOSPEL_MANUSCRIPTS}
            elis_groups[chapter] = [VerseGroup((f"{chapter.split()[0]} {v.label}",), (v.label,))
                                    for v in ctx.elis[chapter]]
        chapter_groups[chapter] = {ms: g for ms, g in groups.items() if ms_labels[ms].get(chapter)}
        ctx.groups[chapter] = chapter_groups[chapter]
        primary = _primary(chapter, canon[chapter], chapter_groups[chapter])
        ctx.primary.update(primary)
        ctx.gaps[chapter] = [r for r in canon[chapter] if r not in primary]

    # 5. Accents for the Patriarchal Text.
    accents = build_accent_lexicon(v for verses in rp.values() for v in verses)
    greek_verses: dict[str, list[dict]] = defaultdict(list)
    for book in GOSPELS:
        rp_by = {(v.chapter, v.verse): v.text for v in rp[book]}
        for v in ant[book]:
            chapter, ref = f"{book} {v.chapter}", f"{book} {v.chapter}.{v.verse}"
            if chapter not in built:
                continue
            words = accent_verse(v.text, rp_by.get((v.chapter, v.verse)), accents)
            left = [w.text for w in words if not w.accented]
            ctx.unaccented += [(ref, w) for w in left]
            greek_verses[chapter].append({"refs": [ref], "src": [f"{v.chapter}:{v.verse}"],
                                          "t": render(words), "ua": len(left)})

    # 6. Links, in two passes: the first teaches the forms dictionary, the second uses it.
    for chapter in chapters:
        words_by_label = {v.label: [ctx.news[w.id] for w in v.words] for v in ctx.elis[chapter]}
        ctx.units += _link_units(chapter, ctx.primary, chapter_groups[chapter], ms_words,
                                 elis_groups[chapter], words_by_label)
    scores = [GroupScores(u.olds, u.news) for u in ctx.units]
    matched = [(ctx.olds[p.old[0]], ctx.news[p.new[0]], p.score)
               for u, kept in zip(ctx.units, scores, strict=True)
               for p in align_verse(u.olds, u.news, {}, kept) if len(p.old) == len(p.new) == 1]
    ctx.forms = build_forms_dict(matched)
    for u, kept in zip(ctx.units, scores, strict=True):
        u.pairs = align_verse(u.olds, u.news, ctx.forms, kept)
        u.tags = carry_grammar(u.pairs, ctx.olds, ctx.news)
    del scores

    # 7. The dictionary, occurrences and today's headwords.
    every_token = [t for ms in MANUSCRIPTS for t in ctx.tokens[ms]]
    work = load_today(repo, repo / bundles.SCHEMAS)
    if only is None and (unknown := sorted(set(work) - set(chapters))):
        raise ValueError(f"hand-made files for chapters the data doesn't have: {unknown}")
    work = {c: w for c, w in work.items() if c in built}
    elsewhere = tokens_elsewhere(work, every_token,
                                 (t for tokens in all_tokens.values() for t in tokens))
    # A word of today's that none of the manuscripts has, as MATT 5.9's миротво́рцы, "peacemakers",
    # takes its dictionary word from the text that is read only for full spellings.
    lacking = words_named(work) - {lemma_id(*key) for key in
                                   {(t.lemma, t.pos) for t in [*every_token, *elsewhere]}}
    others = [(*key, name) for name, f in (SPELLING_TEXTS.items() if lacking else ())
              for key in read_lemmas(treebank / f) if lemma_id(*key) in lacking]
    ctx.lexicon = build_lexicon([*every_token, *elsewhere], ctx.greek, others)
    wording = json.loads((repo / "content/grammar/wording.json").read_text("utf-8"))
    apply_today(ctx.units, work, ctx.olds, ctx.news, ctx.lexicon, wording)
    ctx.coverage = coverage(ctx.lexicon)
    anchor: dict[tuple[str, str], str] = {}
    for chapter in chapters:
        for ms, groups in chapter_groups[chapter].items():
            for g, a in zip(groups, _anchors(groups, canon[chapter]), strict=True):
                anchor.update(((ms, label), a) for label in g.src)
    ctx.occurrences = occurrences((t, anchor[(t.source, str(t.ref))]) for t in every_token)
    word_forms = _word_forms([*(ctx.olds[t.id] for t in every_token),
                              *(_old_word(t, old_table) for t in elsewhere)])
    shown = {i: n.shown for i, n in ctx.news.items() if not is_abbreviated(n.shown)}
    sure = checked_words(ctx.units)
    ctx.headwords = todays_headwords(ctx.tags, shown, ctx.lexicon, sure)
    ctx.headwords_checked = sorted(lid for lid, word in ctx.headwords.items() if word in sure)
    ctx.glosses, ctx.greek_missing = greek_glosses(ctx.lexicon, dodson, aliases)

    # 8. The words each chapter of the course teaches, from its readings: a partial build reads
    # only the readings of its chapters.
    ctx.outline = load_outline(repo)
    read = words_by_reading(ctx.outline.chapters, ctx.reading_words,
                            None if only is None else built)
    ctx.course = course_words(ctx.outline.chapters, lambda r: read.get(r, []), ctx.lexicon)

    # 9. The bundles and search keys.
    data = out / "data"
    if data.exists():
        shutil.rmtree(data)
    writer = bundles.BundleWriter(data, repo / bundles.SCHEMAS)
    units_by_chapter: dict[str, list[LinkUnit]] = defaultdict(list)
    for u in ctx.units:
        units_by_chapter[u.chapter].append(u)
    ponomar_words: list[tuple[str, str]] = []
    catalog_chapters = []
    for chapter in chapters:
        book, n = chapter.split()
        name = f"{book}/{n}.json"
        files = {"old": False, "links": False, "elis": True, "public": True}
        groups = chapter_groups[chapter]
        if groups:
            writer.write(f"treebank/old/{name}", "old",
                         _old_bundle(chapter, groups, ms_words, ctx, canon[chapter]))
            files["old"] = True
        if units_by_chapter[chapter]:
            writer.write(f"treebank/links/{name}", "links",
                         {"chapter": chapter,
                          "units": [_link_record(u) for u in units_by_chapter[chapter]]})
            files["links"] = True
        verses = {v.label: v for v in ctx.elis[chapter]}
        today = elis_groups[chapter]
        units = []
        for g, a in zip(today, _anchors(today, canon[chapter]), strict=True):
            if g.src:
                unit_verses = [verses[label] for label in g.src]
                units.append(bundles.elis_unit(g.canon, unit_verses, ctx.news))
                # today's words are found by their printed letters, and by a written-out
                # form once it is public: a proposed one may be another word
                ponomar_words += [(spelling, a) for v in unit_verses for w in v.words
                                  for spelling in dict.fromkeys((w.form, ctx.news[w.id].shown))]
        writer.write(f"ponomar/elis/{name}", "elis", {"chapter": chapter, "units": units})
        writer.write(f"public/text/{name}", "public",
                     {"chapter": chapter,
                      "texts": _public_texts(chapter, ctx.maps, ebible, greek_verses)})
        entry = {"key": chapter, "verses": len(canon[chapter]),
                 "old": [ms for ms in MANUSCRIPTS if ms in groups],
                 "gaps": ctx.gaps[chapter], "files": files}
        hebrew = lxx_to_hebrew(int(n)) if book == "PS" else None
        catalog_chapters.append({**entry, **({"hebrew": hebrew} if hebrew else {})})

    writer.write("treebank/lexicon.json", "lexicon",
                 {"entries": {i: bundles.lexicon_entry(e) for i, e in ctx.lexicon.items()}})
    writer.write("treebank/headwords.json", "headwords",
                 {"today": ctx.headwords, "checked": ctx.headwords_checked})
    writer.write("treebank/course.json", "course",
                 {"chapters": {str(n): words for n, words in ctx.course.items()}})
    shards: dict[str, dict[str, list[list[str]]]] = defaultdict(dict)
    for lid, found in ctx.occurrences.items():
        shards[bundles.occurrence_shard(lid)][lid] = [list(x) for x in found]
    for shard, occ in sorted(shards.items()):
        writer.write(f"treebank/occ/{shard}.json", "occurrences", {"occ": occ})
    form_shards: dict[str, dict[str, list[list]]] = defaultdict(dict)
    for lid, rows in word_forms.items():
        form_shards[bundles.occurrence_shard(lid)][lid] = rows
    for shard, forms in sorted(form_shards.items()):
        writer.write(f"treebank/forms/{shard}.json", "forms", {"forms": forms})
    old_index = treebank_index(((w.token.form, w.rd, lemma_id(w.token.lemma, w.token.pos))
                                for w in ctx.olds.values()),
                               {i: e.hw for i, e in ctx.lexicon.items()})
    for shard, keys in sorted(old_index.shards().items()):
        writer.write(f"treebank/search/{shard}.json", "search", {"keys": keys})
    for shard, keys in sorted(ponomar_index(ponomar_words).shards(canonical_order).items()):
        writer.write(f"ponomar/search/{shard}.json", "search", {"keys": keys})
    writer.write("treebank/greek-lexicon.json", "greek-lexicon",
                 {"entries": {g: {k: v for k, v in gloss.items() if v}
                              for g, gloss in ctx.glosses.items()}})
    writer.write("catalog.json", "catalog", {"texts": ctx.texts, "chapters": catalog_chapters})

    # 10. The license files.
    for rel, sources in LICENSE_FILES.items():
        (data / rel).write_text("\n".join((repo / f).read_text("utf-8") for f in sources), "utf-8",
                                newline="\n")
        writer.written.append(data / rel)

    ctx.files = writer.written
    ctx.counts = _counts(ctx, old_index, ponomar_words)
    return ctx


# --- Bundle bodies ----------------------------------------------------------------------

def _old_word(t: OldToken, table: AbbrevTable) -> OldWord:
    rd, rs = reading_form(t.form, table, t.pos, t.lemma, t.morph)
    row = table.lookup(t.form, t.lemma, t.morph) if rs in STATUSES else None
    return OldWord(t, rd, rs, fold(rd), mark_key(rd), row.source if row else "")


def _word_forms(words: Iterable[OldWord]) -> dict[str, list[list]]:
    """Lemma id -> [[spelling, morphology, count]] over the given words, for the dictionary's
    tables of forms: by morphology, then count (most first), then spelling. The spelling is the
    one the public app shows in reading spelling."""
    counts: dict[str, Counter[tuple[str, str]]] = defaultdict(Counter)
    for w in words:
        t = w.token
        counts[lemma_id(t.lemma, t.pos)][shown_reading(t.form, w.rd, w.rs), t.morph] += 1
    return {lid: [[spelling, morph, n] for (spelling, morph), n
                  in sorted(c.items(), key=lambda row: (row[0][1], -row[1], row[0][0]))]
            for lid, c in counts.items()}


def _old_bundle(chapter: str, groups: Mapping[str, Sequence[VerseGroup]],
                ms_words: Mapping[str, Mapping[str, list[OldWord]]], ctx: BuildContext,
                canon: Sequence[str]) -> dict:
    manuscripts = {}
    linked: set[str] = set()
    for ms, ms_groups in groups.items():
        records = []
        for g in ms_groups:
            words = [w for label in g.src for w in ms_words[ms].get(label, ())]
            if words:
                records.append({"refs": list(g.canon), "src": list(g.src),
                                "w": bundles.spaced([bundles.old_word(w) for w in words])})
                linked.update(w.token.greek_id for w in words if w.token.greek_id)
        manuscripts[ms] = records
    body = {"chapter": chapter, "manuscripts": manuscripts,
            "primary": {r: ctx.primary[r] for r in canon if r in ctx.primary}}
    greek = {i: bundles.greek_word(ctx.greek[i]) for i in sorted(linked) if i in ctx.greek}
    return {**body, **({"greek": greek} if greek else {})}


def _link_record(u: LinkUnit) -> dict:
    record = {"refs": list(u.refs), "old": u.old, "pairs": [bundles.pair(p) for p in u.pairs]}
    tags = {word: bundles.tag(t) for word, t in u.tags.items()}
    hand = {"status": u.status, **({"checked": u.checked} if u.checked else {})} if u.status else {}
    return {**record, **({"tags": tags} if tags else {}), **hand}


def _public_texts(chapter: str, maps: Mapping[str, VerseMap],
                  ebible: Mapping[str, Mapping[str, str]],
                  greek_verses: Mapping[str, list[dict]]) -> dict[str, list[dict]]:
    book = chapter.split()[0]
    if book != "PS":
        texts = {}
        for name in GOSPEL_TRANSLATIONS:
            prefix = f"{chapter}."
            texts[name] = [{"refs": [ref], "src": [ref.split()[1].replace(".", ":")], "t": t}
                           for ref, t in ebible[name].items() if ref.startswith(prefix)]
        texts["grc"] = greek_verses[chapter]
        return texts

    def mapped(name: str) -> list[dict]:
        verses = ebible[name]
        return [{"refs": list(g.canon), "src": [s.replace(".", ":") for s in g.src],
                 "t": " ".join(verses[f"PS {s}"] for s in g.src)}
                for g in maps[name].groups[chapter] if g.src]

    return {**{name: mapped(name) for name in PSALTER_TRANSLATIONS}, "grc": mapped(PSALTER_GREEK)}


def _counts(ctx: BuildContext, old_index: SearchIndex,
            ponomar_words: Sequence[tuple[str, str]]) -> dict[str, int]:
    counts = {"chapters": len(ctx.chapters),
              "elis_words": sum(len(v.words) for verses in ctx.elis.values() for v in verses),
              "units": len(ctx.units), "lexicon": len(ctx.lexicon),
              "verses:gospels": sum(len(ctx.canon[c]) for c in ctx.chapters
                                    if not c.startswith("PS ")),
              "verses:psalter": sum(len(ctx.canon[c]) for c in ctx.chapters
                                    if c.startswith("PS ")),
              "search_keys:treebank": len(old_index.keys),
              "unaccented_greek": len(ctx.unaccented)}
    for ms in MANUSCRIPTS:
        counts[f"old_words:{ms}"] = len(ctx.tokens[ms])
        counts[f"greek_links:{ms}"] = sum(t.greek_id is not None for t in ctx.tokens[ms])
    counts["search_words:ponomar"] = len(ponomar_words)
    return counts

