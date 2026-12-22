"""Streaming reader for the PROIEL and TOROT treebank XML."""
from __future__ import annotations

import json
import re
import xml.etree.ElementTree as ET
from collections.abc import Iterator
from dataclasses import dataclass, field
from pathlib import Path

from iskoni_data.refs import Ref, treebank_ref

FIELDS = ("form", "lemma", "pos", "morph", "citation")
# Latin letters that look like Cyrillic ones. A few digitized words carry them (Zographensis's
# "xлѣби" in MATT 4.3, the lemma "нeдѫжьнъ" beside "недѫжьнъ"), which breaks their keys,
# search, dictionary entries and difference types.
LOOKALIKES = str.maketrans(
    "aceiopsxyABCEHIKMOPSTXY",
    "\u0430\u0441\u0435\u0456\u043e\u0440\u0455\u0445\u0443"
    "\u0410\u0412\u0421\u0415\u041d\u0406\u041a\u041c\u041e\u0420\u0405\u0422\u0425\u0423")
CYRILLIC = re.compile("[\u0400-\u052F\u2DE0-\u2DFF\uA640-\uA69F]")


@dataclass(frozen=True)
class OldToken:
    id: str               # "zogr:3523813"
    source: str           # "zogr"
    form: str             # manuscript form, byte for byte
    lemma: str            # "отьць"; homograph marks kept: "миръ#2"
    pos: str              # "Nb"
    morph: str            # 10 characters: "-s---mv--i"
    ref: Ref              # from citation-part, in the source's own numbering
    citation: str         # citation-part with U+FEFF removed
    before: str           # presentation-before, or ""
    after: str            # presentation-after, or ""
    greek_id: str | None  # "greek-nt:269717"


@dataclass(frozen=True)
class GreekToken:
    id: str
    form: str
    lemma: str
    pos: str
    morph: str


@dataclass(frozen=True)
class TextInfo:
    id: str
    title: str
    fields: dict[str, str]   # <source> header fields, e.g. printed-text-editor


@dataclass
class Corrections:
    """Fixes to treebank data, by token ID; see data-src/treebank/corrections.json. An entry
    whose "to" is its "from" changes nothing: it keeps a value on purpose, its note saying why,
    and like any entry it stops the build if the source's value changes. A form corrected to ""
    drops the word, for text that isn't the manuscript's, such as a later reader's note."""
    by_token: dict[str, list[dict[str, str]]] = field(default_factory=dict)
    used: set[str] = field(default_factory=set)      # token IDs a reader has met

    def apply(self, token_id: str, values: dict[str, str]) -> None:
        fixes = self.by_token.get(token_id, ())
        if fixes:
            self.used.add(token_id)
        for fix in fixes:
            name = fix["field"]
            if values[name] != fix["from"]:
                raise ValueError(
                    f"stale correction for {token_id} {name}: expected {fix['from']!r}, "
                    f"the source now has {values[name]!r} ({fix.get('note', '')})")
            values[name] = fix["to"]

    def unused(self) -> list[str]:
        """The corrections for words no reader has met: "token field (note)", in file order."""
        return [f"{token} {fix['field']} ({fix.get('note', '')})"
                for token, fixes in self.by_token.items() if token not in self.used
                for fix in fixes]


def load_corrections(path: Path) -> Corrections:
    fixes = json.loads(path.read_text("utf-8"))
    corrections = Corrections()
    for fix in fixes:
        if fix["field"] not in FIELDS:
            raise ValueError(f"correction for {fix['token']}: unknown field {fix['field']!r}")
        corrections.by_token.setdefault(fix["token"], []).append(fix)
    return corrections


def cyrillic(text: str) -> str:
    """`text` with its Latin look-alikes read as the Cyrillic letters they stand for, if it has a
    Cyrillic letter; a string with none, such as the placeholder lemma FIXME, is left as it is."""
    return text.translate(LOOKALIKES) if CYRILLIC.search(text) else text


def cyrillic_words(text: str) -> str:
    """`text` with each of its words read as `cyrillic` reads one, for the text around a word:
    Zographensis's mark "з҃ач" is sometimes written with a Latin a, and a Latin word beside it
    keeps its letters."""
    return re.sub(r"\S+", lambda m: cyrillic(m.group()), text)


def _clean(citation: str) -> str:
    return citation.replace("﻿", "").strip()


def read_treebank(path: Path, corrections: Corrections | None = None) -> Iterator[OldToken]:
    """Every word of every <source> in the file, in document order. Empty tokens, and words a
    correction drops, are skipped."""
    source = prefix = None
    for event, el in ET.iterparse(path, events=("start", "end")):
        if event == "start":
            if el.tag == "source":
                source, prefix = el.get("id"), el.get("alignment-id")
            continue
        if el.tag == "token":
            a = el.attrib
            if a.get("empty-token-sort") is None and a.get("form") is not None:
                token_id = f"{source}:{a['id']}"
                values = {"form": a["form"], "lemma": a.get("lemma", ""),
                          "pos": a.get("part-of-speech", ""), "morph": a.get("morphology", ""),
                          "citation": _clean(a.get("citation-part", ""))}
                if corrections is not None:
                    corrections.apply(token_id, values)
                if not values["form"]:
                    el.clear()
                    continue
                values["form"], values["lemma"] = cyrillic(values["form"]), cyrillic(values["lemma"])
                ref = treebank_ref(values["citation"], source)
                if ref is None:
                    raise ValueError(f"{token_id}: citation-part {values['citation']!r} "
                                     "names no verse")
                link = a.get("alignment-id")
                yield OldToken(token_id, source, values["form"], values["lemma"], values["pos"],
                               values["morph"], ref, values["citation"],
                               cyrillic_words(a.get("presentation-before", "")),
                               cyrillic_words(a.get("presentation-after", "")),
                               f"{prefix}:{link}" if prefix and link else None)
            el.clear()
        elif el.tag == "sentence":
            el.clear()


def read_spellings(path: Path) -> Iterator[tuple[str, str, str]]:
    """(form, lemma, morph) of every word, for texts cited by something other than verses.

    Codex Suprasliensis is read this way: its full spellings help write out the Gospels' and
    the Psalter's abbreviations.
    """
    for _, el in ET.iterparse(path):
        if el.tag == "token":
            a = el.attrib
            if a.get("empty-token-sort") is None and a.get("form") is not None:
                yield cyrillic(a["form"]), cyrillic(a.get("lemma", "")), a.get("morphology", "")
            el.clear()
        elif el.tag == "sentence":
            el.clear()


def read_lemmas(path: Path) -> set[tuple[str, str]]:
    """(lemma, part of speech) of every dictionary word of a treebank file."""
    found = set()
    for _, el in ET.iterparse(path):
        if el.tag == "token":
            if el.get("empty-token-sort") is None and el.get("lemma"):
                found.add((cyrillic(el.get("lemma")), el.get("part-of-speech", "")))
            el.clear()
        elif el.tag == "sentence":
            el.clear()
    return found


def read_source_info(path: Path) -> TextInfo:
    """The header fields of the file's first <source>: title, license, editors and so on."""
    depth = 0
    source_depth = None
    source_id = ""
    fields: dict[str, str] = {}
    for event, el in ET.iterparse(path, events=("start", "end")):
        if event == "start":
            depth += 1
            if el.tag == "source" and source_depth is None:
                source_depth, source_id = depth, el.get("id", "")
            elif source_depth is not None and el.tag == "div":
                break
            continue
        if source_depth is not None and depth == source_depth + 1:
            fields[el.tag] = (el.text or "").strip()
        depth -= 1
    return TextInfo(source_id, fields.get("title", ""), fields)


def read_greek(path: Path, wanted: set[str]) -> dict[str, GreekToken]:
    """The Greek tokens whose IDs ("greek-nt:269717") are wanted."""
    found: dict[str, GreekToken] = {}
    source = None
    for event, el in ET.iterparse(path, events=("start", "end")):
        if event == "start":
            if el.tag == "source":
                source = el.get("id")
            continue
        if el.tag == "token":
            token_id = f"{source}:{el.get('id')}"
            if token_id in wanted and el.get("form") is not None:
                found[token_id] = GreekToken(token_id, el.get("form"), el.get("lemma", ""),
                                             el.get("part-of-speech", ""),
                                             el.get("morphology", ""))
            el.clear()
        elif el.tag == "sentence":
            el.clear()
    return found
