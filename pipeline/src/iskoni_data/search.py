"""Search keys: folded spellings pointing to dictionary words (treebank) or to verses (ponomar).

Keys are `fold`s, so a search finds a word whatever its spelling, marks or abbreviation. The
keys are split into shards by their first letter, so the app loads only the shard it needs.
"""
from __future__ import annotations

from collections import defaultdict
from collections.abc import Callable, Iterable, Mapping

from iskoni_data.text.fold import fold

FIRST, LAST = "а", "я"


def shard_of(key: str) -> str:
    """The key's first character when it is between а and я, otherwise "_"."""
    return key[0] if key and FIRST <= key[0] <= LAST else "_"


class SearchIndex:
    """Folded key -> the values it finds, each once."""

    def __init__(self) -> None:
        self.keys: defaultdict[str, set[str]] = defaultdict(set)

    def add(self, spelling: str, value: str) -> None:
        key = fold(spelling)
        if key:
            self.keys[key].add(value)

    def shards(self, order: Callable[[str], object] | None = None
               ) -> dict[str, dict[str, list[str]]]:
        """shard -> {key: values sorted by `order` (by default as strings)}."""
        out: dict[str, dict[str, list[str]]] = {}
        for key, values in self.keys.items():
            out.setdefault(shard_of(key), {})[key] = sorted(values, key=order)
        return out


def treebank_index(words: Iterable[tuple[str, str, str]],
                   headwords: Mapping[str, str]) -> SearchIndex:
    """Keys from each old word's manuscript form and reading form, given as (manuscript form,
    reading form, lemma id), and from each dictionary headword (lemma id -> headword)."""
    index = SearchIndex()
    for ms, rd, lid in words:
        index.add(rd, lid)
        index.add(ms, lid)
    for lid, hw in headwords.items():
        index.add(hw, lid)
    return index


def ponomar_index(words: Iterable[tuple[str, str]]) -> SearchIndex:
    """Keys from today's words, given as (written-out or printed form, canonical verse)."""
    index = SearchIndex()
    for form, ref in words:
        index.add(form, ref)
    return index
