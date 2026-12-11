"""Reader for the Elizabeth Bible text files of the Ponomar project (cu/bible/elis/*.text)."""
from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass

from iskoni_data.refs import todays_word_id


@dataclass(frozen=True)
class ElisWord:
    id: str
    form: str      # byte for byte as printed
    before: str
    after: str


@dataclass(frozen=True)
class ElisMarker:
    kind: str      # "zachalo" | "other"
    n: int | None
    text: str
    at: int        # index of the next word


@dataclass(frozen=True)
class ElisVariant:
    text: str      # contents of {…}
    at: int        # number of words before it


@dataclass(frozen=True)
class ElisVerse:
    book: str
    chapter: int
    verse: int
    label: str     # "6.9", "50.0"
    words: tuple[ElisWord, ...]
    markers: tuple[ElisMarker, ...]
    variants: tuple[ElisVariant, ...]


_CHAPTER = re.compile(r"^#(\d+)\s*$")
_VERSE = re.compile(r"^(\d+)\|(.*)$")
_SPECIAL = re.compile(
    r"(?P<zachalo>\*\*\((?P<ztext>(?:Зача́ло|Заⷱ҇)(?:\s*(?P<zn>\d+))?)\)\*\*)"
    r"|(?P<marker>\*\*\((?P<mtext>[^)]*)\)\*\*)"
    r"|(?P<variant>\{(?P<vtext>[^}]*)\})")


def _is_word_char(c: str) -> bool:
    return c in "[]" or unicodedata.category(c)[0] in "LM"


def _pieces(text: str) -> list[tuple[bool, str]]:
    """Split text into (is_word, run) pieces. A word holds at least one letter."""
    out: list[tuple[bool, str]] = []
    i = 0
    while i < len(text):
        inside = _is_word_char(text[i])
        j = i + 1
        while j < len(text) and _is_word_char(text[j]) == inside:
            j += 1
        run = text[i:j]
        out.append((inside and any(unicodedata.category(c)[0] == "L" for c in run), run))
        i = j
    return out


def _verse(book: str, chapter: int, verse: int, body: str) -> ElisVerse:
    words: list[list[str]] = []      # [form, before, after]
    lead = ""
    markers: list[ElisMarker] = []
    variants: list[ElisVariant] = []

    def add_text(text: str) -> None:
        nonlocal lead
        for is_word, run in _pieces(text):
            if is_word:
                words.append([run, "" if words else lead, ""])
                lead = ""
            elif words:
                words[-1][2] += run
            else:
                lead += run

    pos = 0
    for m in _SPECIAL.finditer(body):
        add_text(body[pos:m.start()])
        if m.group("zachalo"):
            n = int(m.group("zn")) if m.group("zn") else None     # three readings lack a number
            markers.append(ElisMarker("zachalo", n, m.group("ztext"), len(words)))
        elif m.group("marker"):
            markers.append(ElisMarker("other", None, m.group("mtext"), len(words)))
        else:
            variants.append(ElisVariant(m.group("vtext"), len(words)))
        pos = m.end()
    add_text(body[pos:])
    return ElisVerse(
        book, chapter, verse, f"{chapter}.{verse}",
        tuple(ElisWord(todays_word_id(book, chapter, verse, i), form, before, after)
              for i, (form, before, after) in enumerate(words, start=1)),
        tuple(markers), tuple(variants))


def read_elis(text: str, book: str) -> list[ElisVerse]:
    verses: list[ElisVerse] = []
    chapter: int | None = None
    for number, line in enumerate(text.splitlines(), start=1):
        if not line.strip() or line[0].isspace():
            continue      # an indented line is a note outside the text: Genesis ends with one
        m = _CHAPTER.match(line)
        if m:
            chapter = int(m.group(1))
            continue
        m = _VERSE.match(line)
        if m and chapter is not None:
            body = m.group(2)
            verses.append(_verse(book, chapter, int(m.group(1)),
                                 body.removeprefix(" ")))
            continue
        raise ValueError(f"{book} line {number}: not a chapter or verse line: {line[:60]!r}")
    return verses
