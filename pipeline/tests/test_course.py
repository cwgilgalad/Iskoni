import json
from dataclasses import dataclass

import pytest

from iskoni_data.course import (
    OutlineChapter,
    Reading,
    course_words,
    load_outline,
    words_by_reading,
)
from iskoni_data.ids import lemma_id
from iskoni_data.lexicon import LexiconEntry

# --- Words built by hand ----------------------------------------------------------------


@dataclass(frozen=True)
class Tok:
    id: str
    lemma: str
    pos: str


@dataclass(frozen=True)
class Word:
    token: Tok


def lid(lemma, pos="Nb"):
    return lemma_id(lemma, pos)


def lexicon(*lemmas):
    """Entries ranked in the order given: ("а", "Nb") is rank 1."""
    out = {}
    for rank, (lemma, pos) in enumerate(lemmas, 1):
        i = lid(lemma, pos)
        out[i] = LexiconEntry(i, lemma, lemma, pos, 1000 - rank, rank, [], None)
    return out


def words(*specs):
    """Words of one reading, each (token number, lemma, pos)."""
    return [Word(Tok(f"zogr:{n}", lemma, pos)) for n, lemma, pos in specs]


def reading(chapter="MATT 6", start=9, end=13, ms="zogr"):
    return Reading(chapter, start, end, ms)


def chapters_of(*read_words):
    """One chapter per list of words, each with one reading of its own."""
    found = {}
    chapters = []
    for n, ws in enumerate(read_words, 1):
        r = reading(f"MATT {n}", 1, 1)
        found[r] = ws
        chapters.append(OutlineChapter(n, (r,)))
    return chapters, lambda r: found.get(r, [])


LETTERS = [chr(c) for c in range(ord("а"), ord("я") + 1)]       # 32 lemmas: а … я
MANY = lexicon(*[(x, "Nb") for x in LETTERS], ("Иисоусъ", "Ne"))


# --- Which words a chapter teaches ------------------------------------------------------

def test_a_chapter_teaches_its_reading_words_most_common_first():
    chapters, words_of = chapters_of(words((1, "в", "Nb"), (2, "а", "Nb"), (3, "б", "Nb")))
    assert course_words(chapters, words_of, MANY)[1] == [
        {"l": lid("а"), "c": "MATT 1", "t": "zogr:2"},
        {"l": lid("б"), "c": "MATT 1", "t": "zogr:3"},
        {"l": lid("в"), "c": "MATT 1", "t": "zogr:1"}]


def test_a_word_is_taught_once():
    chapters, words_of = chapters_of(words((1, "а", "Nb"), (2, "б", "Nb"), (3, "а", "Nb")),
                                     words((4, "б", "Nb"), (5, "в", "Nb")))
    course = course_words(chapters, words_of, MANY)
    assert [e["l"] for e in course[1]] == [lid("а"), lid("б")]
    assert course[2] == [{"l": lid("в"), "c": "MATT 2", "t": "zogr:5"}]


def test_names_are_not_taught():
    chapters, words_of = chapters_of(words((1, "Иисоусъ", "Ne"), (2, "а", "Nb")), [], [])
    course = course_words(chapters, words_of, lexicon(("Иисоусъ", "Ne"), ("а", "Nb"),
                                                      ("б", "Nb")))
    assert course[1] == [{"l": lid("а"), "c": "MATT 1", "t": "zogr:2"}]
    assert course[3] == [{"l": lid("б")}]          # the name isn't used to fill a chapter either


def test_a_chapter_teaches_at_most_30_words():
    chapters, words_of = chapters_of(words(*[(n, x, "Nb") for n, x in enumerate(reversed(LETTERS))]))
    taught = course_words(chapters, words_of, MANY)[1]
    assert [e["l"] for e in taught] == [lid(x) for x in LETTERS[:30]]


def test_from_chapter_3_a_chapter_fills_to_30_with_the_most_common_untaught_words():
    chapters, words_of = chapters_of(words((1, "а", "Nb")), words((2, "в", "Nb")),
                                     words((3, "ю", "Nb"), (4, "д", "Nb")))
    third = course_words(chapters, words_of, MANY)[3]
    assert len(third) == 30
    assert third[:2] == [{"l": lid("д"), "c": "MATT 3", "t": "zogr:4"},
                         {"l": lid("ю"), "c": "MATT 3", "t": "zogr:3"}]
    filled = [x for x in LETTERS if x not in "авдю"][:28]
    assert third[2:] == [{"l": lid(x)} for x in filled]


def test_chapters_1_and_2_are_not_filled():
    chapters, words_of = chapters_of(words((1, "а", "Nb"), (2, "б", "Nb")), words((3, "в", "Nb")))
    course = course_words(chapters, words_of, MANY)
    assert (len(course[1]), len(course[2])) == (2, 1)


def test_a_reading_word_names_its_first_word_in_the_reading():
    matt, luke = reading("MATT 6", 9, 13), reading("LUKE 11", 2, 4, "marianus")
    found = {matt: words((1, "а", "Nb"), (2, "б", "Nb"), (3, "а", "Nb")),
             luke: [Word(Tok("marianus:7", "а", "Nb")), Word(Tok("marianus:8", "в", "Nb"))]}
    course = course_words([OutlineChapter(1, (matt, luke))], found.__getitem__, MANY)
    assert course[1] == [{"l": lid("а"), "c": "MATT 6", "t": "zogr:1"},
                         {"l": lid("б"), "c": "MATT 6", "t": "zogr:2"},
                         {"l": lid("в"), "c": "LUKE 11", "t": "marianus:8"}]


# --- The outline ------------------------------------------------------------------------

def outline_repo(tmp_path, repo, open_, numbers=(1, 2)):
    """A repository with the outline's schema and an outline of its own."""
    schemas = tmp_path / "pipeline/schemas"
    schemas.mkdir(parents=True)
    (schemas / "course-outline.schema.json").write_bytes(
        (repo / "pipeline/schemas/course-outline.schema.json").read_bytes())
    chapters = [{"n": n, "part": 1, "title": "t",
                 "readings": [{"chapter": "MATT 6", "from": 9, "to": 13, "ms": "zogr"}]}
                for n in numbers]
    (tmp_path / "content/course").mkdir(parents=True)
    (tmp_path / "content/course/outline.json").write_text(json.dumps(
        {"schema": 1, "open": open_, "parts": [{"n": 1, "title": "t"}], "chapters": chapters}),
        "utf-8")
    return tmp_path


def test_the_outline_says_which_chapters_are_open(tmp_path, repo_root):
    outline = load_outline(outline_repo(tmp_path, repo_root, 1))
    assert outline.open == 1
    assert outline.chapters == (OutlineChapter(1, (reading(),)), OutlineChapter(2, (reading(),)))


def test_the_outline_cannot_open_a_chapter_it_does_not_have(tmp_path, repo_root):
    with pytest.raises(ValueError, match="open is 3, but there are 2 chapters"):
        load_outline(outline_repo(tmp_path, repo_root, 3))


# --- The readings, checked --------------------------------------------------------------

def test_the_build_names_each_reading_with_verses_missing():
    good, bad = reading("MATT 6", 9, 13), reading("LUKE 18", 9, 14, "marianus")
    lacking = {good: [], bad: ["LUKE 18.11", "LUKE 18.12"]}
    chapters = [OutlineChapter(6, (good,)), OutlineChapter(7, (bad,))]
    with pytest.raises(ValueError) as e:
        words_by_reading(chapters, lambda r: ([], lacking[r]), None)
    assert "chapter 7: LUKE 18:9–14 in marianus has no old words for LUKE 18.11, LUKE 18.12" \
        in str(e.value)
    assert "chapter 6" not in str(e.value)


def test_a_partial_build_reads_only_the_readings_of_its_chapters():
    asked = []

    def read(r):
        asked.append(r)
        return [], []

    psalm = Reading("PS 140", None, None, "psal-sin")
    words_by_reading([OutlineChapter(1, (reading(), reading("LUKE 11", 2, 4, "marianus"))),
                      OutlineChapter(27, (psalm,))], read, {"MATT 6", "PS 140"})
    assert asked == [reading(), psalm]


@pytest.mark.sources
def test_the_lords_prayer_in_zographensis_is_complete(built):
    _, ctx = built
    found, missing = ctx.reading_words(Reading("MATT 6", 9, 13, "zogr"))
    assert missing == []
    assert found[0].token.id == "zogr:3523808"                     # тако, "thus"
    assert {str(w.token.ref) for w in found} == {f"MATT 6.{v}" for v in range(9, 14)}


@pytest.mark.sources
def test_a_reading_without_old_text_is_reported(built):
    _, ctx = built
    found, missing = ctx.reading_words(Reading("MATT 1", 1, 3, "marianus"))
    assert found == [] and missing == ["MATT 1.1", "MATT 1.2", "MATT 1.3"]


@pytest.mark.sources
def test_a_whole_chapter_is_every_verse_of_it(built):
    _, ctx = built
    found, missing = ctx.reading_words(Reading("PS 50", None, None, "psal-sin"))
    assert missing == []
    assert {str(w.token.ref) for w in found} == {f"PS 50.{v}" for v in range(1, 22)}


@pytest.mark.sources
def test_the_course_file_names_words_of_the_lexicon_and_their_readings(built):
    out, _ = built
    data = out / "data"
    course = json.loads((data / "treebank/course.json").read_text("utf-8"))["chapters"]
    assert sorted(course, key=int) == [str(n) for n in range(1, 31)]
    lexicon = json.loads((data / "treebank/lexicon.json").read_text("utf-8"))["entries"]
    entries = [e for chapter in course.values() for e in chapter]
    assert all(e["l"] in lexicon for e in entries)
    assert len({e["l"] for e in entries}) == len(entries)           # each word is taught once
    olds = {}
    for e in entries:
        if "t" in e:
            if e["c"] not in olds:
                book, n = e["c"].split()
                old = json.loads((data / f"treebank/old/{book}/{n}.json").read_text("utf-8"))
                olds[e["c"]] = {w["id"]: w["l"] for groups in old["manuscripts"].values()
                                for g in groups for w in g["w"]}
            assert olds[e["c"]].get(e["t"]) == e["l"], e
    # chapter 2 reads MATT 6:9 in Zographensis, and the build has MATT 6
    assert course["2"] and {e["c"] for e in course["2"]} == {"MATT 6"}
    assert all(lexicon[e["l"]]["p"] != "Ne" for e in entries)


def test_validate_reports_a_course_word_missing_from_the_lexicon():
    from iskoni_data.validate import course_references
    body = {"schema": 1, "chapters": {
        "1": [{"l": "L0000000001", "c": "MATT 6", "t": "zogr:1"}, {"l": "L0000000009"}],
        "2": [{"l": "L0000000002", "c": "MATT 6", "t": "zogr:3"},
              {"l": "L0000000001"}]}}
    problems = course_references("treebank/course.json", body,
                                 {"L0000000001", "L0000000002"},
                                 {"MATT 6": {"zogr:1": "L0000000001", "zogr:2": "L0000000002"}})
    assert problems == [
        "treebank/course.json: chapter 1 teaches lemma L0000000009, which isn't in the dictionary",
        ("treebank/course.json: chapter 2 names old word zogr:3, which isn't a word of lemma "
         "L0000000002 in MATT 6's old words"),
        "treebank/course.json: chapter 2 teaches lemma L0000000001 again: chapter 1 teaches it"]
