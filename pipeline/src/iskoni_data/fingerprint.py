"""The fingerprint of one of our content items, as app/scripts/fingerprint.mjs computes it.

It is the first 16 hex digits of the SHA-256 of the item's canonical JSON, leaving out the item's
own top-level "status" and "checked". Canonical JSON sorts every object's keys by code point
(which is what Python's `sort_keys` does, and what JavaScript's default sort does not), has no
spaces, and writes non-ASCII letters as they are. A hashed item holds no floats, since the two
languages write them differently. pipeline/tests/vectors/fingerprint.json holds the cases both
implementations read.
"""
from __future__ import annotations

import hashlib
import json
from collections.abc import Mapping

DIGITS = 16
LEFT_OUT = ("status", "checked")


def _no_floats(value: object) -> None:
    if isinstance(value, float):
        raise TypeError(f"a hashed item holds no floats, but it holds {value!r}")
    if isinstance(value, Mapping):
        for v in value.values():
            _no_floats(v)
    elif isinstance(value, list | tuple):
        for v in value:
            _no_floats(v)


def canonical(value: object) -> str:
    """The canonical JSON of a value: keys sorted by code point, no spaces, UTF-8 letters raw."""
    _no_floats(value)
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"), sort_keys=True)


def fingerprint(item: Mapping) -> str:
    """The item's fingerprint: 16 hex digits."""
    kept = {k: v for k, v in item.items() if k not in LEFT_OUT}
    return hashlib.sha256(canonical(kept).encode("utf-8")).hexdigest()[:DIGITS]
