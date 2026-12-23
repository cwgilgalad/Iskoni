"""Abbreviated spellings and their written-out forms.

Manuscripts and today's books shorten frequent and holy words under a titlo or with a
superscript letter: ѡ҃че for отьче, г҃ь for господь. A table maps each abbreviated spelling
to a written-out form, and a status says where that form came from:

- corpus: the most frequent full spelling of the same word, in the same grammatical form, in
  the manuscripts, or else in Codex Suprasliensis, which the row then names as its source;
- rule: built from the dictionary form by `stem_rule`;
- draft: written by hand by the builder;
- checked, exception: confirmed or written by a reviewer.

The public app shows corpus, checked and exception forms. It shows rule and draft forms only
in the review build, until a reviewer checks them.

One spelling can shorten different words and forms: б҃гви is богови (to God) in MATT 22.21 and
благослови (he blessed) in MARK 6.41. The manuscripts' table therefore names the dictionary
word and grammar of each generated row, and a word is written out by the row for its own word
and grammar. A row that names neither, such as one written by hand, holds for every word its
spelling shortens.

Today's words have no dictionary forms, so a full spelling that fits an abbreviation's letters
cannot be shown to be the same word: holy names are almost never printed in full, and the
nearest fit is often another word (гдⷭ҇ь fits го́рдость). Today's generated rows are therefore
proposals, with status rule, until a reviewer checks them.
"""
from __future__ import annotations

import re
import unicodedata
from collections import Counter, defaultdict
from collections.abc import Collection, Iterable, Iterator, Mapping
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
WORD_HEADER = ("form", "lemma", "morph", "expansion", "source", "count", "status")  # manuscripts'

TITLO = "\u0483"
POKRYTIE = "\u0487"
EDITION_TITLOS = "\ua66f\u0346"   # the Suprasliensis edition's titlo: vzmet, bridge above
_ABBREVIATION_MARKS = frozenset({TITLO, POKRYTIE, *EDITION_TITLOS, *SUPERSCRIPTS})
_ENDING_LETTERS = "ъьаꙗоеѥиꙑѫѧ"     # the letters a dictionary form ends in
_VOWELS = frozenset("".join(mark_key(c) for c in _ENDING_LETTERS + "ѣоуюѭѩ"))
_JERS = tuple(mark_key(c) for c in "ъь")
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
        if not found and len(k) > 1 and k[-1] not in _JERS:
            found = [(form, count) for jer in _JERS
                     for form, m, count in self.by_ends.get((k[0], jer), ())
                     if m[-2] == k[-1] and 1 <= len(m) - len(k) <= 5
                     and _is_subsequence(k, m)]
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
    and last letters, holds all its letters in order, and is one to five letters longer. When
    none does, the abbreviation may have left out the word's last ъ or ь as well, as и҃с does
    for исоусъ: then a full spelling whose last letter but that one is the abbreviation's last
    qualifies.
    """
    return _FullSpellings(plain).candidates(abbr)


def _is_citation_form(pos: str, morph: str) -> bool:
    if pos.startswith("V"):
        return morph[3:4] == "n"                         # infinitive
    return morph[6:7] == "n" and morph[1:2] == "s"       # nominative singular


def _match(k: str, m: str, leftmost: bool) -> tuple[int, int]:
    """How many of the letters of `k` match `m` in order, from k[0] at m[0], each next letter
    at its first (or last) place after the one before, and the index in `m` of the last match."""
    at = 0
    for i in range(1, len(k)):
        found = m.find(k[i], at + 1) if leftmost else m.rfind(k[i], at + 1)
        if found < 0:
            return i, at
        at = found
    return len(k), at


def stem_rule(abbr: str, lemma: str, pos: str, morph: str) -> str | None:
    """Write out a word the manuscripts never spell in full, from its dictionary form.

    The abbreviation's first letter must be the stem's; its other letters are matched in the
    stem as far right as possible, and what is left over is the ending, kept in the letters
    the abbreviation writes it in (оу, ꙑ). Where matching so far right jumps over consonants
    that the abbreviation writes later, they are the stem's, and the letters are matched as far
    left as possible instead: бл҃агте is благословите, its л not the second л of благослови.

    Nothing is built when a letter left over is one the stem still has after the last letter
    matched: the abbreviation spells the stem otherwise than the dictionary (е҃внꙉлие writes ꙉ
    where евангелиѥ has г), and its ending cannot be placed. Letters the dictionary form marks
    optional are left out: христ(ос)овъ is христовъ.
    """
    word = re.sub(r"\(.*?\)", "", unicodedata.normalize("NFC", lemma.split("#", 1)[0]).lower())
    if pos.startswith("V"):
        stem = word.removesuffix("ти")
    else:
        stem = word.rstrip(_ENDING_LETTERS)
    k, m = mark_key(abbr), mark_key(stem)
    if not k or not m or k[0] != m[0]:
        return None
    j, at = _match(k, m, leftmost=False)
    j_left, at_left = _match(k, m, leftmost=True)
    if not set(k[j:j_left]) <= _VOWELS:     # a vowel there may begin the ending, as in г҃лааше
        j, at = j_left, at_left
    if j == len(k):
        return word if _is_citation_form(pos, morph) else None
    if any(c in m[at + 1:] for c in k[j:]):
        return None
    return stem + _written_ending(abbr, k[j:])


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
    lemma: str = ""   # the dictionary word and grammar the row is for; both empty: every word
    morph: str = ""
    source: str = ""  # the text the expansion was taken from, if not the manuscripts': supr


Key = tuple[str, str, str]


def _key(row: AbbrevRow) -> Key:
    return table_key(row.form), row.lemma, row.morph


class AbbrevTable:
    """Abbreviated spellings and their written-out forms, looked up case-insensitively."""

    def __init__(self) -> None:
        self._rows: dict[Key, AbbrevRow] = {}

    @classmethod
    def from_rows(cls, rows: Iterable[AbbrevRow]) -> AbbrevTable:
        table = cls()
        for row in rows:
            _check(row)
            key = _key(row)
            if key in table._rows:
                raise ValueError(f"two rows for the abbreviation {_name(row)}")
            table._rows[key] = row
        _check_words(table._rows.values())
        return table

    @classmethod
    def load(cls, path: Path) -> AbbrevTable:
        lines = path.read_text("utf-8").splitlines()
        header = tuple(lines[0].split("\t")) if lines else ()
        if header not in (HEADER, WORD_HEADER):
            raise ValueError(f"{path}: the first line must be {'\t'.join(HEADER)!r} "
                             f"or {'\t'.join(WORD_HEADER)!r}")
        rows = []
        for number, line in enumerate(lines[1:], start=2):
            if not line.strip():
                continue
            values = line.split("\t")
            if len(values) != len(header) or not values[header.index("count")].isdigit():
                raise ValueError(f"{path}:{number}: expected {', '.join(header)}, separated by "
                                 f"tabs; got {line!r}")
            f = dict(zip(header, values, strict=True))
            rows.append(AbbrevRow(f["form"], f["expansion"], int(f["count"]), f["status"],
                                  f.get("lemma", ""), f.get("morph", ""), f.get("source", "")))
        try:
            return cls.from_rows(rows)
        except ValueError as e:
            raise ValueError(f"{path}: {e}") from None

    def save(self, path: Path) -> None:
        """Write the table, with the word and grammar columns if any row names a word."""
        header = WORD_HEADER if any(row.lemma for row in self._rows.values()) else HEADER
        lines = ["\t".join(header)]
        for row in sorted(self._rows.values(), key=lambda r: (r.form, r.lemma, r.morph)):
            f = {"form": row.form, "lemma": row.lemma, "morph": row.morph,
                 "expansion": row.expansion, "count": str(row.count), "status": row.status,
                 "source": row.source}
            lines.append("\t".join(f[name] for name in header))
        path.write_text("\n".join(lines) + "\n", "utf-8", newline="\n")

    def rows(self) -> Iterator[AbbrevRow]:
        return iter(list(self._rows.values()))

    def lookup(self, form: str, lemma: str = "", morph: str = "") -> AbbrevRow | None:
        """The row for this spelling of this dictionary word and grammar, else the row for the
        spelling that names no word."""
        key = table_key(form)
        return self._rows.get((key, lemma, morph)) or self._rows.get((key, "", ""))

    def merge_generated(self, rows: Iterable[AbbrevRow]) -> None:
        """Take in freshly generated rows.

        Draft, checked and exception rows are never replaced, and one that names no word covers
        its spelling for every word. Generated rows (corpus, rule) are all replaced by the new
        ones, so a spelling the sources no longer have drops out.
        """
        kept = {key: row for key, row in self._rows.items() if row.status not in GENERATED}
        covered = {form for form, lemma, _ in kept if not lemma}
        new: dict[Key, AbbrevRow] = {}
        for row in rows:
            _check(row)
            key = _key(row)
            if key in new:
                raise ValueError(f"two generated rows for the abbreviation {_name(row)}")
            if key not in kept and key[0] not in covered:
                new[key] = row
        merged = {**new, **kept}
        _check_words(merged.values())
        self._rows = merged


def _name(row: AbbrevRow) -> str:
    return f"{row.form!r} of {row.lemma} {row.morph}" if row.lemma else repr(row.form)


def _check(row: AbbrevRow) -> None:
    if row.status not in STATUSES:
        raise ValueError(f"unknown status {row.status!r} for {row.form!r}; "
                         f"use one of {', '.join(STATUSES)}")
    for value in (row.form, row.expansion):
        if not value or any(c in value for c in "\t\r\n"):
            raise ValueError(f"empty value, tab or line break in the row for {row.form!r}")
    if any(c in value for value in (row.lemma, row.morph) for c in "\t\r\n"):
        raise ValueError(f"tab or line break in the word or grammar of {row.form!r}")
    if bool(row.lemma) != bool(row.morph):
        raise ValueError(f"the row for {row.form!r} names a dictionary word or a grammar, "
                         f"not both")
    if row.count < 0:
        raise ValueError(f"negative count for {row.form!r}")


def _check_words(rows: Iterable[AbbrevRow]) -> None:
    """In a table whose rows name words, every generated row names its word and grammar."""
    rows = list(rows)
    if any(row.lemma for row in rows):
        for row in rows:
            if row.status in GENERATED and not row.lemma:
                raise ValueError(f"the {row.status} row for {row.form!r} must name its dictionary "
                                 f"word and grammar, as the table's other rows do")


def _best(votes: Counter[str]) -> str:
    return min(votes, key=lambda form: (-votes[form], form))


class _FullSpellingsByWord:
    """Full spellings grouped by dictionary word and grammar."""

    def __init__(self) -> None:
        self.by_word: dict[tuple[str, str], Counter[str]] = defaultdict(Counter)

    def add(self, form: str, lemma: str, morph: str) -> None:
        self.by_word[lemma, morph][form] += 1

    def candidates(self, form: str, lemma: str, morph: str) -> list[tuple[str, int]]:
        spellings = self.by_word.get((lemma, morph))
        return candidates(form, spellings) if spellings else []


def load_shortened(path: Path) -> frozenset[str]:
    """Spellings the editions write shortened without a titlo (дадовъ for давꙑдовъ), one a
    line; # starts a comment. They are never taken as a word's full spelling."""
    found = set()
    for line in path.read_text("utf-8").splitlines():
        spelling = line.split("#", 1)[0].strip()
        if spelling:
            found.add(table_key(spelling))
    return frozenset(found)


def _with_the_old_yery(form: str, full: str) -> str:
    """`full` with ꙑ for the ы that some editions print, unless the manuscript form has ы too."""
    return full if "ы" in form else full.replace("ы", "ꙑ")


def build_old_rows(tokens: Iterable[OldToken],
                   more: Mapping[str, Iterable[tuple[str, str, str]]] | None = None,
                   shortened: Collection[str] = frozenset()) -> list[AbbrevRow]:
    """Rows for the manuscripts' abbreviated spellings: one for each spelling of each
    dictionary word in each grammatical form.

    A row takes the most frequent full spelling of the same word with the same grammar (status
    corpus): the texts' own spellings first, then those of each text in `more`, in turn, which
    maps a text id to the (form, lemma, morph) of its words; a row taken from one of those
    names it as its source. A spelling of another grammar is never taken, nor
    one in `shortened`, which the editions write shortened without a titlo: if no manuscript
    writes the word out in that grammar, the row takes the form `stem_rule` builds (status
    rule), for a reviewer to check. Numerals are not abbreviations.
    """
    own = _FullSpellingsByWord()
    others = {text: _FullSpellingsByWord() for text in more or {}}
    abbreviated: Counter[Key] = Counter()
    poses: dict[Key, Counter[str]] = defaultdict(Counter)
    for t in tokens:
        if t.pos in NUMERAL_POS:
            continue
        key = table_key(t.form)
        if is_abbreviated(key):
            abbreviated[key, t.lemma, t.morph] += 1
            poses[key, t.lemma, t.morph][t.pos] += 1
        elif key not in shortened:
            own.add(key, t.lemma, t.morph)
    for text, spellings in (more or {}).items():
        for form, lemma, morph in spellings:
            key = table_key(form)
            if not is_abbreviated(key) and key not in shortened:
                others[text].add(key, lemma, morph)

    rows = []
    for (form, lemma, morph), n in sorted(abbreviated.items()):
        for source, full in (("", own), *others.items()):
            if found := full.candidates(form, lemma, morph):
                rows.append(AbbrevRow(form, _with_the_old_yery(form, found[0][0]), n, "corpus",
                                      lemma, morph, source))
                break
        else:
            pos = _best(poses[form, lemma, morph])
            if (built := stem_rule(form, lemma, pos, morph)) is not None:
                rows.append(AbbrevRow(form, built, n, "rule", lemma, morph))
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
