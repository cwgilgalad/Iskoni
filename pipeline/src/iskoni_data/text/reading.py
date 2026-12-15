"""Reading spelling: the manuscript text with abbreviations written out, made easy to read.

The reading form evens out what only the scribe's hand distinguishes: ꙇ and і are written и,
ꙙ (closed little yus) is written ѧ, ѣ standing for ja is written ꙗ, and the marks are dropped.
ⱕ, the Glagolitic letter the Suprasliensis edition writes for ѧ, comes in only with spellings
borrowed from it, and is written ѧ. The manuscript form stays the record; the reading form is
what the learner reads and what words are compared by.
"""
from __future__ import annotations

import unicodedata

from iskoni_data.text.abbrev import NUMERAL_POS, PUBLIC, AbbrevTable, is_abbreviated

_ONE_LETTER_PER_SOUND = str.maketrans({"ꙇ": "и", "і": "и", "ї": "и", "Ꙇ": "И", "І": "И", "Ї": "И",
                                        "ꙙ": "ѧ", "Ꙙ": "Ѧ", "ⱕ": "ѧ", "Ⱕ": "Ѧ"})
_BEFORE_JA = set("аеєиіїꙇоѡѻꙋуюꙗѧѩѫѭъьꙑѣ")   # after these, ѣ stands for ja
SOFTNESS = "҄"
# Reading forms the public app shows: the scribe's own word evened out, a numeral, an
# abbreviation left as written, and expansions that are reviewed
_SHOWN_AS_READ = frozenset({"plain", "numeral", "none"}) | PUBLIC


def _is_mark(c: str) -> bool:
    n = ord(c)
    return 0x0300 <= n <= 0x036F or 0x0483 <= n <= 0x0489 or 0xA66F <= n <= 0xA67D


def _match_case(word: str, model: str) -> str:
    return word[:1].upper() + word[1:] if model[:1].isupper() else word


def _ja_for_yat(word: str) -> str:
    out: list[str] = []
    previous = ""          # the previous letter, marks skipped
    softened = False       # whether the previous letter carries the softness hook
    for c in word:
        if _is_mark(c):
            softened = softened or c == SOFTNESS
            out.append(c)
            continue
        if c in "ѣѢ" and (not previous or previous.lower() in _BEFORE_JA or softened):
            c = "ꙗ" if c == "ѣ" else "Ꙗ"
        out.append(c)
        previous, softened = c, False
    return "".join(out)


def reading_form(form: str, table: AbbrevTable, pos: str = "", lemma: str = "",
                 morph: str = "") -> tuple[str, str]:
    """(reading form, status); status is plain, numeral, none or the expansion's status.

    An abbreviation is written out by the row for the word's own dictionary word and grammar
    (lemma, morph), or else by the row for its spelling that names no word.
    """
    row = table.lookup(form, lemma, morph)
    if row is not None and row.status == "exception":
        return row.expansion, "exception"
    status = "plain"
    word = unicodedata.normalize("NFC", form)
    if is_abbreviated(word):
        if pos in NUMERAL_POS:
            return form, "numeral"
        if row is None:
            return form, "none"
        word, status = _match_case(row.expansion, word), row.status
    word = _ja_for_yat(word.translate(_ONE_LETTER_PER_SOUND))
    word = "".join(c for c in unicodedata.normalize("NFD", word) if not _is_mark(c))
    return unicodedata.normalize("NFC", word), status


def shown_reading(ms: str, rd: str, rs: str | None) -> str:
    """The spelling the public app shows for an old word in reading spelling: its reading form,
    unless that writes out an abbreviation by a rule or a draft. Drafts never appear in the
    public app, so those words show as the manuscript writes them.

    `rs` is absent when the bundles leave it out, which they do for "plain".
    """
    return rd if rs is None or rs in _SHOWN_AS_READ else ms


def expand_todays(form: str, table: AbbrevTable) -> tuple[str | None, str]:
    """(written-out form or None, status) for a word of today's text; accents are kept."""
    if not is_abbreviated(form):
        return None, "plain"
    row = table.lookup(form)
    if row is None:
        return None, "none"
    return row.expansion, row.status
