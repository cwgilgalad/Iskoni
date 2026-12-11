"""Accents for the Patriarchal Text, taken from the accented Robinson–Pierpont text (RP2005).

The free Patriarchal Text (Antoniades, 1904) has no accents or capitals. Its words are
aligned with RP2005's in the same verse, and matched words take RP2005's spelling. A word
RP2005's verse lacks takes the one accented spelling RP2005's Gospels have for it, if they
have exactly one; otherwise it stays as printed, unaccented, for a reviewer.

An accent on the last syllable follows the Patriarchal Text's own punctuation: acute before
a pause, grave before another word. Brackets and quotation marks are not pauses, and a word
at the end of a verse keeps RP2005's accent, since the sentence may run on.
"""
from __future__ import annotations

import difflib
import unicodedata
from collections import defaultdict
from collections.abc import Iterable
from dataclasses import dataclass

from iskoni_data.readers.public import PlainVerse

ELISION = "᾽’ʼ'"
ACUTE, GRAVE = "́", "̀"
_VOWELS = frozenset("αεηιουω")
_KEY_LETTERS = ("Ll", "Lu", "Lt", "Lo")
_INTERROGATIVES = frozenset({"τισ", "τι"})


@dataclass(frozen=True)
class GreekWord:
    before: str      # text before the word: only ever on a verse's first word
    text: str
    after: str       # spaces and punctuation up to the next word
    accented: bool


def greek_key(word: str) -> str:
    s = unicodedata.normalize("NFD", word).lower().replace("ς", "σ")
    return "".join(c for c in s if unicodedata.category(c) in _KEY_LETTERS)


def _is_word_char(c: str) -> bool:
    return unicodedata.category(c)[0] in "LM"


def _split(text: str) -> list[list[str]]:
    """[before, word, after] for each word: letters and marks, plus a following elision mark."""
    words: list[list[str]] = []
    gap_start = i = 0
    while i < len(text):
        if not _is_word_char(text[i]):
            i += 1
            continue
        j = i
        while j < len(text) and _is_word_char(text[j]):
            j += 1
        if j < len(text) and text[j] in ELISION:
            j += 1
        gap = text[gap_start:i]
        if words:
            words[-1][2] = gap
        words.append(["" if words else gap, text[i:j], ""])
        gap_start = i = j
    if words:
        words[-1][2] = text[gap_start:]
    return words


def _with_acute(form: str) -> str:
    return unicodedata.normalize("NFC", unicodedata.normalize("NFD", form).replace(GRAVE, ACUTE))


def _with_final_grave(form: str) -> str:
    """Turn an acute on the last syllable into a grave, as before another word.

    The interrogative τίς, τί keeps its acute everywhere."""
    if greek_key(form) in _INTERROGATIVES:
        return form
    s = unicodedata.normalize("NFD", form)
    at = s.rfind(ACUTE)
    if at < 0 or any(c.lower() in _VOWELS for c in s[at + 1:]):
        return form
    return unicodedata.normalize("NFC", s[:at] + GRAVE + s[at + 1:])


def _is_pause(gap: str) -> bool:
    """Punctuation that stops a grave: anything but brackets and quotation marks."""
    return any(unicodedata.category(c) in ("Pc", "Pd", "Po") for c in gap)


def build_accent_lexicon(rp: Iterable[PlainVerse]) -> dict[str, set[str]]:
    """greek_key -> every spelling of that word in RP2005, with graves turned to acutes."""
    lexicon: dict[str, set[str]] = defaultdict(set)
    for verse in rp:
        for _, word, _ in _split(verse.text):
            lexicon[greek_key(word)].add(_with_acute(word))
    return dict(lexicon)


def _single_form(forms: Iterable[str]) -> str | None:
    """The one spelling, if the forms differ at most in capitals; lower case preferred."""
    forms = sorted(forms)
    if not forms or len({f.lower() for f in forms}) != 1:
        return None
    return next((f for f in forms if f == f.lower()), forms[0])


def accent_verse(ant_text: str, rp_text: str | None,
                 lexicon: dict[str, set[str]]) -> list[GreekWord]:
    ant = _split(ant_text)
    taken: dict[int, tuple[str, bool]] = {}   # word -> (RP2005 spelling, pause after it there)
    if rp_text:
        rp = _split(rp_text)
        matcher = difflib.SequenceMatcher(None, [greek_key(w[1]) for w in ant],
                                          [greek_key(w[1]) for w in rp], autojunk=False)
        for block in matcher.get_matching_blocks():
            for k in range(block.size):
                j = block.b + k
                taken[block.a + k] = (rp[j][1], j + 1 == len(rp) or _is_pause(rp[j][2]))
    words = []
    for i, (before, text, after) in enumerate(ant):
        if i in taken:
            form, rp_pause = taken[i]
            if _is_pause(after):
                form = _with_acute(form)
            elif rp_pause and i + 1 < len(ant):
                form = _with_final_grave(form)
            words.append(GreekWord(before, form, after, True))
            continue
        form = _single_form(lexicon.get(greek_key(text), ()))
        if form is None:
            words.append(GreekWord(before, text, after, False))
            continue
        if i + 1 < len(ant) and not _is_pause(after):
            form = _with_final_grave(form)
        words.append(GreekWord(before, form, after, True))
    return words


def render(words: list[GreekWord]) -> str:
    return "".join(w.before + w.text + w.after for w in words)
