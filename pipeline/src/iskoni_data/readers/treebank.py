"""Streaming reader for the PROIEL and TOROT treebank XML."""
from __future__ import annotations

import json
import xml.etree.ElementTree as ET
from collections.abc import Iterator
from dataclasses import dataclass, field
from pathlib import Path

from iskoni_data.refs import Ref, treebank_ref

FIELDS = ("form", "lemma", "pos", "morph", "citation")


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
    """Fixes to treebank data, by token ID; see data-src/treebank/corrections.json."""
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


def _clean(citation: str) -> str:
    return citation.replace("﻿", "").strip()


def read_treebank(path: Path, corrections: Corrections | None = None) -> Iterator[OldToken]:
    """Every word of every <source> in the file, in document order. Empty tokens are skipped."""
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
                ref = treebank_ref(values["citation"], source)
                if ref is None:
                    raise ValueError(f"{token_id}: citation-part {values['citation']!r} "
                                     "names no verse")
                link = a.get("alignment-id")
                yield OldToken(token_id, source, values["form"], values["lemma"], values["pos"],
                               values["morph"], ref, values["citation"],
                               a.get("presentation-before", ""), a.get("presentation-after", ""),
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
                yield a["form"], a.get("lemma", ""), a.get("morphology", "")
            el.clear()
        elif el.tag == "sentence":
            el.clear()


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
