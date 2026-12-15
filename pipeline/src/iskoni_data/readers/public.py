"""Readers for the public-domain texts: eBible VPL lines, the Patriarchal Text, RP2005 and Dodson."""
from __future__ import annotations

import csv
import io
import re
import unicodedata
import xml.etree.ElementTree as ET
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class PlainVerse:
    book: str
    chapter: int
    verse: int
    text: str
    suffix: str = ""     # the letter of a verse an edition adds after another: Psalm 115:4a


VPL_BOOKS = {"MAT": "MATT", "MAR": "MARK", "LUK": "LUKE", "JOH": "JOHN", "PSA": "PS"}
ANT_FILES = {"MATT": "MT", "MARK": "MR", "LUKE": "LU", "JOHN": "JOH"}
RP_FILES = {"MATT": "MAT", "MARK": "MAR", "LUKE": "LUK", "JOHN": "JOH"}

_VPL = re.compile(r"^(\S+) (\d+):(\d+)([a-z]?) (.*)$")
_ANT_MARKER = re.compile(r"(?<!\d)(\d+):(\d+)(?!\d)")
_SPACES = re.compile(r"\s+")
_TEI = "{http://www.crosswire.org/2008/TEIOSIS/namespace}"


def read_vpl(path: Path) -> list[PlainVerse]:
    """Verse-per-line text; the text is kept as is (KJV's [supplied] words included).

    Lines of other books are skipped; a line of one of these books that is not a verse is an
    error, so that no verse is dropped unseen. Brenton numbers two added verses 115:4a and
    144:13a; they keep their letter in `suffix`.
    """
    verses = []
    for number, line in enumerate(path.read_text("utf-8").splitlines(), start=1):
        if line.split(" ", 1)[0] not in VPL_BOOKS:
            continue
        m = _VPL.match(line)
        if not m:
            raise ValueError(f"{path.name} line {number}: not a verse line: {line[:60]!r}")
        verses.append(PlainVerse(VPL_BOOKS[m.group(1)], int(m.group(2)), int(m.group(3)),
                                 m.group(5), m.group(4)))
    return verses


def read_antoniades(text: str, book: str) -> list[PlainVerse]:
    """The Patriarchal Text: a verse marker "c:v" can stand anywhere, even inside a line."""
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    marks = list(_ANT_MARKER.finditer(text))
    verses = []
    for i, m in enumerate(marks):
        end = marks[i + 1].start() if i + 1 < len(marks) else len(text)
        body = _SPACES.sub(" ", text[m.end():end]).strip()
        verses.append(PlainVerse(book, int(m.group(1)), int(m.group(2)), body))
    return verses


def read_rp_csv(text: str, book: str) -> list[PlainVerse]:
    """RP2005 CSV (chapter, verse, text), with the paragraph marks "¶" removed."""
    return [PlainVerse(book, int(row["chapter"]), int(row["verse"]),
                       row["text"].replace("¶", "").strip())
            for row in csv.DictReader(io.StringIO(text.lstrip("﻿")))]


@dataclass(frozen=True)
class LexEntry:
    headword: str
    strongs: str
    brief: str


def read_dodson(path: Path) -> dict[str, LexEntry]:
    """Dodson's lexicon by NFC headword. Where entries share a headword, the first is keyed by
    it and the later ones by it and their place: βάτος (0942, a bush), βάτος#2 (0943, a bath)."""
    entries: dict[str, LexEntry] = {}
    for _, el in ET.iterparse(path, events=("end",)):
        if el.tag != f"{_TEI}entry":
            continue
        orth = el.find(f"{_TEI}orth")
        brief = el.find(f"{_TEI}def[@role='brief']")
        if orth is not None and brief is not None:
            headword = unicodedata.normalize("NFC", "".join(orth.itertext()).split(",")[0].strip())
            strongs = el.get("n", "").partition("|")[2].strip()
            text = _SPACES.sub(" ", "".join(brief.itertext())).strip()
            key, n = headword, 1
            while key in entries:
                n += 1
                key = f"{headword}#{n}"
            entries[key] = LexEntry(headword, strongs, text)
        el.clear()
    return entries


def greek_lookup_key(lemma: str) -> str:
    """A treebank Greek lemma as a lexicon key, in NFC: a first homograph's number is dropped
    (εἰμί#1 -> εἰμί), and a later one keeps it, as it is another word (δέω#2, "I beg", is not
    δέω, "I bind")."""
    word, _, n = unicodedata.normalize("NFC", lemma.strip()).partition("#")
    return f"{word}#{n}" if n not in ("", "1") else word
