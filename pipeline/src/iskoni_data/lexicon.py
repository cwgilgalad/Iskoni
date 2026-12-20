"""The dictionary: one entry per lemma and part of speech, with frequency, Greek meanings
(from the Gospels' word-by-word links to the Greek) and occurrences.
"""
from __future__ import annotations

import unicodedata
from collections import Counter, defaultdict
from collections.abc import Collection, Iterable, Mapping
from dataclasses import dataclass
from pathlib import Path

from iskoni_data.align.words import CarriedTag
from iskoni_data.ids import lemma_id
from iskoni_data.readers.public import LexEntry, greek_lookup_key
from iskoni_data.readers.treebank import GreekToken, OldToken
from iskoni_data.refs import canonical_order, todays_word_order

__all__ = ["LexiconEntry", "build_lexicon", "coverage", "greek_glosses", "headword", "lemma_id",
           "load_greek_aliases", "occurrences", "todays_headwords"]

TOP_GREEK = 5
USUALLY_SHARE, USUALLY_COUNT = 0.5, 2
COVERAGE_LEVELS = (90, 95, 98)


def headword(lemma: str) -> str:
    """The lemma as a reader sees it: the homograph number dropped ("миръ#2" -> "миръ")."""
    return lemma.split("#", 1)[0]


@dataclass
class LexiconEntry:
    id: str
    lemma: str
    hw: str
    pos: str
    freq: int
    rank: int                                # 1 = most frequent; ties broken by lemma
    greek: list[tuple[str, int]]             # top Greek lemmas (lookup keys) with counts
    usually: str | None                      # the top Greek lemma, when it is the usual one
    src: str = ""                            # the text that has it, if the manuscripts don't: supr


def build_lexicon(tokens: Iterable[OldToken], greek: Mapping[str, GreekToken],
                  others: Iterable[tuple[str, str, str]] = ()) -> dict[str, LexiconEntry]:
    """Lemma id -> entry, for every lemma and part of speech among the tokens.

    `others` are words of today's text that the tokens lack, as (lemma, part of speech, the text
    of the treebank that has them). Each comes after all the rest, with a frequency of 0."""
    freq: Counter[tuple[str, str]] = Counter()
    greek_counts: defaultdict[tuple[str, str], Counter[str]] = defaultdict(Counter)
    for t in tokens:
        key = (t.lemma, t.pos)
        freq[key] += 1
        if t.greek_id is not None and t.greek_id in greek:
            greek_counts[key][greek_lookup_key(greek[t.greek_id].lemma)] += 1
    owner: dict[str, tuple[str, str]] = {}
    for key in freq:
        lid = lemma_id(*key)
        if lid in owner:
            raise ValueError(f"lemma id collision: {lid} for {owner[lid]} and {key}")
        owner[lid] = key
    ranked = sorted(freq, key=lambda k: (-freq[k], k[0], k[1]))
    entries: dict[str, LexiconEntry] = {}
    for rank, (lemma, pos) in enumerate(ranked, 1):
        counts = greek_counts.get((lemma, pos), Counter())
        top = sorted(counts.items(), key=lambda kv: (-kv[1], kv[0]))[:TOP_GREEK]
        usually = None
        if top and top[0][1] >= USUALLY_COUNT and top[0][1] >= USUALLY_SHARE * counts.total():
            usually = top[0][0]
        lid = lemma_id(lemma, pos)
        entries[lid] = LexiconEntry(lid, lemma, headword(lemma), pos, freq[(lemma, pos)], rank,
                                    top, usually)
    for lemma, pos, src in sorted(others):
        if (lemma, pos) not in freq:
            lid = lemma_id(lemma, pos)
            if lid in entries:
                raise ValueError(f"lemma id collision: {lid} for {entries[lid]} and {(lemma, pos)}")
            entries[lid] = LexiconEntry(lid, lemma, headword(lemma), pos, 0, len(entries) + 1,
                                        [], None, src)
    return entries


def coverage(entries: Mapping[str, LexiconEntry]) -> dict[str, int]:
    """How many tokens and lemmas there are, and how many of the most frequent lemmas it
    takes to cover 90%, 95% and 98% of the tokens."""
    freqs = sorted((e.freq for e in entries.values() if e.freq), reverse=True)
    total = sum(freqs)
    out = {"tokens": total, "lemmas": len(freqs)}
    for level in COVERAGE_LEVELS:
        running, needed = 0, 0
        for f in freqs:
            if running * 100 >= level * total:
                break
            running += f
            needed += 1
        out[f"lemmas_for_{level}"] = needed
    return out


def occurrences(items: Iterable[tuple[OldToken, str]]) -> dict[str, list[tuple[str, str]]]:
    """Lemma id -> [(canonical ref, token id)], in canonical order (Gospels, then Psalms);
    within a verse, as given."""
    found: defaultdict[str, list[tuple[str, str]]] = defaultdict(list)
    for t, ref in items:
        found[lemma_id(t.lemma, t.pos)].append((ref, t.id))
    return {lid: sorted(refs, key=lambda r: canonical_order(r[0])) for lid, refs in found.items()}


def _is_citation_form(pos: str, morph: str) -> bool:
    """Whether a word is in its dictionary form: the infinitive of a verb; the nominative
    singular of a word with case (masculine too for an adjective); otherwise the positive
    degree, or the one form of a word that doesn't inflect.

    The morphology string's positions: 1 person, 2 number, 3 tense, 4 mood, 5 voice,
    6 gender, 7 case, 8 degree, 9 strength, 10 inflection.
    """
    if pos == "V-":
        return morph[3] == "n"
    if morph[6] == "-":
        return morph[7] in "-p"
    return morph[1] == "s" and morph[6] == "n" and (pos != "A-" or morph[5] == "m")


def todays_headwords(tags: Mapping[str, CarriedTag], news: Mapping[str, str],
                     entries: Mapping[str, LexiconEntry],
                     checked: Collection[str] = frozenset()) -> dict[str, str]:
    """Lemma id -> the first word of today's text, in canonical order, that shows the lemma's
    most frequent form among today's words that carry the lemma in its citation form.

    `news` is today's word id -> the form it shows. `checked` holds the ids of words of checked
    units: a lemma with such a word takes its headword from them alone, since their grammar is
    checked, and any other lemma from all its words. The list points at a word rather than copy
    its spelling: it is derived from the treebank, so it may not hold the GPL text."""
    votes: defaultdict[str, Counter[str]] = defaultdict(Counter)
    sure: defaultdict[str, Counter[str]] = defaultdict(Counter)
    first: dict[tuple[str, str], str] = {}
    for word_id, tag in sorted(tags.items(), key=lambda kv: todays_word_order(kv[0])):
        if tag.lemma_id in entries and word_id in news and _is_citation_form(tag.pos, tag.morph):
            shown = news[word_id]
            votes[tag.lemma_id][shown] += 1
            if word_id in checked:
                sure[tag.lemma_id][shown] += 1
            first.setdefault((tag.lemma_id, shown, word_id in checked), word_id)
    out = {}
    for lid, counts in votes.items():
        pick = sure.get(lid)
        counted, is_checked = (pick, True) if pick else (counts, False)
        form = min(counted.items(), key=lambda kv: (-kv[1], kv[0]))[0]
        out[lid] = first[lid, form, is_checked]
    return out


def _accentless(word: str) -> str:
    s = "".join(c for c in unicodedata.normalize("NFD", word) if not unicodedata.combining(c))
    return unicodedata.normalize("NFC", s).casefold()


def load_greek_aliases(path: Path) -> dict[str, str]:
    """Treebank Greek lemma -> Dodson headword, from a tab-separated file with a header row;
    lines starting with # are comments."""
    rows = [line.split("\t") for line in path.read_text("utf-8").splitlines()
            if line.strip() and not line.startswith("#")]
    return {unicodedata.normalize("NFC", lemma.strip()): unicodedata.normalize("NFC", hw.strip())
            for lemma, hw in rows[1:]}


def greek_glosses(entries: Mapping[str, LexiconEntry], dodson: Mapping[str, LexEntry],
                  aliases: Mapping[str, str] | None = None) -> tuple[dict[str, dict], list[str]]:
    """({Greek lemma: {"brief", "strongs"}} for the Greek lemmas the entries name,
    [those Dodson has no entry for]).

    A lemma matches its exact NFC headword; else the headword `aliases` gives it, which must
    be in Dodson; else the one headword with the same letters once accents and breathings
    are dropped. A later homograph (δέω#2) matches only through `aliases`: its meaning is
    another word's than its headword's.
    """
    aliases = aliases or {}
    for lemma, hw in aliases.items():
        if hw not in dodson:
            raise ValueError(f"Greek alias {lemma} -> {hw}: {hw} is not in Dodson")
    by_key: defaultdict[str, list[LexEntry]] = defaultdict(list)
    for key, entry in dodson.items():
        if "#" not in key:
            by_key[_accentless(entry.headword)].append(entry)
    glosses: dict[str, dict] = {}
    missing: list[str] = []
    for lemma in sorted({g for e in entries.values() for g, _ in e.greek}):
        found = None if "#" in lemma else dodson.get(unicodedata.normalize("NFC", lemma))
        if found is None and lemma in aliases:
            found = dodson[aliases[lemma]]
        if found is None and "#" not in lemma and len(by_key.get(_accentless(lemma), ())) == 1:
            found = by_key[_accentless(lemma)][0]
        if found is None:
            missing.append(lemma)
        else:
            glosses[lemma] = {"brief": found.brief, "strongs": found.strongs}
    return glosses, missing
