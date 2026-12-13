"""Linking a verse's old words with today's words, and carrying grammar across the links.

The old words come from a manuscript (with their treebank grammar), today's words from the
Elizabeth Bible (with none). Words are compared by their search keys (`fold`), so spelling
and sound changes don't hide a match. Linked words pass their lemma, part of speech and
morphology on to today's word.
"""
from __future__ import annotations

import functools
from array import array
from collections import Counter, defaultdict
from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass

from iskoni_data.align.differences import classify
from iskoni_data.align.dp import align
from iskoni_data.ids import lemma_id
from iskoni_data.readers.elis import ElisWord
from iskoni_data.readers.treebank import OldToken
from iskoni_data.text.abbrev import PUBLIC

WORD_MOVES = ((1, 1), (1, 0), (0, 1), (2, 1), (1, 2))
SKIP, MERGE = 0.55, 0.05
MATCH = 0.5             # a group scoring this much is a link, and a link this good carries grammar
SKELETON = 0.8          # an abbreviation not written out, its letters in order in the other word
FORMS_FLOOR = 0.9       # a one-to-one group the forms dictionary vouches for
FORMS_EVIDENCE = 0.8    # one-to-one links this good are counted for the forms dictionary
_GROUPS = {move: k for k, move in enumerate(m for m in WORD_MOVES if all(m))}   # moves scored


@dataclass(frozen=True)
class OldWord:
    token: OldToken
    rd: str             # reading form
    rs: str             # its status: "plain", "none" (abbreviated, not written out), or the expansion's
    key: str            # fold(rd)
    mark: str           # mark_key(rd)
    source: str = ""    # the text rd's spelling was taken from, if not the manuscripts': supr


@dataclass(frozen=True)
class NewWord:
    word: ElisWord
    expanded: str | None    # an abbreviation written out, accents kept; None when not abbreviated
    es: str                 # its status, as for OldWord.rs
    key: str                # fold of `expanded` when there is one, otherwise of the printed form
    mark: str               # mark_key of the same

    @property
    def shown(self) -> str:
        """The word as the public app shows it: written out only in a form the corpus or a
        reviewer gives, otherwise as printed. Linking uses `key`, from every status."""
        return self.expanded if self.expanded and self.es in PUBLIC else self.word.form


@dataclass(frozen=True)
class Pair:
    old: tuple[str, ...]    # old token ids
    new: tuple[str, ...]    # today's word ids
    type: str               # "same" | "marks" | "sound" | "forms" | "words" | "text"
    by: str                 # "rule" | "suggested"
    score: float


@dataclass(frozen=True)
class CarriedTag:
    lemma_id: str
    pos: str
    morph: str
    source: str             # the old token id the grammar comes from
    score: float
    type: str               # the type of the pair it came from: forms and words pairs carry a guess


@functools.cache
def _lemma_id_of(lemma: str, pos: str) -> str:
    return lemma_id(lemma, pos)


def _lemma_id(old: OldWord) -> str:
    return _lemma_id_of(old.token.lemma, old.token.pos)


@functools.lru_cache(maxsize=1 << 16)
def _lev(a: str, b: str) -> int:
    previous = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        current = [i]
        for j, cb in enumerate(b, 1):
            current.append(min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (ca != cb)))
        previous = current
    return previous[-1]


def _is_subsequence(short: str, long: str) -> bool:
    letters = iter(long)
    return all(c in letters for c in short)


def _skeleton(olds: Sequence[OldWord], news: Sequence[NewWord], a: str, b: str) -> bool:
    """Whether one side is a lone abbreviation that wasn't written out, its letters in order
    in the other side's key, with the same first letter (бг҃ъ beside богъ)."""
    sides = []
    if len(olds) == 1 and olds[0].rs == "none":
        sides.append((a, b))
    if len(news) == 1 and news[0].es == "none":
        sides.append((b, a))
    return any(short and long and short[0] == long[0] and _is_subsequence(short, long)
               for short, long in sides)


def _raw_score(olds: Sequence[OldWord], news: Sequence[NewWord]) -> tuple[float, bool]:
    """(score, whether it came from an abbreviation's letters) for a group of words, before
    the forms dictionary has its say."""
    a, b = "".join(o.key for o in olds), "".join(n.key for n in news)
    if a == b:
        return 1.0, False
    if _skeleton(olds, news, a, b):
        return SKELETON, True
    longest = max(len(a), len(b))
    return (1 - _lev(a, b) / longest if longest else 0.0), False


def _vouched(old: OldWord, new: NewWord, forms: Mapping[str, str]) -> bool:
    """Whether the forms dictionary gives today's word the old word's lemma."""
    found = forms.get(new.key)
    return found is not None and found == _lemma_id(old)


def _score(olds: Sequence[OldWord], news: Sequence[NewWord],
           forms: Mapping[str, str]) -> tuple[float, bool]:
    """(score, whether it came from an abbreviation's letters) for a group of words."""
    score, skeleton = _raw_score(olds, news)
    if len(olds) == 1 and len(news) == 1 and _vouched(olds[0], news[0], forms):
        score = max(score, FORMS_FLOOR)
    return score, skeleton


class GroupScores:
    """The raw scores of a verse's word groups, each computed once: the second pass, which
    only adds the forms dictionary, reads them again instead of computing them."""

    def __init__(self, olds: Sequence[OldWord], news: Sequence[NewWord]) -> None:
        self.olds, self.news = olds, news
        self._width = len(news) + 1
        size = (len(olds) + 1) * self._width * len(_GROUPS)
        self._score = array("d", [-1.0]) * size        # -1: not computed yet
        self._skeleton = bytearray(size)

    def raw(self, ra: range, rb: range) -> tuple[float, bool]:
        k = (ra.stop * self._width + rb.stop) * len(_GROUPS) + _GROUPS[(len(ra), len(rb))]
        if self._score[k] < 0:
            self._score[k], self._skeleton[k] = _raw_score(self.olds[ra.start:ra.stop],
                                                           self.news[rb.start:rb.stop])
        return self._score[k], bool(self._skeleton[k])


def word_score(olds: Sequence[OldWord], news: Sequence[NewWord], forms: Mapping[str, str]) -> float:
    """How alike a group of old words and a group of today's words are, from 0 to 1."""
    return _score(olds, news, forms)[0]


def align_verse(olds: Sequence[OldWord], news: Sequence[NewWord], forms: Mapping[str, str],
                scores: GroupScores | None = None) -> list[Pair]:
    """A verse's links in order: matched groups, and the unmatched words between them.

    `scores` keeps the verse's group scores from one pass to the next.
    """
    if scores is None:
        scores = GroupScores(olds, news)
    elif scores.olds is not olds or scores.news is not news:
        raise ValueError("the group scores are for other words")

    def group(ra: range, rb: range) -> tuple[float, bool]:
        s, skeleton = scores.raw(ra, rb)
        if (forms and len(ra) == 1 and len(rb) == 1
                and _vouched(olds[ra.start], news[rb.start], forms)):
            s = max(s, FORMS_FLOOR)
        return s, skeleton

    def score(ra: range, rb: range) -> float:
        return group(ra, rb)[0]

    pairs: list[Pair] = []
    loose_old: list[str] = []
    loose_new: list[str] = []

    def flush() -> None:
        if loose_old or loose_new:
            kind = "words" if loose_old and loose_new else "text"
            pairs.append(Pair(tuple(loose_old), tuple(loose_new), kind, "suggested", 0.0))
            loose_old.clear()
            loose_new.clear()

    for ia, ib in align(len(olds), len(news), score, WORD_MOVES, SKIP, MERGE):
        group_old, group_new = [olds[i] for i in ia], [news[j] for j in ib]
        if group_old and group_new:
            s, skeleton = group(range(ia[0], ia[-1] + 1), range(ib[0], ib[-1] + 1))
            if s >= MATCH:
                flush()
                kind, by = classify(group_old, group_new, forms, skeleton)
                pairs.append(Pair(tuple(o.token.id for o in group_old),
                                  tuple(n.word.id for n in group_new), kind, by, s))
                continue
        loose_old.extend(o.token.id for o in group_old)
        loose_new.extend(n.word.id for n in group_new)
    flush()
    return pairs


def build_forms_dict(matched: Iterable[tuple[OldWord, NewWord, float]],
                     min_share: float = 0.6, min_count: int = 2) -> dict[str, str]:
    """Today's key -> lemma id, learned from good one-to-one links.

    A key is kept when one lemma has at least `min_share` of its links and at least
    `min_count` of them.
    """
    votes: defaultdict[str, Counter[str]] = defaultdict(Counter)
    for old, new, score in matched:
        if score >= FORMS_EVIDENCE:
            votes[new.key][_lemma_id(old)] += 1
    forms: dict[str, str] = {}
    for key, counts in votes.items():
        lemma, top = counts.most_common(1)[0]
        if top >= min_count and top / counts.total() >= min_share:
            forms[key] = lemma
    return forms


def carry_grammar(pairs: list[Pair], olds: Mapping[str, OldWord],
                  news: Mapping[str, NewWord]) -> dict[str, CarriedTag]:
    """Today's word id -> the grammar its linked old word carries over."""
    tags: dict[str, CarriedTag] = {}
    for p in pairs:
        if p.score < MATCH or not p.old or not p.new:
            continue
        if len(p.old) == 1 and len(p.new) == 1:
            giver, taker = olds[p.old[0]], news[p.new[0]]
        elif len(p.old) == 2 and len(p.new) == 1:
            giver = max((olds[i] for i in p.old), key=lambda o: len(o.key))
            taker = news[p.new[0]]
        elif len(p.old) == 1 and len(p.new) == 2:
            giver = olds[p.old[0]]
            taker = min((news[i] for i in p.new), key=lambda n: _lev(n.key, giver.key))
        else:
            continue
        t = giver.token
        tags[taker.word.id] = CarriedTag(_lemma_id(giver), t.pos, t.morph, t.id, p.score, p.type)
    return tags
