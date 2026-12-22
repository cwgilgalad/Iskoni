"""Verse maps: every text's verses lined up with its collection's canonical numbering.

Gospels: the numbering the Elizabeth Bible, the King James Version, the World English Bible
and the Patriarchal Text share. Codex Marianus and Codex Zographensis are mapped to it by how
alike their Slavonic is to the Elizabeth Bible's, with a bonus where the verse numbers agree.

Psalter: the Septuagint numbering of the Sinai Psalter, and Brenton's for the verses the Sinai
Psalter lacks (Psalm 1, 67:20-36 and 144:18), so that every verse of the other Psalters has a
number and the missing ones show as gaps. Ponomar is mapped by how alike its Slavonic is (no number bonus: its
titles are verse 0), Brenton by verse length with the bonus, Brenton's Greek takes Brenton's
map, and LXX2012 is mapped to Brenton by shared English words, then through Brenton's map.

`iskoni-data maps --write` generates the maps, a person checks them, and they are committed
under data-src/public/maps/. The build only reads them. A chapter listed as checked is never
generated again.
"""
from __future__ import annotations

import functools
import itertools
import json
import re
from collections import Counter
from collections.abc import Callable, Hashable, Iterable, Sequence
from dataclasses import dataclass, field
from pathlib import Path

from iskoni_data.align.dp import align
from iskoni_data.refs import Ref
from iskoni_data.text.fold import fold

VERSE_MOVES = ((1, 1), (1, 0), (0, 1), (2, 1), (1, 2), (3, 1), (1, 3))
SKIP, MERGE, NUMBER_BONUS = 0.6, 0.1, 0.25
EDGE_SLACK = 2        # canonical verses a manuscript chapter may run past its own numbers
BOOK_ORDER = ("MATT", "MARK", "LUKE", "JOHN", "PS")
MAPS = {"gospels": ("marianus", "zogr"), "psalter": ("ponomar", "brenton", "grcbrent", "lxx2012")}
GOSPEL_TEXTS = {"marianus": "proiel/marianus.xml", "zogr": "torot/zogr.xml"}
PSALTER_TEXT = "torot/psal-sin.xml"
PSALM_1 = "PS 1"
# Verses the Sinai Psalter lacks; the canon takes Brenton's numbers for them (None: all of them).
SINAI_LACKS: dict[str, range | None] = {PSALM_1: None, "PS 67": range(20, 37),
                                        "PS 144": range(18, 19)}
# eBible's LXX2012 divides Psalms 113-115 as the Hebrew does: its 114 is Brenton's 113.9-26 and
# its 115 holds Brenton's 114 and 115. Those verses keep their own labels and are read into
# Brenton's psalm, so that they are mapped against the verses they translate.
PLACED_VERSES = {"lxx2012": {**{(114, v): 113 for v in range(1, 19)},
                             **{(115, v): 114 for v in range(1, 10)}}}

Item = tuple[str, str]                               # (verse label, text)
Score = Callable[[Sequence[str], Sequence[str]], float]


@dataclass(frozen=True)
class VerseGroup:
    canon: tuple[str, ...]      # canonical references: ("PS 50.1", "PS 50.2")
    src: tuple[str, ...]        # the source's own verse labels: ("50.0",)


# --- Scores -----------------------------------------------------------------------------

@functools.lru_cache(maxsize=8192)
def _trigrams(texts: tuple[str, ...]) -> Counter[str]:
    words = [key for text in texts for key in map(fold, text.split()) if key]
    if not words:
        return Counter()
    padded = "  " + " ".join(words) + "  "
    return Counter(padded[i:i + 3] for i in range(len(padded) - 2))


def _dice(x: Counter[str], y: Counter[str]) -> float:
    total = x.total() + y.total()
    return 2 * (x & y).total() / total if total else 0.0


def slavonic_score(a: Sequence[str], b: Sequence[str]) -> float:
    """Dice on the character trigrams of the folded words."""
    return _dice(_trigrams(tuple(a)), _trigrams(tuple(b)))


def length_score(a: Sequence[str], b: Sequence[str], ratio: float) -> float:
    """How alike the letter counts are, a's scaled by ratio (b's letters per letter of a's)."""
    la = ratio * sum(c.isalpha() for text in a for c in text)
    lb = sum(c.isalpha() for text in b for c in text)
    return min(la, lb) / max(la, lb) if la and lb else 0.0


_ENGLISH_WORD = re.compile(r"[a-z]+")


def english_score(a: Sequence[str], b: Sequence[str]) -> float:
    """Dice on the lower-case words."""
    def words(texts: Sequence[str]) -> Counter[str]:
        return Counter(w for text in texts for w in _ENGLISH_WORD.findall(text.lower()))
    return _dice(words(a), words(b))


# --- Mapping ----------------------------------------------------------------------------

_VERSE_NUMBER = re.compile(r"\d+")


def verse_number(label: str) -> int:
    """The verse of "JOHN 1.52", "50.0" or Brenton's lettered "115.4a"."""
    match = _VERSE_NUMBER.match(label.rsplit(".", 1)[1])
    if not match:
        raise ValueError(f"not a verse label: {label!r}")
    return int(match.group())


def map_chapter(canon: Sequence[Item], src: Sequence[Item], score: Score,
                number_bonus: bool) -> list[VerseGroup]:
    """Group a chapter's source verses with its canonical verses; every verse lands once."""
    def group_score(ra: range, rb: range) -> float:
        s = score([canon[i][1] for i in ra], [src[j][1] for j in rb])
        if (number_bonus and len(ra) == len(rb) == 1
                and verse_number(canon[ra[0]][0]) == verse_number(src[rb[0]][0])):
            s = min(1.0, s + NUMBER_BONUS)
        return s

    return [VerseGroup(tuple(canon[i][0] for i in ga), tuple(src[j][0] for j in gb))
            for ga, gb in align(len(canon), len(src), group_score, VERSE_MOVES, SKIP, MERGE)]



def map_manuscript_chapter(canon: Sequence[Item], src: Sequence[Item],
                           score: Score) -> list[VerseGroup]:
    """Map a Gospel manuscript's chapter, which may begin or end anywhere in the chapter.

    The manuscript covers the canonical verses between its first and last verse numbers, but
    its numbering can run behind: Marianus numbers Luke 17:37 as 17.36. So the canonical
    verses a little past either end are offered too, and kept only if a manuscript verse
    lands on them.
    """
    first, last = verse_number(src[0][0]), verse_number(src[-1][0])
    offered = [item for item in canon
               if first - EDGE_SLACK <= verse_number(item[0]) <= last + EDGE_SLACK]
    groups = map_chapter(offered, src, score, number_bonus=True)

    def outside(g: VerseGroup) -> bool:
        return not g.src and not any(first <= verse_number(c) <= last for c in g.canon)

    while groups and outside(groups[0]):
        groups.pop(0)
    while groups and outside(groups[-1]):
        groups.pop()
    return groups

class _Joiner:
    """Union-find: which nodes are joined, directly or through others."""

    def __init__(self) -> None:
        self.parent: dict[Hashable, Hashable] = {}

    def find(self, node: Hashable) -> Hashable:
        self.parent.setdefault(node, node)
        while self.parent[node] != node:
            self.parent[node] = self.parent[self.parent[node]]
            node = self.parent[node]
        return node

    def join(self, nodes: Sequence[Hashable]) -> None:
        for node in nodes[1:]:
            self.parent[self.find(node)] = self.find(nodes[0])
        if nodes:
            self.find(nodes[0])


def compose(src_to_mid: list[VerseGroup], mid_to_canon: list[VerseGroup]) -> list[VerseGroup]:
    """A source's map to a middle text, carried through the middle text's map."""
    joiner = _Joiner()
    canon_at: dict[str, int] = {}
    src_at: dict[str, int] = {}
    for g in mid_to_canon:
        canon_at.update((c, len(canon_at)) for c in g.canon if c not in canon_at)
        joiner.join([("canon", c) for c in g.canon] + [("mid", m) for m in g.src])
    for g in src_to_mid:
        src_at.update((s, len(src_at)) for s in g.src if s not in src_at)
        joiner.join([("mid", m) for m in g.canon] + [("src", s) for s in g.src])
    parts: dict[Hashable, tuple[list[str], list[str]]] = {}
    for node in list(joiner.parent):
        kind, label = node
        if kind != "mid":
            parts.setdefault(joiner.find(node), ([], []))[kind == "src"].append(label)
    groups = [VerseGroup(tuple(sorted(c, key=canon_at.__getitem__)),
                         tuple(sorted(s, key=src_at.__getitem__))) for c, s in parts.values()]
    placed = sorted((g for g in groups if g.canon), key=lambda g: canon_at[g.canon[0]])
    loose = sorted((g for g in groups if not g.canon), key=lambda g: src_at[g.src[0]])
    out: list[VerseGroup] = []
    for g in placed:
        while loose and g.src and src_at[loose[0].src[0]] < src_at[g.src[0]]:
            out.append(loose.pop(0))
        out.append(g)
    return out + loose


def merge_ref_groups(*group_lists: Iterable[tuple[str, ...]]) -> list[tuple[str, ...]]:
    """Canonical groups from several maps, joined wherever they share a verse."""
    joiner = _Joiner()
    for groups in group_lists:
        for group in groups:
            joiner.join(list(group))
    parts: dict[Hashable, list[str]] = {}
    for ref in list(joiner.parent):
        parts.setdefault(joiner.find(ref), []).append(ref)
    merged = [tuple(sorted(refs, key=Ref.parse)) for refs in parts.values()]
    return sorted(merged, key=lambda g: Ref.parse(g[0]))


def check_complete(groups: list[VerseGroup], canon: Iterable[str],
                   src: Iterable[str]) -> list[str]:
    """What is wrong with a chapter's groups; [] when every verse is placed once, in order."""
    canon, src = list(canon), list(src)
    in_canon = Counter(c for g in groups for c in g.canon)
    in_src = Counter(s for g in groups for s in g.src)
    known = set(src)
    problems = [f"canonical verse {c} is in {n} groups" for c, n in in_canon.items() if n > 1]
    problems += [f"source verse {s} is in {n} groups" for s, n in in_src.items() if n > 1]
    problems += [f"source verse {s} is in no group" for s in src if s not in in_src]
    problems += [f"source verse {s} is not in the source" for s in in_src if s not in known]
    problems += [f"canonical verse {c} is in no group" for c in canon if c not in in_canon]
    problems += [f"group {i} is empty" for i, g in enumerate(groups) if not g.canon and not g.src]
    for side, labels in (("source", src), ("canonical", canon)):
        at = {label: i for i, label in enumerate(labels)}
        seq = [at[x] for g in groups for x in (g.src if side == "source" else g.canon) if x in at]
        if any(x > y for x, y in itertools.pairwise(seq)):
            problems.append(f"{side} verses are out of order")
    return problems


# --- Sources ----------------------------------------------------------------------------

def _pins(repo: Path) -> tuple[dict, dict]:
    from iskoni_data.sources import load_pins
    return load_pins(repo / "sources.toml")


def _git_root(repo: Path, cache: Path, name: str) -> Path:
    from iskoni_data.sources import source_root
    return source_root(_pins(repo)[0][name], cache)


def _ebible(repo: Path, name: str) -> list:
    from iskoni_data.readers.public import read_vpl
    return read_vpl(repo / _pins(repo)[1][name].file)


def _by_chapter(rows: Iterable[tuple[str, str, str]]) -> dict[str, list[Item]]:
    chapters: dict[str, list[Item]] = {}
    for chapter, label, text in rows:
        chapters.setdefault(chapter, []).append((label, text))
    return chapters


def _elis(repo: Path, cache: Path, book: str) -> list:
    from iskoni_data.readers.elis import read_elis
    from iskoni_data.refs import BOOKS
    from iskoni_data.sources import ELIS_DIR
    path = _git_root(repo, cache, "ponomar") / ELIS_DIR / f"{BOOKS[book]}.text"
    return read_elis(path.read_text("utf-8"), book)


def _todays_rows(repo: Path, cache: Path, book: str, canonical: bool):
    from iskoni_data.text.abbrev import AbbrevTable
    from iskoni_data.text.reading import reading_form
    table = AbbrevTable.load(repo / "data-src/ponomar/abbreviations.tsv")
    for v in _elis(repo, cache, book):
        text = " ".join(reading_form(w.form, table)[0] for w in v.words)
        label = f"{book} {v.label}" if canonical else v.label
        yield f"{book} {v.chapter}", label, text


def _old_rows(repo: Path, cache: Path, file: str, book_in_label: bool):
    from iskoni_data.readers.treebank import load_corrections, read_treebank
    from iskoni_data.text.abbrev import AbbrevTable
    from iskoni_data.text.reading import reading_form
    table = AbbrevTable.load(repo / "data-src/treebank/abbreviations.tsv")
    corrections = load_corrections(repo / "data-src/treebank/corrections.json")
    verses: dict[Ref, list[str]] = {}
    for t in read_treebank(_git_root(repo, cache, "treebank") / file, corrections):
        verses.setdefault(t.ref, []).append(reading_form(t.form, table, t.pos, t.lemma, t.morph)[0])
    for ref, words in verses.items():
        label = str(ref) if book_in_label else f"{ref.chapter}.{ref.verse}"
        yield ref.chapter_key, label, " ".join(words)


def _vpl_rows(repo: Path, name: str, canonical: bool):
    placed = PLACED_VERSES.get(name, {})
    for v in _ebible(repo, name):
        if v.book != "PS":
            continue
        chapter = f"PS {placed.get((v.chapter, v.verse), v.chapter)}"
        label = f"{v.chapter}.{v.verse}{v.suffix}"
        yield chapter, f"PS {label}" if canonical else label, v.text


@functools.cache
def load_chapters(collection: str, source: str, repo: Path, cache: Path) -> dict[str, list[Item]]:
    """chapter -> [(label, text)] of a mapped source, or of the canon when source is "canon".

    Canonical labels are references ("PS 50.1"); a source's labels are its own numbering:
    "JOHN 1.52" for the Gospel manuscripts, "50.0" for the Psalters. Slavonic text is given in
    its reading spelling, abbreviations written out, so that texts can be compared.
    """
    if collection == "gospels" and source == "canon":
        return _by_chapter(row for book in BOOK_ORDER[:4]
                           for row in _todays_rows(repo, cache, book, canonical=True))
    if collection == "gospels" and source in GOSPEL_TEXTS:
        return _by_chapter(_old_rows(repo, cache, GOSPEL_TEXTS[source], book_in_label=True))
    if collection == "psalter" and source == "canon":
        sinai = [(chapter, f"PS {label}", text) for chapter, label, text
                 in _old_rows(repo, cache, PSALTER_TEXT, book_in_label=False)]
        return _with_lacking_verses(_by_chapter(sinai), _vpl_rows(repo, "brenton", canonical=True))
    if collection == "psalter" and source == "ponomar":
        return _by_chapter(_todays_rows(repo, cache, "PS", canonical=False))
    if collection == "psalter" and source in ("brenton", "grcbrent", "lxx2012"):
        return _by_chapter(_vpl_rows(repo, source, canonical=False))
    raise ValueError(f"no verse map source {collection}/{source}")


def _with_lacking_verses(chapters: dict[str, list[Item]],
                         brenton: Iterable[tuple[str, str, str]]) -> dict[str, list[Item]]:
    """The Sinai Psalter's chapters, with Brenton's verses for those it lacks put in verse
    order; a psalm it lacks altogether comes first, as Psalm 1 does."""
    out = {chapter: list(items) for chapter, items in chapters.items()}
    lacking: dict[str, list[Item]] = {}
    for chapter, label, text in brenton:
        verses = SINAI_LACKS.get(chapter, ())
        if verses is None or verse_number(label) in verses:
            lacking.setdefault(chapter, []).append((label, text))
    for chapter, items in lacking.items():
        if chapter not in out:
            out = {chapter: items, **out}
            continue
        for label, text in items:
            here = out[chapter]
            at = next((i for i, (other, _) in enumerate(here)
                       if verse_number(other) > verse_number(label)), len(here))
            here.insert(at, (label, text))
    return out


def verse_labels(collection: str, source: str, chapter: str, repo: Path,
                 cache: Path) -> tuple[list[str], list[str]]:
    """(canonical verses the source should cover in the chapter, the source's verse labels).

    The Psalters are complete, so they cover every canonical verse of a psalm. A Gospel
    manuscript covers the canonical verses between its first and last verse numbers in the
    chapter; where it lacks some of those, its map gives them a group of their own.
    """
    src = [label for label, _ in load_chapters(collection, source, repo, cache).get(chapter, ())]
    canon = [label for label, _ in load_chapters(collection, "canon", repo, cache).get(chapter, ())]
    if collection == "gospels" and src:
        first, last = verse_number(src[0]), verse_number(src[-1])
        canon = [c for c in canon if first <= verse_number(c) <= last]
    return canon, src


# --- Map files --------------------------------------------------------------------------

def chapter_order(chapter: str) -> tuple[int, int]:
    book, number = chapter.rsplit(" ", 1)
    return BOOK_ORDER.index(book), int(number)


@dataclass
class VerseMap:
    source: str
    collection: str
    groups: dict[str, list[VerseGroup]] = field(default_factory=dict)   # by chapter: "PS 50"
    checked: set[str] = field(default_factory=set)

    @classmethod
    def load(cls, path: Path) -> VerseMap:
        data = json.loads(path.read_text("utf-8"))
        groups = {chapter: [VerseGroup(tuple(g["canon"]), tuple(g["src"])) for g in rows]
                  for chapter, rows in data["chapters"].items()}
        checked = set(data["checked"])
        if checked - set(groups):
            raise ValueError(f"{path}: checked chapters that have no groups: "
                             f"{sorted(checked - set(groups))}")
        return cls(data["source"], data["collection"], groups, checked)

    def save(self, path: Path) -> None:
        """One group per line, so a person can correct a group by hand."""
        def dump(value: object) -> str:
            return json.dumps(value, ensure_ascii=False)

        chapters = sorted(self.groups, key=chapter_order)
        lines = ["{", f'  "source": {dump(self.source)},',
                 f'  "collection": {dump(self.collection)},',
                 f'  "checked": {dump(sorted(self.checked, key=chapter_order))},',
                 '  "chapters": {']
        for n, chapter in enumerate(chapters):
            lines.append(f"    {dump(chapter)}: [")
            lines.append(",\n".join(f'      {dump({"canon": list(g.canon), "src": list(g.src)})}'
                                    for g in self.groups[chapter]))
            lines.append("    ]" + ("," if n + 1 < len(chapters) else ""))
        lines += ["  }", "}"]
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text("\n".join(lines) + "\n", "utf-8", newline="\n")


# --- Generating the maps ----------------------------------------------------------------

def _letters(chapters: dict[str, list[Item]], skip: str | None = None) -> int:
    return sum(c.isalpha() for chapter, items in chapters.items() if chapter != skip
               for _, text in items for c in text)


def check_gospel_numbering(repo: Path, cache: Path) -> int:
    """The Elizabeth Bible, KJV, WEB and the Patriarchal Text number the Gospels alike."""
    from iskoni_data.readers.public import ANT_FILES, read_antoniades
    elis = {label for items in load_chapters("gospels", "canon", repo, cache).values()
            for label, _ in items}
    numberings = {name: {f"{v.book} {v.chapter}.{v.verse}{v.suffix}" for v in _ebible(repo, name)
                         if v.book != "PS"} for name in ("kjv", "web")}
    ant = _git_root(repo, cache, "antoniades")
    numberings["the Patriarchal Text"] = {
        f"{v.book} {v.chapter}.{v.verse}" for book, file in ANT_FILES.items()
        for v in read_antoniades((ant / f"textonly/unicode/{file}.txt").read_text("utf-8"), book)}
    for name, verses in numberings.items():
        if verses != elis:
            raise ValueError(f"{name} and the Elizabeth Bible number the Gospels differently: "
                             f"only in {name} {sorted(verses - elis)[:5]}, "
                             f"only in the Elizabeth Bible {sorted(elis - verses)[:5]}")
    return len(elis)


def build_maps(repo: Path, cache: Path, old: dict[str, VerseMap]) -> list[VerseMap]:
    """Every verse map, keeping the chapters that old maps (by source) mark as checked."""
    def chapters(collection: str, source: str) -> dict[str, list[Item]]:
        return load_chapters(collection, source, repo, cache)

    def generate(name: str, collection: str, sources: dict[str, list[Item]],
                 make: Callable[[str, list[Item]], list[VerseGroup]]) -> VerseMap:
        previous = old.get(name)
        checked = {c for c in previous.checked if c in sources} if previous else set()
        return VerseMap(name, collection,
                        {chapter: (previous.groups[chapter] if chapter in checked
                                   else make(chapter, src)) for chapter, src in sources.items()},
                        checked)

    check_gospel_numbering(repo, cache)
    gospels = chapters("gospels", "canon")

    def gospel_map(name: str) -> Callable[[str, list[Item]], list[VerseGroup]]:
        def make(chapter: str, src: list[Item]) -> list[VerseGroup]:
            return map_manuscript_chapter(gospels[chapter], src, slavonic_score)
        return make

    maps = [generate(name, "gospels", chapters("gospels", name), gospel_map(name))
            for name in MAPS["gospels"]]

    psalter = chapters("psalter", "canon")
    brenton_src = chapters("psalter", "brenton")
    ponomar_src = chapters("psalter", "ponomar")
    brenton_ratio = _letters(brenton_src, PSALM_1) / _letters(psalter, PSALM_1)
    ponomar_ratio = _letters(ponomar_src) / _letters(brenton_src)

    def ponomar(chapter: str, src: list[Item]) -> list[VerseGroup]:
        if chapter == PSALM_1:
            return map_chapter(psalter[chapter], src,
                               functools.partial(length_score, ratio=ponomar_ratio), False)
        return map_chapter(psalter[chapter], src, slavonic_score, number_bonus=False)

    def brenton(chapter: str, src: list[Item]) -> list[VerseGroup]:
        if chapter == PSALM_1:
            return [VerseGroup((f"PS {label}",), (label,)) for label, _ in src]
        return map_chapter(psalter[chapter], src,
                           functools.partial(length_score, ratio=brenton_ratio), True)

    brenton_map = generate("brenton", "psalter", brenton_src, brenton)
    grc_src = chapters("psalter", "grcbrent")
    numbering = {c: [label for label, _ in items] for c, items in brenton_src.items()}
    if {c: [label for label, _ in items] for c, items in grc_src.items()} != numbering:
        raise ValueError("Brenton's Greek and English Psalters number their verses differently")
    grc_map = VerseMap("grcbrent", "psalter", dict(brenton_map.groups), set(brenton_map.checked))

    def lxx2012(chapter: str, src: list[Item]) -> list[VerseGroup]:
        to_brenton = map_chapter(brenton_src[chapter], src, english_score, number_bonus=False)
        return compose(to_brenton, brenton_map.groups[chapter])

    maps.append(generate("ponomar", "psalter", ponomar_src, ponomar))
    maps += [brenton_map, grc_map,
             generate("lxx2012", "psalter", chapters("psalter", "lxx2012"), lxx2012)]
    return maps


def _cut(texts: Iterable[str], limit: int = 80) -> str:
    text = " ".join(texts)
    return text if len(text) <= limit else text[:limit - 1] + "…"


def is_plain(group: VerseGroup) -> bool:
    """One verse to one verse, with the same number."""
    return (len(group.canon) == len(group.src) == 1
            and verse_number(group.canon[0]) == verse_number(group.src[0]))


def write_report(maps: list[VerseMap], repo: Path, cache: Path, path: Path) -> int:
    """List every group that is not plain, with both sides' text; returns how many."""
    lines = ["# Verse maps to check", "",
             ("Every group that is not one verse to one verse with the same number. "
              "Texts are cut to 80 characters."), ""]
    listed = 0
    for vm in maps:
        canon = {label: text for items in load_chapters(vm.collection, "canon", repo, cache).values()
                 for label, text in items}
        src = {label: text for items in load_chapters(vm.collection, vm.source, repo, cache).values()
               for label, text in items}
        lines += [f"## {vm.collection}/{vm.source}", ""]
        for chapter in sorted(vm.groups, key=chapter_order):
            odd = [g for g in vm.groups[chapter] if not is_plain(g)]
            if not odd:
                continue
            lines += [f"### {chapter}{' (checked)' if chapter in vm.checked else ''}", ""]
            for g in odd:
                lines += [f"- {', '.join(g.canon) or '—'} ← {', '.join(g.src) or '—'}",
                          f"  - canonical: {_cut(canon[c] for c in g.canon) or '—'}",
                          f"  - source: {_cut(src[s] for s in g.src) or '—'}"]
            listed += len(odd)
            lines.append("")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("\n".join(lines), "utf-8", newline="\n")
    return listed
