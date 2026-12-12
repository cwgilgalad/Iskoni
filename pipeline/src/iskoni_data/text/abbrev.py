"""Abbreviated spellings and their written-out forms.

Manuscripts and today's books shorten frequent and holy words under a titlo or with a
superscript letter: ѡ҃че for отьче, г҃ь for господь. A table maps each abbreviated spelling
to a written-out form, and a status says where that form came from:

- corpus: the most frequent full spelling of the same word in the same books;
- rule: built from the dictionary form by `stem_rule`;
- draft: written by hand by the builder;
- checked, exception: confirmed or written by a reviewer.

The public app shows corpus, checked and exception forms. It shows rule and draft forms only
in the review build, until a reviewer checks them.

Today's words have no dictionary forms, so a full spelling that fits an abbreviation's letters
cannot be shown to be the same word: holy names are almost never printed in full, and the
nearest fit is often another word (гдⷭ҇ь fits го́рдость). Today's generated rows are therefore
proposals, with status rule, until a reviewer checks them.
"""
from __future__ import annotations

import unicodedata
from collections import Counter, defaultdict
from collections.abc import Iterable, Iterator
from dataclasses import dataclass
from pathlib import Path

from iskoni_data.readers.elis import ElisVerse
from iskoni_data.readers.treebank import OldToken
from iskoni_data.text.fold import SUPERSCRIPTS, mark_key

NUMERAL_POS = {"Ma", "Mo"}
STATUSES = ("corpus", "rule", "draft", "checked", "exception")
GENERATED = {"corpus", "rule"}                  # written by `iskoni-data abbrev --write`
PUBLIC = frozenset({"corpus", "checked", "exception"})   # the statuses the public app shows
HEADER = ("form", "expansion", "count", "status")

TITLO = "\u0483"
POKRYTIE = "\u0487"
EDITION_TITLOS = "\ua66f\u0346"   # the Suprasliensis edition's titlo: vzmet, bridge above
_ABBREVIATION_MARKS = frozenset({TITLO, POKRYTIE, *EDITION_TITLOS, *SUPERSCRIPTS})
_ENDING_LETTERS = "ъьаꙗоеиꙑѫѧ"
_SUPERSCRIPT_LETTERS = str.maketrans(SUPERSCRIPTS)
_EDITORIAL = "()[]{}"      # an editor's restoration, not the scribe's spelling


def is_abbreviated(form: str) -> bool:
    return any(c in _ABBREVIATION_MARKS for c in unicodedata.normalize("NFD", form))


def table_key(form: str) -> str:
    return unicodedata.normalize("NFC", form).lower()


def _is_subsequence(short: str, long: str) -> bool:
    letters = iter(long)
    return all(c in letters for c in short)


class _FullSpellings:
    """Full (unabbreviated) spellings, indexed by the first and last letters of their mark keys."""

    def __init__(self, plain: Counter[str]) -> None:
        self.by_ends: dict[tuple[str, str], list[tuple[str, str, int]]] = defaultdict(list)
        for form, count in plain.items():
            if is_abbreviated(form) or any(c in _EDITORIAL for c in form):
                continue
            m = mark_key(form)
            if m:
                self.by_ends[m[0], m[-1]].append((form, m, count))

    def candidates(self, abbr: str) -> list[tuple[str, int]]:
        k = mark_key(abbr)
        if not k:
            return []
        found = [(form, count) for form, m, count in self.by_ends.get((k[0], k[-1]), ())
                 if 1 <= len(m) - len(k) <= 5 and _is_subsequence(k, m)]
        return sorted(found, key=lambda fc: (-fc[1], fc[0]))

    def todays_candidates(self, abbr: str) -> list[tuple[str, int]]:
        """Full spellings of today's books that `abbr` can shorten, the closest first.

        Today's books often write a superscript letter over the letter after the one it
        stands for (гдⷭ҇ь for госпо́дь), so superscript letters may stand anywhere in the full
        spelling; the other letters must appear in order. A single letter under a titlo is
        a numeral. Spellings that add the fewest letters come first, then the most frequent.
        """
        k = mark_key(abbr)
        if len(k) < 2:
            return []
        base, superscripts = _split_superscripts(abbr)
        least = 0 if superscripts else 1
        found = []
        for form, m, count in self.by_ends.get((k[0], k[-1]), ()):
            added = len(m) - len(k)
            if (least <= added <= 5 and _is_subsequence(base, m)
                    and all(letters in m for letters in superscripts)):
                found.append((added, -count, form))
        return [(form, -negative) for _, negative, form in sorted(found)]


def _split_superscripts(abbr: str) -> tuple[str, list[str]]:
    """(mark key of the letters written on the line, the superscript letters' mark keys)."""
    line, superscripts = [], []
    for c in unicodedata.normalize("NFD", abbr):
        if c in SUPERSCRIPTS:
            superscripts.append(mark_key(SUPERSCRIPTS[c]))
        else:
            line.append(c)
    return mark_key("".join(line)), superscripts


def candidates(abbr: str, plain: Counter[str]) -> list[tuple[str, int]]:
    """Full spellings that `abbr` can shorten, the most frequent first.

    A full spelling qualifies when its mark key starts and ends with the abbreviation's first
    and last letters, holds all its letters in order, and is one to five letters longer.
    """
    return _FullSpellings(plain).candidates(abbr)


def _is_citation_form(pos: str, morph: str) -> bool:
    if pos.startswith("V"):
        return morph[3:4] == "n"                         # infinitive
    return morph[6:7] == "n" and morph[1:2] == "s"       # nominative singular


def stem_rule(abbr: str, lemma: str, pos: str, morph: str) -> str | None:
    """Write out a word the manuscripts never spell in full, from its dictionary form.

    The abbreviation's first letter must be the stem's; its other letters are matched in the
    stem as far right as possible, and what is left over is the ending, kept in the letters
    the abbreviation writes it in (оу, ꙑ).
    """
    word = unicodedata.normalize("NFC", lemma.split("#", 1)[0]).lower()
    if pos.startswith("V"):
        stem = word.removesuffix("ти")
    else:
        stem = word.rstrip(_ENDING_LETTERS)
    k, m = mark_key(abbr), mark_key(stem)
    if not k or not m or k[0] != m[0]:
        return None
    at = 0
    for i in range(1, len(k)):
        at = m.rfind(k[i], at + 1)
        if at < 0:
            return stem + _written_ending(abbr, k[i:])
    return word if _is_citation_form(pos, morph) else None


def _written_ending(abbr: str, ending: str) -> str:
    """The longest end of the abbreviation's own letters whose mark key is `ending`."""
    s = unicodedata.normalize("NFD", abbr.lower()).translate(_SUPERSCRIPT_LETTERS)
    letters = unicodedata.normalize("NFC", "".join(
        c for c in s if unicodedata.category(c).startswith("L")))
    found = ending
    for start in range(len(letters) - 1, -1, -1):
        key = mark_key(letters[start:])
        if key == ending:
            found = letters[start:]
        elif len(key) > len(ending):
            break
    return found


@dataclass
class AbbrevRow:
    form: str
    expansion: str
    count: int
    status: str   # corpus | rule | draft | checked | exception


class AbbrevTable:
    """Abbreviated spellings and their written-out forms, looked up case-insensitively."""

    def __init__(self) -> None:
        self._rows: dict[str, AbbrevRow] = {}

    @classmethod
    def from_rows(cls, rows: Iterable[AbbrevRow]) -> AbbrevTable:
        table = cls()
        for row in rows:
            _check(row)
            key = table_key(row.form)
            if key in table._rows:
                raise ValueError(f"two rows for the abbreviation {row.form!r}")
            table._rows[key] = row
        return table

    @classmethod
    def load(cls, path: Path) -> AbbrevTable:
        lines = path.read_text("utf-8").splitlines()
        if not lines or tuple(lines[0].split("\t")) != HEADER:
            raise ValueError(f"{path}: the first line must be {'\t'.join(HEADER)!r}")
        rows = []
        for number, line in enumerate(lines[1:], start=2):
            if not line.strip():
                continue
            fields = line.split("\t")
            if len(fields) != len(HEADER) or not fields[2].isdigit():
                raise ValueError(f"{path}:{number}: expected form, expansion, count and status, "
                                 f"separated by tabs; got {line!r}")
            form, expansion, count, status = fields
            rows.append(AbbrevRow(form, expansion, int(count), status))
        try:
            return cls.from_rows(rows)
        except ValueError as e:
            raise ValueError(f"{path}: {e}") from None

    def save(self, path: Path) -> None:
        lines = ["\t".join(HEADER)]
        for row in sorted(self._rows.values(), key=lambda r: (r.form, r.expansion)):
            lines.append(f"{row.form}\t{row.expansion}\t{row.count}\t{row.status}")
        path.write_text("\n".join(lines) + "\n", "utf-8")

    def rows(self) -> Iterator[AbbrevRow]:
        return iter(list(self._rows.values()))

    def lookup(self, form: str) -> AbbrevRow | None:
        return self._rows.get(table_key(form))

    def merge_generated(self, rows: Iterable[AbbrevRow]) -> None:
        """Take in freshly generated rows.

        Draft, checked and exception rows are never replaced. Generated rows (corpus, rule)
        are all replaced by the new ones, so a spelling the sources no longer have drops out.
        """
        kept = {key: row for key, row in self._rows.items() if row.status not in GENERATED}
        new: dict[str, AbbrevRow] = {}
        for row in rows:
            _check(row)
            key = table_key(row.form)
            if key not in kept:
                new[key] = row
        self._rows = {**new, **kept}


def _check(row: AbbrevRow) -> None:
    if row.status not in STATUSES:
        raise ValueError(f"unknown status {row.status!r} for {row.form!r}; "
                         f"use one of {', '.join(STATUSES)}")
    for value in (row.form, row.expansion):
        if not value or any(c in value for c in "\t\r\n"):
            raise ValueError(f"empty value, tab or line break in the row for {row.form!r}")
    if row.count < 0:
        raise ValueError(f"negative count for {row.form!r}")


def _best(votes: Counter[str]) -> str:
    return min(votes, key=lambda form: (-votes[form], form))


class _FullSpellingsByWord:
    """Full spellings grouped by dictionary word, and by dictionary word and grammar."""

    def __init__(self) -> None:
        self.by_word: dict[tuple[str, str], Counter[str]] = defaultdict(Counter)
        self.by_lemma: dict[str, Counter[str]] = defaultdict(Counter)

    def add(self, form: str, lemma: str, morph: str) -> None:
        self.by_word[lemma, morph][form] += 1
        self.by_lemma[lemma][form] += 1

    def candidates(self, form: str, lemma: str, morph: str) -> list[tuple[str, int]]:
        found = []
        if (lemma, morph) in self.by_word:
            found = candidates(form, self.by_word[lemma, morph])
        if not found and lemma in self.by_lemma:
            found = candidates(form, self.by_lemma[lemma])
        return found


def build_old_rows(tokens: Iterable[OldToken],
                   more: Iterable[tuple[str, str, str]] = ()) -> list[AbbrevRow]:
    """Rows for the manuscripts' abbreviated spellings.

    Each abbreviated token votes for the most frequent full spelling of its own dictionary
    word, with the same grammar if there is one (status corpus). The texts' own full
    spellings come first; `more` gives (form, lemma, morph) of words from other manuscripts
    of the same language, used when the texts never write the word in full. If no manuscript
    does, the token votes for the form `stem_rule` builds (status rule). A spelling's row
    takes the form with the most votes and counts all its tokens. Numerals are not
    abbreviations.
    """
    own, other = _FullSpellingsByWord(), _FullSpellingsByWord()
    shortened: Counter[tuple[str, str, str, str]] = Counter()
    for t in tokens:
        if t.pos in NUMERAL_POS:
            continue
        key = table_key(t.form)
        if is_abbreviated(key):
            shortened[key, t.lemma, t.pos, t.morph] += 1
        else:
            own.add(key, t.lemma, t.morph)
    for form, lemma, morph in more:
        key = table_key(form)
        if not is_abbreviated(key):
            other.add(key, lemma, morph)

    corpus: dict[str, Counter[str]] = defaultdict(Counter)
    rule: dict[str, Counter[str]] = defaultdict(Counter)
    counts: Counter[str] = Counter()
    for (form, lemma, pos, morph), n in shortened.items():
        counts[form] += n
        found = own.candidates(form, lemma, morph) or other.candidates(form, lemma, morph)
        if found:
            corpus[form][found[0][0]] += n
        elif (built := stem_rule(form, lemma, pos, morph)) is not None:
            rule[form][built] += n

    rows = []
    for form in sorted(counts):
        if corpus[form]:
            rows.append(AbbrevRow(form, _best(corpus[form]), counts[form], "corpus"))
        elif rule[form]:
            rows.append(AbbrevRow(form, _best(rule[form]), counts[form], "rule"))
    return rows


def build_elis_rows(verses: Iterable[ElisVerse]) -> list[AbbrevRow]:
    """Proposed rows (status rule) for today's abbreviated spellings: the closest full
    spelling printed elsewhere in the same Bible."""
    plain: Counter[str] = Counter()
    shortened: Counter[str] = Counter()
    for verse in verses:
        for word in verse.words:
            key = table_key(word.form)
            (shortened if is_abbreviated(key) else plain)[key] += 1
    full = _FullSpellings(plain)
    rows = []
    for form in sorted(shortened):
        found = full.todays_candidates(form)
        if found:
            rows.append(AbbrevRow(form, found[0][0], shortened[form], "rule"))
    return rows
