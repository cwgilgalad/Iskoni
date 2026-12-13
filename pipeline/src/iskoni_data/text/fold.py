"""Mark keys and search keys for Slavonic words.

`mark_key` keeps the letters as written, without marks, case or graphic variants: two
spellings with equal mark keys differ only in marks (the "Marks" difference type).
`fold` goes further and evens out sound changes: it is the key for search and alignment.

These tables and their order are a contract: tests/vectors/fold.json pins them, and the
app's TypeScript fold must pass the same vectors.
"""
from __future__ import annotations

import unicodedata

# Combining (superscript) letters -> the letters they stand for.
SUPERSCRIPTS: dict[str, str] = {
    **{chr(0x2DE0 + i): letter for i, letter in enumerate(
        ["б", "в", "г", "д", "ж", "з", "к", "л", "м", "н", "о", "п", "р", "с", "т", "х",
         "ц", "ч", "ш", "щ", "ѳ"])},
    "ⷵ": "ст", "ⷶ": "а", "ⷷ": "е", "ⷸ": "ꙉ", "ⷹ": "у", "ⷺ": "ѣ",
    "ⷻ": "ю", "ⷼ": "ꙗ", "ⷽ": "ѧ", "ⷾ": "ѫ", "ⷿ": "ѭ",
    "ꙴ": "є", "ꙵ": "і", "ꙶ": "ї", "ꙷ": "у", "ꙸ": "ъ", "ꙹ": "ы",
    "ꙺ": "ь", "ꙻ": "ѡ", "ꚞ": "ф", "ꚟ": "є",
}

# Graphic variants of one letter, applied letter by letter, then ѿ -> от and оу -> у.
VARIANTS: dict[str, str] = {
    "ѡ": "о", "ѻ": "о", "ꙍ": "о", "ᲂ": "о",
    "ꙋ": "у", "ѹ": "у", "ᲈ": "у",
    "є": "е",
    "і": "и", "ї": "и", "ꙇ": "и",
    "ꙑ": "ы", "ꙁ": "з", "ꙃ": "ѕ",
    "ᲀ": "в", "ᲁ": "д", "ᲃ": "с", "ᲄ": "т", "ᲅ": "т", "ᲆ": "ъ", "ᲇ": "ѣ",
}
_VARIANT_PAIRS = (("ѿ", "от"), ("оу", "у"))

# Sound changes evened out for search. ѵ is handled apart: в after а or е, otherwise и.
SOUNDS: dict[str, str] = {
    "ѫ": "у", "ѭ": "ю", "ѧ": "я", "ѩ": "я", "ꙗ": "я", "ѥ": "е", "ѣ": "е",
    "ѳ": "ф", "ѯ": "кс", "ѱ": "пс", "ѕ": "з", "ꙉ": "г",
}

_SUPERSCRIPT_TABLE = str.maketrans(SUPERSCRIPTS)
_VARIANT_TABLE = str.maketrans(VARIANTS)
_SOUND_TABLE = str.maketrans(SOUNDS)


def mark_key(form: str) -> str:
    s = unicodedata.normalize("NFD", form).translate(_SUPERSCRIPT_TABLE)
    s = "".join(c for c in s if unicodedata.category(c) not in ("Mn", "Me"))
    s = s.lower().translate(_VARIANT_TABLE)
    for old, new in _VARIANT_PAIRS:
        s = s.replace(old, new)
    s = "".join(c for c in s if unicodedata.category(c).startswith("L"))
    return unicodedata.normalize("NFC", s)


def fold(form: str) -> str:
    return fold_keeping_jers(form).replace("ъ", "").replace("ь", "")


def fold_keeping_jers(form: str) -> str:
    """`fold` with ъ and ь kept, for the changes that speak a jer as a vowel."""
    s = mark_key(form)
    s = "".join(("в" if i and s[i - 1] in "ае" else "и") if c == "ѵ" else c
                for i, c in enumerate(s))
    return s.translate(_SOUND_TABLE).replace("шт", "щ")
