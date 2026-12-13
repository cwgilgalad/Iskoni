"""Verse references, word IDs for today's text, and Psalm numbering."""
from __future__ import annotations

import re
from dataclasses import dataclass

# Book code -> Ponomar file stem in cu/bible/elis/.
BOOKS: dict[str, str] = {"MATT": "Mt", "MARK": "Mk", "LUKE": "Lk", "JOHN": "Jn", "PS": "Psalm"}

_REF = re.compile(r"^([A-Z]+) (\d+)\.(\d+)$")
_GOSPEL = re.compile(r"^(MATT|MARK|LUKE|JOHN) (\d+)\.(\d+)$")
_PSALM = re.compile(r"^(\d+)\.(\d+)$")


@dataclass(frozen=True, order=True)
class Ref:
    book: str
    chapter: int
    verse: int

    @classmethod
    def parse(cls, s: str) -> Ref:
        m = _REF.match(s.strip())
        if not m:
            raise ValueError(f"not a verse reference: {s!r}")
        return cls(m.group(1), int(m.group(2)), int(m.group(3)))

    def __str__(self) -> str:
        return f"{self.book} {self.chapter}.{self.verse}"

    @property
    def chapter_key(self) -> str:
        return f"{self.book} {self.chapter}"


def treebank_ref(citation_part: str, source_id: str) -> Ref | None:
    """The verse of a treebank token's citation-part, or None when it names no verse."""
    s = citation_part.replace("﻿", "").strip()
    m = _GOSPEL.match(s)
    if m:
        return Ref(m.group(1), int(m.group(2)), int(m.group(3)))
    if source_id == "psal-sin":
        m = _PSALM.match(s)
        if m:
            return Ref("PS", int(m.group(1)), int(m.group(2)))
    return None


_BOOK_INDEX = {book: i for i, book in enumerate(BOOKS)}


def canonical_order(ref: str) -> tuple[int, int, int]:
    """A sort key for references: the Gospels in order, then the Psalms; numbers by value."""
    r = Ref.parse(ref)
    return _BOOK_INDEX[r.book], r.chapter, r.verse


def todays_word_id(book: str, chapter: int, verse: int, position: int) -> str:
    """A word of today's text, in Ponomar's own verse numbering: "MATT.6.9:5"."""
    return f"{book}.{chapter}.{verse}:{position}"


def todays_word_order(word_id: str) -> tuple[int, int, int, int]:
    """A sort key for today's word ids: the Gospels in order, then the Psalms; numbers by value."""
    book, chapter, rest = word_id.split(".")
    verse, position = rest.split(":")
    return _BOOK_INDEX[book], int(chapter), int(verse), int(position)


def lxx_to_hebrew(psalm: int) -> str | None:
    """The Hebrew (and English) number of a Greek and Slavonic psalm number."""
    if 1 <= psalm <= 8 or 148 <= psalm <= 150:
        return str(psalm)
    if psalm == 9:
        return "9–10"
    if 10 <= psalm <= 112 or 116 <= psalm <= 145:
        return str(psalm + 1)
    if psalm == 113:
        return "114–115"
    if psalm in (114, 115):
        return "116"
    if psalm in (146, 147):
        return "147"
    return None
