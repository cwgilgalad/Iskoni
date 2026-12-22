"""Writing the data bundles, and the records they are made of.

Every file is checked against its JSON Schema (pipeline/schemas/) before it is written, and
written as compact JSON with sorted keys, so a rebuild from the same sources gives the same
bytes. Every file carries "schema": 1, and records leave out optional fields that are empty.
"""
from __future__ import annotations

import json
from collections.abc import Mapping, Sequence
from itertools import pairwise
from pathlib import Path

from jsonschema import Draft202012Validator

from iskoni_data.align.words import CarriedTag, NewWord, OldWord, Pair
from iskoni_data.ids import lemma_id
from iskoni_data.lexicon import LexiconEntry
from iskoni_data.readers.elis import ElisVerse
from iskoni_data.readers.treebank import GreekToken
from iskoni_data.text.fold import fold

SCHEMA_VERSION = 1
SCHEMAS = Path("pipeline/schemas")      # under the repository root
SCORE_DIGITS = 3
_DEFS = "#/$defs/"


def dumps(data: object) -> str:
    return json.dumps(data, ensure_ascii=False, separators=(",", ":"), sort_keys=True)


def _inline(node: object, defs: Mapping[str, object]) -> object:
    """The schema with each local reference ("#/$defs/name") replaced by what it names,
    which makes validating much faster."""
    if isinstance(node, dict):
        ref = node.get("$ref")
        if isinstance(ref, str) and ref.startswith(_DEFS):
            if len(node) != 1:
                raise ValueError(f"a $ref with other keywords beside it: {sorted(node)}")
            return _inline(defs[ref.removeprefix(_DEFS)], defs)
        return {k: _inline(v, defs) for k, v in node.items() if k != "$defs"}
    if isinstance(node, list):
        return [_inline(x, defs) for x in node]
    return node


def load_validator(schemas: Path, schema: str) -> Draft202012Validator:
    """The validator of schemas/<schema>.schema.json, its references inlined."""
    loaded = json.loads((schemas / f"{schema}.schema.json").read_text("utf-8"))
    return Draft202012Validator(_inline(loaded, loaded.get("$defs", {})))


class BundleWriter:
    """Writes the bundles under one folder (out/data), each validated against its schema."""

    def __init__(self, root: Path, schemas: Path) -> None:
        self.root = root
        self.schemas = schemas
        self.written: list[Path] = []
        self._validators: dict[str, Draft202012Validator] = {}

    def validator(self, schema: str) -> Draft202012Validator:
        if schema not in self._validators:
            self._validators[schema] = load_validator(self.schemas, schema)
        return self._validators[schema]

    def write(self, rel: str, schema: str, body: Mapping[str, object]) -> Path:
        """Write {"schema": 1, **body} to root/rel; raises ValidationError, writing nothing,
        if the schema rejects it."""
        data = {"schema": SCHEMA_VERSION, **body}
        self.validator(schema).validate(data)
        path = self.root / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(dumps(data), "utf-8", newline="\n")
        self.written.append(path)
        return path


def _with(record: dict, **optional: object) -> dict:
    """The record, plus each optional field that isn't empty."""
    record.update((k, v) for k, v in optional.items() if v not in (None, "", [], {}))
    return record


# Text after a word that joins it to the next: a hyphen alone, or an opening bracket
_HYPHEN = "-"
_OPENING = ("(", "[")


def spaced(words: list[dict]) -> list[dict]:
    """The words of one verse group, each set apart from the next. The treebank gives a
    sentence's last word no space after it, and today's text none after a verse's last word, so
    such a word gets one, unless a hyphen or an opening bracket joins it to the next word."""
    for word, following in pairwise(words):
        after = word.get("a", "")
        joined = after == _HYPHEN or after.endswith(_OPENING)
        if not (after[-1:].isspace() or following.get("b", "")[:1].isspace() or joined):
            word["a"] = after + " "
    return words


def old_word(w: OldWord) -> dict:
    t = w.token
    return _with({"id": t.id, "ms": t.form, "rd": w.rd, "k": w.key,
                  "l": lemma_id(t.lemma, t.pos), "p": t.pos, "m": t.morph},
                 rs=None if w.rs == "plain" else w.rs, rsrc=w.source, g=t.greek_id,
                 b=t.before, a=t.after)


def todays_word(n: NewWord) -> dict:
    w = n.word
    return _with({"id": w.id, "f": w.form, "k": fold(n.shown)},
                 e=n.expanded, es=None if n.es == "plain" else n.es, b=w.before, a=w.after)


def greek_word(g: GreekToken) -> dict:
    return {"f": g.form, "l": g.lemma, "p": g.pos, "m": g.morph}


def elis_unit(refs: Sequence[str], verses: Sequence[ElisVerse],
              news: Mapping[str, NewWord]) -> dict:
    """One group of today's verses; markers and variants count words across its verses."""
    words: list[dict] = []
    markers: list[dict] = []
    variants: list[dict] = []
    for v in verses:
        offset = len(words)
        markers += [_with({"kind": m.kind, "at": offset + m.at}, n=m.n,
                          text=m.text if m.kind == "other" else None) for m in v.markers]
        variants += [{"text": x.text, "at": offset + x.at} for x in v.variants]
        words += [todays_word(news[w.id]) for w in v.words]
    return _with({"refs": list(refs), "src": [v.label for v in verses], "w": spaced(words)},
                 markers=markers, variants=variants)


def pair(p: Pair) -> dict:
    return {"o": list(p.old), "n": list(p.new), "t": p.type, "by": p.by,
            "s": round(p.score, SCORE_DIGITS)}


def tag(t: CarriedTag) -> dict:
    """A tag; `from` is left out for a word with no old match."""
    return _with({"l": t.lemma_id, "p": t.pos, "m": t.morph, "s": round(t.score, SCORE_DIGITS),
                  "t": t.type}, **{"from": t.source})


def lexicon_entry(e: LexiconEntry) -> dict:
    return _with({"lemma": e.lemma, "hw": e.hw, "p": e.pos, "freq": e.freq, "rank": e.rank},
                 greek=[[g, n] for g, n in e.greek], usually=e.usually, src=e.src)


def occurrence_shard(lid: str) -> str:
    """The occurrence shard of a lemma id: its characters 2-3."""
    return lid[1:3]
