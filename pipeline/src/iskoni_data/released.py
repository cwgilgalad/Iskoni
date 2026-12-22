"""The ids of the words in released versions, and the check that no later build loses one.

A learner's saved card names its word by id, and the app doesn't move saved cards. So an id that
was ever released must stay, and no migration excuses it: if one ever has to change, the app must
first learn to move the cards."""
from __future__ import annotations

import json
from collections import defaultdict
from collections.abc import Iterable, Mapping
from pathlib import Path

RELEASED = "data-src/public/released-ids.json"


def _numbers(ids: Iterable[str]) -> dict[str, list[int]]:
    """The numbers of ids like zogr:12, sorted, by what comes before the colon."""
    out: dict[str, set[int]] = defaultdict(set)
    for i in ids:
        head, n = i.rsplit(":", 1)
        out[head].add(int(n))
    return {head: sorted(ns) for head, ns in sorted(out.items())}


def _ranges(numbers: list[int]) -> list[list[int]]:
    out: list[list[int]] = []
    for n in numbers:
        if out and n == out[-1][1] + 1:
            out[-1][1] = n
        else:
            out.append([n, n])
    return out


def pack(manifest: Mapping) -> dict:
    """A manifest's ids, small: a manuscript's word ids as ranges of their numbers, and today's
    as how many words each verse has, since those are numbered from 1."""
    words: dict[str, object] = {}
    for source, ids in manifest["words"].items():
        numbers = _numbers(ids)
        if source == "elis":
            for ref, ns in numbers.items():
                if ns != list(range(1, len(ns) + 1)):
                    raise ValueError(f"the words of {ref} aren't numbered from 1 with none left out")
            words[source] = {ref: len(ns) for ref, ns in numbers.items()}
        else:
            words[source] = _ranges(numbers.get(source, []))
    return {"lemmas": sorted(manifest["lemmas"]), "words": words}


def _word_ids(released: Mapping) -> dict[str, list[str]]:
    """The word ids that `pack` packed, by source."""
    return {source: [f"{ref}:{n}" for ref, count in packed.items() for n in range(1, count + 1)]
            if source == "elis" else
            [f"{source}:{n}" for first, last in packed for n in range(first, last + 1)]
            for source, packed in released["words"].items()}


def vanished(released: Mapping, manifest: Mapping) -> list[str]:
    """The released ids that a build's manifest lacks, sorted."""
    now = {*manifest["lemmas"], *(i for ids in manifest["words"].values() for i in ids)}
    before = {*released["lemmas"], *(i for ids in _word_ids(released).values() for i in ids)}
    return sorted(before - now)


def add_release(released: Mapping | None, manifest: Mapping, release: str) -> dict:
    """The released ids with those of `release`'s build added; every id already there stays."""
    if released is None:
        return {"releases": [release], **pack(manifest)}
    words = {source: set(ids) for source, ids in _word_ids(released).items()}
    for source, ids in manifest["words"].items():
        words.setdefault(source, set()).update(ids)
    every = {"lemmas": {*released["lemmas"], *manifest["lemmas"]}, "words": words}
    releases = [*released["releases"], *([] if release in released["releases"] else [release])]
    return {"releases": releases, **pack(every)}


def read_released(repo: Path) -> dict | None:
    path = repo / RELEASED
    return json.loads(path.read_text("utf-8")) if path.is_file() else None


def write_released(repo: Path, released: Mapping) -> Path:
    path = repo / RELEASED
    path.write_text(json.dumps(released, ensure_ascii=False, separators=(",", ":")) + "\n",
                    "utf-8", newline="\n")
    return path


def problems(repo: Path, manifest: Mapping) -> list[str]:
    """One line for each released id that a build of every chapter lacks. A build of some chapters
    has only their ids, so it isn't checked."""
    if manifest["only"] is not None:
        return []
    released = read_released(repo)
    if released is None:
        return [f"{RELEASED} is missing, so nothing checks that learners' saved cards still work"]
    return [f"released {i} has vanished: learners' saved cards may use it"
            for i in vanished(released, manifest)]
