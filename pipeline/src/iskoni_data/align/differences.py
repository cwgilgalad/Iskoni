"""Difference types: how today's wording of a passage relates to the manuscript's.

same   the words are printed alike
marks  they differ only in marks (accents, breathings, titla) and graphic variants
sound  they differ by a sound change that `fold` evens out (ѫ and у, ъ and ь dropped), or
       by a regular one: a jer spoken as о or е (сътвори, сотворѝ; нъ, но), и spoken ы at
       the start of a root after a prefix or after ц (вьзиде, взы́де; пророци, проро́цы)
forms  today's word is another form of the old word's lemma
words  other words stand in the old words' place
text   words on one side only
"""
from __future__ import annotations

import re
import unicodedata
from collections.abc import Mapping, Sequence
from typing import TYPE_CHECKING

from iskoni_data.ids import lemma_id
from iskoni_data.text.fold import fold_keeping_jers

if TYPE_CHECKING:
    from iskoni_data.align.words import NewWord, OldWord


# Prepositions and нъ, whose last ъ today's text may speak as о: во, со, ко, но, предо.
_PROCLITICS = frozenset({"въ", "съ", "къ", "нъ", "отъ", "изъ", "надъ", "подъ", "объ", "предъ",
                         "безъ"})
# Prefixes after which today's text writes a root's first и as ы, their jers left out.
_PREFIXES = frozenset({"вз", "из", "раз", "роз", "об", "от", "под", "над", "пред", "без", "низ"})


def _joined(parts: Sequence[str]) -> str:
    return unicodedata.normalize("NFC", "".join(parts))


def _regular_changes(word: str) -> str:
    """A pattern for the keys today's text may have for an old word, `fold_keeping_jers` of
    it, by regular sound changes.

    A jer inside the word is silent or spoken as a vowel, ъ as о and ь as е; a word's last jer
    is silent, but in a preposition or нъ (во, но). Elsewhere a vowel at the end is an ending,
    and another one is another form (новъ, но́во). The first и of a root after a prefix, and и
    after ц, may be written ы; elsewhere ы marks another form (хлѣби, хлѣ́бы).
    """
    parts = []
    for i, c in enumerate(word):
        if c in "ъь":
            if i < len(word) - 1 or word in _PROCLITICS:
                parts.append(("о" if c == "ъ" else "е") + "?")
        elif c == "и" and i and (word[i - 1] == "ц"
                                 or re.sub("[ъь]", "", word[:i]) in _PREFIXES):
            parts.append("[иы]")
        else:
            parts.append(re.escape(c))
    return "".join(parts)


def classify(olds: Sequence[OldWord], news: Sequence[NewWord], forms: Mapping[str, str],
             skeleton_match: bool) -> tuple[str, str]:
    """(type, by): by is "rule" when the spelling proves the type, otherwise "suggested"."""
    if not olds or not news:
        return "text", "suggested"
    if _joined([o.token.form for o in olds]) == _joined([n.word.form for n in news]):
        return "same", "rule"
    if _joined([o.mark for o in olds]) == _joined([n.mark for n in news]):
        return "marks", "rule"
    today = _joined([n.key for n in news])
    if _joined([o.key for o in olds]) == today:
        return "sound", "rule"
    if re.fullmatch("".join(_regular_changes(fold_keeping_jers(o.rd)) for o in olds), today):
        return "sound", "rule"
    if skeleton_match:
        return "sound", "suggested"
    head = max(olds, key=lambda o: len(o.key))
    if forms.get(_joined([n.key for n in news])) == lemma_id(head.token.lemma, head.token.pos):
        return "forms", "suggested"
    return "words", "suggested"
