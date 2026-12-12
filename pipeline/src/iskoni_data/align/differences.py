"""Difference types: how today's wording of a passage relates to the manuscript's.

same   the words are printed alike
marks  they differ only in marks (accents, breathings, titla) and graphic variants
sound  they differ by a sound change that `fold` evens out (ѫ and у, ъ and ь dropped)
forms  today's word is another form of the old word's lemma
words  other words stand in the old words' place
text   words on one side only
"""
from __future__ import annotations

import unicodedata
from collections.abc import Mapping, Sequence
from typing import TYPE_CHECKING

from iskoni_data.ids import lemma_id

if TYPE_CHECKING:
    from iskoni_data.align.words import NewWord, OldWord


def _joined(parts: Sequence[str]) -> str:
    return unicodedata.normalize("NFC", "".join(parts))


def classify(olds: Sequence[OldWord], news: Sequence[NewWord], forms: Mapping[str, str],
             skeleton_match: bool) -> tuple[str, str]:
    """(type, by): by is "rule" when the spelling proves the type, otherwise "suggested"."""
    if not olds or not news:
        return "text", "suggested"
    if _joined([o.token.form for o in olds]) == _joined([n.word.form for n in news]):
        return "same", "rule"
    if _joined([o.mark for o in olds]) == _joined([n.mark for n in news]):
        return "marks", "rule"
    if _joined([o.key for o in olds]) == _joined([n.key for n in news]):
        return "sound", "rule"
    if skeleton_match:
        return "sound", "suggested"
    head = max(olds, key=lambda o: len(o.key))
    if forms.get(_joined([n.key for n in news])) == lemma_id(head.token.lemma, head.token.pos):
        return "forms", "suggested"
    return "words", "suggested"
