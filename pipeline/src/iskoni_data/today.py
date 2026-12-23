"""Our hand work on today's words: loading it, checking it, and merging it into the build's links.

data-src/treebank/today/<BOOK>/<n>.json holds, for a chapter, units of today's words keyed by
their first verse. A unit lists each of its old and today's words in exactly one pair, with the
pair's type, and gives every today's word its dictionary word and grammar. It extends the
treebank's annotation, so it is under the treebank's license (CC BY-NC-SA 4.0), not content/'s.

A unit here replaces the build's pairs and tags for the links unit that starts at the same
verse. Each unit carries a status: a draft never reaches the public app, and a unit that was
checked must still be the unit that was checked (its record's hash is its fingerprint).
"""
from __future__ import annotations

import json
import re
from collections import Counter
from collections.abc import Iterable, Mapping, Sequence
from pathlib import Path

from iskoni_data.align.differences import classify
from iskoni_data.align.words import CarriedTag, NewWord, OldWord, Pair
from iskoni_data.bundles import load_validator
from iskoni_data.fingerprint import fingerprint
from iskoni_data.ids import lemma_id
from iskoni_data.lexicon import LexiconEntry
from iskoni_data.readers.treebank import OldToken
from iskoni_data.refs import canonical_order

FOLDER = "data-src/treebank/today"
LINKS = "treebank/links"                  # under the build's data folder
PUBLIC = ("ai-checked", "checked")        # the statuses a unit shows publicly with
LEFT_OUT = frozenset("-xz")               # morphology codes that say nothing: not given, uncertain, none
# Carried grammar of a pair of these types is a guess: today's word is another form or another
# word than the old one
GUESSED = frozenset({"forms", "words"})
FIELDS = ("person", "number", "tense", "mood", "voice", "gender", "case", "degree", "strength",
          "inflection")
_CHAPTER = re.compile(r"^(MATT|MARK|LUKE|JOHN|PS) [1-9][0-9]*$")
# The stress marks and breathings of today's spelling: the treebank never has them, so a check
# record that holds one quotes today's text, which a hand file may not
TODAYS_MARKS = frozenset("\u0300\u0301\u0311\u0485\u0486")


def chapter_path(chapter: str) -> str:
    """The path of a chapter's hand-made file under FOLDER: MATT/6.json."""
    book, n = chapter.split()
    return f"{book}/{n}.json"


def load_today(repo: Path, schemas: Path) -> dict[str, dict]:
    """Chapter key -> the chapter's hand-made file, each checked against its schema and found
    at the path its chapter names. {} when there is none."""
    folder = repo / FOLDER
    validator = load_validator(schemas, "today")
    found: dict[str, dict] = {}
    problems: list[str] = []
    for path in sorted(folder.glob("*/*.json")) if folder.is_dir() else ():
        rel = path.relative_to(repo).as_posix()
        body = json.loads(path.read_text("utf-8"))
        errors = sorted(validator.iter_errors(body), key=lambda e: list(map(str, e.absolute_path)))
        problems += [f"{rel}: {'/'.join(map(str, e.absolute_path)) or 'the file'}: {e.message}"
                     for e in errors[:10]]
        if errors:
            continue
        chapter = body["chapter"]
        if path.relative_to(folder).as_posix() != chapter_path(chapter):
            problems.append(f"{rel} holds {chapter}, which belongs in {chapter_path(chapter)}")
        found[chapter] = body
    if problems:
        raise ValueError("today's hand-made files:\n" + "\n".join(problems))
    return found


def words_named(work: Mapping[str, Mapping]) -> set[str]:
    """The ids of the dictionary words that the hand-made tags name."""
    return {t["l"] for body in work.values() for unit in body["units"].values()
            for t in unit["tags"].values()}


def tokens_elsewhere(work: Mapping[str, Mapping], here: Iterable[OldToken],
                     treebank: Iterable[OldToken]) -> list[OldToken]:
    """Every word of the treebank whose dictionary word a hand-made tag names and the words
    `here`, those of the chapters being built, lack. Today's text can use an old word that only
    other chapters have, as MATT 6.9's си́це does, so a build of some chapters needs these words
    for its dictionary. A full build has them all already."""
    named = words_named(work) - {lemma_id(*key) for key in {(t.lemma, t.pos) for t in here}}
    return [t for t in treebank if lemma_id(t.lemma, t.pos) in named] if named else []


def _grammar_problems(wid: str, pos: str, morph: str, wording: Mapping) -> list[str]:
    """What our wording doesn't know of a tag's part of speech or morphology."""
    if pos not in wording["pos"]:
        return [f"the tag on {wid} has part of speech {pos}, which our wording doesn't know"]
    if len(morph) != len(FIELDS):
        return [f"the tag on {wid} has morphology {morph!r}, which isn't {len(FIELDS)} letters"]
    return [f'the tag on {wid} has the {field} code "{c}", which our wording doesn\'t know'
            for field, c in zip(FIELDS, morph, strict=True)
            if c not in LEFT_OUT and c not in wording["values"].get(field, {})]


def _record_problems(hand: Mapping) -> list[str]:
    """A note never claims more checking than its record shows, and an item that was checked is
    the item that was checked."""
    status, record = hand["status"], hand.get("checked")
    problems = []
    if status == "draft" and record:
        problems.append("has a check record but is still a draft")
    if status == "checked" and (not record or record["by"] != "specialist"):
        problems.append('says "checked" but has no specialist\'s record')
    if status == "ai-checked" and (not record or record["by"] != "ai"):
        problems.append('says "ai-checked" but has no record of the AI check')
    if status != "draft" and record and record["hash"] != fingerprint(hand):
        problems.append("changed since it was checked: check it again, or mark it draft")
    if record and any(c in TODAYS_MARKS for ref in record.get("refs", ()) for c in ref):
        problems.append("its check record quotes today's text, whose licence is another: name today's words by number")
    return problems


def _says(olds: Sequence[OldWord], news: Sequence[NewWord]) -> str:
    return f"{' '.join(o.token.form for o in olds)} → {' '.join(n.word.form for n in news)}"


def _another_form(olds: Sequence[OldWord], tags: Sequence[Mapping]) -> bool:
    """Whether today's word is another form of the one old word it is paired with: the same
    dictionary word, with other grammar. Then the spelling proves nothing: всѐ, "all", is not
    вьсѣ, "all things", with the sound of its ending changed."""
    if len(olds) != 1 or len(tags) != 1:
        return False
    was, tag = olds[0].token, tags[0]
    return tag["l"] == lemma_id(was.lemma, was.pos) and tag["m"] != was.morph


def _pair_problems(pair: Mapping, olds: Sequence[OldWord], news: Sequence[NewWord],
                   tags: Sequence[Mapping]) -> list[str]:
    """What is wrong with a pair's type: one that the spelling proves, or "text" with words on
    both sides, or words on both sides with no word on one. A pair of two forms of a word may be
    "forms" whatever its spelling is like."""
    kind = pair["t"]
    if not olds and not news:
        return ["a pair names no word"]
    if not olds or not news:
        if kind == "text":
            return []
        one_side = f'has words on one side only, so it is "text", not "{kind}"'
        return [f"the pair {_says(olds, news)} {one_side}"]
    if kind == "text":
        return [f'the pair {_says(olds, news)} has words on both sides, so it isn\'t "text"']
    proved, by = classify(olds, news, {}, False)
    if by == "rule" and proved != kind and not (kind == "forms" and _another_form(olds, tags)):
        return [f'the pair {_says(olds, news)} is "{proved}" by rule, not "{kind}"']
    return []


def _check_unit(hand: Mapping, unit, olds: Mapping[str, OldWord], news: Mapping[str, NewWord],
                lexicon: Mapping[str, LexiconEntry], wording: Mapping
                ) -> tuple[list[str], list[Pair], dict[str, CarriedTag]]:
    """(problems, the unit's pairs, the unit's tags) for one hand-made unit."""
    old_ids = [o.token.id for o in unit.olds]
    new_ids = [n.word.id for n in unit.news]
    problems: list[str] = []
    seen_old: Counter[str] = Counter()
    seen_new: Counter[str] = Counter()
    pairs: list[Pair] = []
    pair_of: dict[str, Pair] = {}
    for p in hand["pairs"]:
        unknown = [i for i in p["o"] if i not in old_ids] + [i for i in p["n"] if i not in new_ids]
        problems += [f"a pair names {i}, which isn't a word of the unit"
                     for i in dict.fromkeys(unknown)]
        seen_old.update(i for i in p["o"] if i in old_ids)
        seen_new.update(i for i in p["n"] if i in new_ids)
        pair = Pair(tuple(p["o"]), tuple(p["n"]), p["t"], "hand", 1.0)
        pairs.append(pair)
        if not unknown:
            problems += _pair_problems(p, [olds[i] for i in p["o"]], [news[i] for i in p["n"]],
                                       [hand["tags"][i] for i in p["n"] if i in hand["tags"]])
            pair_of.update((i, pair) for i in p["n"])
    for i in old_ids:
        if seen_old[i] != 1:
            problems.append(f"old word {i} is in {'no pair' if not seen_old[i] else 'two pairs'}")
    for i in new_ids:
        if seen_new[i] != 1:
            problems.append(f"today's word {i} is in {'no pair' if not seen_new[i] else 'two pairs'}")

    tags: dict[str, CarriedTag] = {}
    for wid in new_ids:
        if wid not in hand["tags"]:
            problems.append(f"today's word {wid} has no tag")
    for wid, t in hand["tags"].items():
        if wid not in new_ids:
            problems.append(f"a tag is on {wid}, which isn't a word of the unit")
            continue
        if t["l"] not in lexicon:
            problems.append(f"the tag on {wid} names a dictionary word that isn't in the "
                            f"lexicon ({t['l']})")
        problems += _grammar_problems(wid, t["p"], t["m"], wording)
        pair = pair_of.get(wid)
        if pair is not None:
            giver = max((olds[i] for i in pair.old), key=lambda o: len(o.key), default=None)
            tags[wid] = CarriedTag(t["l"], t["p"], t["m"], giver.token.id if giver else "", 1.0,
                                   pair.type)
    return problems + _record_problems(hand), pairs, tags


def apply_today(units: Iterable, work: Mapping[str, Mapping], olds: Mapping[str, OldWord],
                news: Mapping[str, NewWord], lexicon: Mapping[str, LexiconEntry],
                wording: Mapping) -> None:
    """Replace the pairs and tags of each build unit that a hand-made unit starts at the same
    verse as, and give it the hand-made unit's status and check. Each pair is "hand" at score 1,
    and each tag carries its pair's type and the old word it comes from (none when its pair has
    no old word). Raises ValueError, listing every problem and changing nothing, when a hand-made
    unit doesn't fit its words, or isn't what its status says."""
    units = list(units)
    by_key = {u.refs[0]: u for u in units}
    problems: list[str] = []
    done: list[tuple[object, Mapping, list[Pair], dict[str, CarriedTag]]] = []
    for chapter, body in work.items():
        for key, hand in body["units"].items():
            unit = by_key.get(key)
            if unit is None or unit.chapter != chapter:
                starts = sorted((k for k, u in by_key.items() if u.chapter == chapter),
                                key=canonical_order)
                problems.append(f"{key}: no unit starts at this verse; the units of {chapter} "
                                f"start at {', '.join(starts) or 'no verse'}")
                continue
            found, pairs, tags = _check_unit(hand, unit, olds, news, lexicon, wording)
            problems += [f"{key}: {p}" for p in found]
            done.append((unit, hand, pairs, tags))
    if problems:
        raise ValueError("\n".join(problems))
    for unit, hand, pairs, tags in done:
        unit.pairs, unit.tags = pairs, tags
        unit.status, unit.checked = hand["status"], hand.get("checked")


def checked_words(units: Iterable) -> set[str]:
    """The ids of today's words in units whose status is public: ai-checked or checked."""
    return {n.word.id for u in units if u.status in PUBLIC for n in u.news}


# --- today-draft ------------------------------------------------------------------------

class Refusal(Exception):
    """Why `today-draft` wrote nothing."""


def draft_units(repo: Path, out: Path, chapter: str, first: int, last: int) -> tuple[Path, list[str], int]:
    """Write the last build's units of a chapter, from verse `first` to `last`, into the
    chapter's hand-made file as drafts. Returns (the file, the unit keys written, the number of
    today's words left with no tag). A unit the file already holds is refused, and nothing is
    written; a tag whose grammar is a guess (its pair is "forms" or "words") is left out, for the
    writer to give, and so is the tag of a word the build matched to no old word."""
    if not _CHAPTER.match(chapter):
        raise Refusal(f"{chapter!r} isn't a chapter like 'MATT 6'")
    built = out / "data" / LINKS / chapter_path(chapter)
    if not built.is_file():
        raise Refusal(f"{built} isn't there: run `iskoni-data build` first")
    path = repo / FOLDER / chapter_path(chapter)
    have = json.loads(path.read_text("utf-8")) if path.is_file() else {
        "schema": 1, "chapter": chapter, "units": {}}
    wanted = [u for u in json.loads(built.read_text("utf-8"))["units"]
              if first <= int(u["refs"][0].rsplit(".", 1)[1]) <= last]
    if not wanted:
        raise Refusal(f"no unit of {chapter} starts in verses {first}–{last}")
    held = [u["refs"][0] for u in wanted if u["refs"][0] in have["units"]]
    if held:
        raise Refusal(f"{path.relative_to(repo).as_posix()} already holds {', '.join(held)}")
    left = 0
    for u in wanted:
        kept = {w: {k: t[k] for k in ("l", "p", "m")} for w, t in u.get("tags", {}).items()
                if t["t"] not in GUESSED}
        left += sum(n not in kept for p in u["pairs"] for n in p["n"])
        have["units"][u["refs"][0]] = {
            "pairs": [{k: p[k] for k in ("o", "n", "t")} for p in u["pairs"]],
            "tags": kept, "status": "draft"}
    have["units"] = dict(sorted(have["units"].items(), key=lambda kv: canonical_order(kv[0])))
    errors = list(load_validator(repo / "pipeline/schemas", "today").iter_errors(have))
    if errors:
        raise Refusal(f"the units don't fit the schema: {errors[0].message}")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(have, ensure_ascii=False, indent=2) + "\n", "utf-8", newline="\n")
    return path, [u["refs"][0] for u in wanted], left
