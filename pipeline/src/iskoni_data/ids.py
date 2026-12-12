"""Stable ids for lemmas, shared by the word links and the lexicon."""
from __future__ import annotations

import hashlib
import unicodedata


def lemma_id(lemma: str, pos: str) -> str:
    """"L" and the first 10 hex digits of SHA-256 over "lemma|pos", the lemma in NFC."""
    text = f"{unicodedata.normalize('NFC', lemma)}|{pos}"
    return "L" + hashlib.sha256(text.encode("utf-8")).hexdigest()[:10]
