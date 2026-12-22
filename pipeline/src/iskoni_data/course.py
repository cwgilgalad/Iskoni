"""The course: its outline, read from content/course/outline.json, and the words each chapter
teaches, worked out from its readings and written to data/treebank/course.json.

A chapter teaches the words of its readings that no earlier chapter taught, most common first,
at most 30 of them, leaving out names. From chapter 3 on, a chapter with fewer is filled to 30
with the most common words not yet taught.
"""
from __future__ import annotations

import json
from collections.abc import Callable, Collection, Mapping, Sequence
from dataclasses import dataclass
from pathlib import Path
from typing import NamedTuple

from iskoni_data.align.versemap import VerseGroup
from iskoni_data.align.words import OldWord
from iskoni_data.bundles import SCHEMAS, BundleWriter
from iskoni_data.ids import lemma_id
from iskoni_data.lexicon import LexiconEntry

OUTLINE = Path("content/course/outline.json")      # under the repository root
LIMIT = 30                                         # words a chapter teaches at most
FILL_FROM = 3                                      # the first chapter filled to LIMIT
NAME = "Ne"                                        # the part of speech of names


class Reading(NamedTuple):
    """A passage of one manuscript: verses start to end of a chapter, or all of it."""
    chapter: str                 # "MATT 6"
    start: int | None            # None, with end, for the whole chapter
    end: int | None
    ms: str                      # "zogr"

    def __str__(self) -> str:
        if self.start is None:
            where = self.chapter
        elif self.start == self.end:
            where = f"{self.chapter}:{self.start}"
        else:
            where = f"{self.chapter}:{self.start}–{self.end}"
        return f"{where} in {self.ms}"


@dataclass(frozen=True)
class OutlineChapter:
    n: int
    readings: tuple[Reading, ...]


@dataclass(frozen=True)
class Outline:
    open: int                                # chapters 1 to this one are open to learners
    chapters: tuple[OutlineChapter, ...]


def load_outline(repo: Path) -> Outline:
    """The outline, its chapters in order, after checking the file against its schema."""
    body = json.loads((repo / OUTLINE).read_text("utf-8"))
    BundleWriter(repo, repo / SCHEMAS).validator("course-outline").validate(body)
    chapters = tuple(OutlineChapter(c["n"], tuple(Reading(r["chapter"], r.get("from"), r.get("to"),
                                                          r["ms"]) for r in c["readings"]))
                     for c in body["chapters"])
    if [c.n for c in chapters] != list(range(1, len(chapters) + 1)):
        raise ValueError(f"{OUTLINE}: the chapters aren't numbered 1 to {len(chapters)} in order")
    if body["open"] > len(chapters):
        raise ValueError(f"{OUTLINE}: open is {body['open']}, but there are {len(chapters)} chapters")
    return Outline(body["open"], chapters)


def _verse(ref: str) -> int:
    return int(ref.rsplit(".", 1)[1])


def reading_words(r: Reading, groups: Sequence[VerseGroup],
                  words_by_label: Mapping[str, Sequence[OldWord]],
                  canon: Sequence[str]) -> tuple[list[OldWord], list[str]]:
    """The reading's words in the manuscript's order, and the verses of it that have none.

    A verse group belongs to the reading when any of its canonical verses is in the range. A
    whole chapter is every canonical verse from 1 up, and verse 0 (a psalm's title) where the
    manuscript has it."""
    if r.start is None:
        wanted = [ref for ref in canon if _verse(ref) >= 1] or [r.chapter]

        def inside(ref: str) -> bool:
            return True
    else:
        start, end = r.start, r.start if r.end is None else r.end
        wanted = [f"{r.chapter}.{v}" for v in range(start, end + 1)]

        def inside(ref: str) -> bool:
            return start <= _verse(ref) <= end
    found: list[OldWord] = []
    have: set[str] = set()
    for g in groups:
        if not any(inside(ref) for ref in g.canon):
            continue
        group_words = [w for label in g.src for w in words_by_label.get(label, ())]
        found += group_words
        if group_words:
            have.update(g.canon)
    return found, [ref for ref in wanted if ref not in have]


def words_by_reading(chapters: Sequence[OutlineChapter],
                     read: Callable[[Reading], tuple[list[OldWord], list[str]]],
                     built: Collection[str] | None) -> dict[Reading, list[OldWord]]:
    """Each reading's words, for the readings of the chapters built (all of them when built is
    None). Raises ValueError naming every reading that has verses without words."""
    found: dict[Reading, list[OldWord]] = {}
    problems = []
    for c in chapters:
        for r in c.readings:
            if built is not None and r.chapter not in built:
                continue
            found[r], missing = read(r)
            if missing:
                problems.append(f"chapter {c.n}: {r} has no old words for {', '.join(missing)}")
    if problems:
        raise ValueError("course readings without old text:\n" + "\n".join(problems))
    return found


def course_words(chapters: Sequence[OutlineChapter],
                 words_of: Callable[[Reading], Sequence[OldWord]],
                 lexicon: Mapping[str, LexiconEntry]) -> dict[int, list[dict]]:
    """Chapter number -> the words it teaches: {"l", "c", "t"} for a word of its readings,
    naming the first word of it there, and {"l"} for a word that fills the chapter."""
    by_rank = sorted(lexicon.values(), key=lambda e: e.rank)
    taught: set[str] = set()
    out: dict[int, list[dict]] = {}
    for c in chapters:
        first: dict[str, tuple[str, str]] = {}       # lemma id -> (chapter key, token id)
        for r in c.readings:
            for w in words_of(r):
                t = w.token
                lid = lemma_id(t.lemma, t.pos)
                if t.pos != NAME and lid not in taught and lid not in first:
                    first[lid] = (r.chapter, t.id)
        chosen = sorted(first, key=lambda lid: lexicon[lid].rank)[:LIMIT]
        entries = [{"l": lid, "c": first[lid][0], "t": first[lid][1]} for lid in chosen]
        if c.n >= FILL_FROM:
            named = set(chosen)
            for e in by_rank:
                if len(entries) >= LIMIT:
                    break
                if e.pos != NAME and e.id not in taught and e.id not in named:
                    entries.append({"l": e.id})
        taught.update(e["l"] for e in entries)
        out[c.n] = entries
    return out
