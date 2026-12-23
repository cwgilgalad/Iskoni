"""Hand-made pairs and grammar of today's words: the fingerprint, merging into the build's units,
the checks, the headwords that prefer a checked word, and `today-draft`."""
import json
import shutil
from pathlib import Path

import pytest
from wordkit import new, old

from iskoni_data import today
from iskoni_data.align.words import CarriedTag, Pair
from iskoni_data.build import LinkUnit
from iskoni_data.cli import main
from iskoni_data.fingerprint import fingerprint
from iskoni_data.ids import lemma_id
from iskoni_data.lexicon import LexiconEntry, todays_headwords

FATHER, OUR, HEAVEN = (lemma_id("отьць", "Nb"), lemma_id("нашь", "Ps"), lemma_id("небо", "Nb"))
VOCATIVE, GENITIVE = "-s---mv--i", "-s---ng--i"


def entry(lid, lemma, pos):
    return LexiconEntry(lid, lemma, lemma, pos, 1, 1, [], None)


LEXICON = {FATHER: entry(FATHER, "отьць", "Nb"), OUR: entry(OUR, "нашь", "Ps"),
           HEAVEN: entry(HEAVEN, "небо", "Nb")}


@pytest.fixture(scope="module")
def wording(repo_root):
    return json.loads((repo_root / "content/grammar/wording.json").read_text("utf-8"))


def make_unit():
    """MATT 6.9: Отьче нашь, in a manuscript and in today's text."""
    olds = [old(1, "Отьче", "Отьче", "отьць", "Nb", VOCATIVE), old(2, "нашь", "нашь", "нашь", "Ps")]
    news = [new(1, "ѻ҆́тче"), new(2, "на́шъ")]
    unit = LinkUnit("MATT 6", ("MATT 6.9",), "zogr", olds, news)
    unit.pairs = [Pair(("zogr:1",), ("MATT.6.9:1",), "words", "suggested", 0.3)]
    unit.tags = {"MATT.6.9:1": CarriedTag(FATHER, "Nb", VOCATIVE, "zogr:1", 0.3, "words")}
    return unit


def hand_unit(**changes):
    unit = {"pairs": [{"o": ["zogr:1"], "n": ["MATT.6.9:1"], "t": "sound"},
                      {"o": ["zogr:2"], "n": ["MATT.6.9:2"], "t": "sound"}],
            "tags": {"MATT.6.9:1": {"l": FATHER, "p": "Nb", "m": VOCATIVE},
                     "MATT.6.9:2": {"l": OUR, "p": "Ps", "m": VOCATIVE}},
            "status": "draft", **changes}
    return {"MATT 6": {"schema": 1, "chapter": "MATT 6", "units": {"MATT 6.9": unit}}}


def apply(work, unit=None, wording_=None):
    unit = unit or make_unit()
    olds = {o.token.id: o for o in unit.olds}
    news = {n.word.id: n for n in unit.news}
    today.apply_today([unit], work, olds, news, LEXICON, wording_)
    return unit


def problems(work, wording_, unit=None):
    with pytest.raises(ValueError) as e:
        apply(work, unit, wording_)
    return str(e.value).splitlines()


def test_fingerprint_matches_the_shared_vectors(repo_root):
    vectors = json.loads((repo_root / "pipeline/tests/vectors/fingerprint.json").read_text("utf-8"))
    from iskoni_data.fingerprint import canonical
    assert len(vectors) >= 8
    for v in vectors:
        item = v["item"]
        kept = {k: x for k, x in item.items() if k not in ("status", "checked")}
        assert canonical(kept) == v["canonical"], v["item"]
        assert fingerprint(item) == v["fingerprint"], v["canonical"]
    # the key-order vector: U+FF21 sorts before U+10000 by code point, and after it by UTF-16 unit
    assert any('"Ａ":2,"𐀀":1' in v["canonical"] for v in vectors)


def test_a_fingerprint_refuses_a_float():
    with pytest.raises(TypeError, match="no floats"):
        fingerprint({"s": 0.5})


def test_a_hand_unit_replaces_the_builds_pairs_and_tags(wording):
    unit = apply(hand_unit(), wording_=wording)
    assert [(p.old, p.new, p.type, p.by, p.score) for p in unit.pairs] == [
        (("zogr:1",), ("MATT.6.9:1",), "sound", "hand", 1.0),
        (("zogr:2",), ("MATT.6.9:2",), "sound", "hand", 1.0)]
    assert unit.tags == {
        "MATT.6.9:1": CarriedTag(FATHER, "Nb", VOCATIVE, "zogr:1", 1.0, "sound"),
        "MATT.6.9:2": CarriedTag(OUR, "Ps", VOCATIVE, "zogr:2", 1.0, "sound")}
    assert (unit.status, unit.checked) == ("draft", None)


def test_a_word_with_no_old_match_has_a_tag_without_from(wording):
    unit = make_unit()
    unit.olds, unit.news = unit.olds[:1], unit.news + [new(3, "не́бо")]
    work = hand_unit()
    body = work["MATT 6"]["units"]["MATT 6.9"]
    body["pairs"] = [body["pairs"][0], {"o": [], "n": ["MATT.6.9:2", "MATT.6.9:3"], "t": "text"}]
    body["tags"]["MATT.6.9:3"] = {"l": HEAVEN, "p": "Nb", "m": "-s---na--i"}
    apply(work, unit, wording)
    assert unit.tags["MATT.6.9:3"] == CarriedTag(HEAVEN, "Nb", "-s---na--i", "", 1.0, "text")
    assert unit.pairs[1].type == "text" and unit.pairs[1].old == ()


def test_a_hand_unit_holds_each_word_once(wording):
    work = hand_unit()
    pairs = work["MATT 6"]["units"]["MATT 6.9"]["pairs"]
    pairs[1] = {"o": ["zogr:1"], "n": ["MATT.6.9:2"], "t": "sound"}
    found = problems(work, wording)
    assert "MATT 6.9: old word zogr:1 is in two pairs" in found
    assert "MATT 6.9: old word zogr:2 is in no pair" in found
    work = hand_unit()
    work["MATT 6"]["units"]["MATT 6.9"]["pairs"] = pairs = work["MATT 6"]["units"]["MATT 6.9"]["pairs"][:1]
    assert problems(work, wording) == ["MATT 6.9: old word zogr:2 is in no pair",
                                       "MATT 6.9: today's word MATT.6.9:2 is in no pair"]
    work = hand_unit()
    work["MATT 6"]["units"]["MATT 6.9"]["pairs"][1]["n"] = ["MATT.6.9:9"]
    found = problems(work, wording)
    assert "MATT 6.9: a pair names MATT.6.9:9, which isn't a word of the unit" in found
    work = hand_unit()
    work["MATT 6"]["units"]["MATT 6.10"] = work["MATT 6"]["units"]["MATT 6.9"]
    assert problems(work, wording)[0].startswith("MATT 6.10: no unit starts at this verse")


def test_a_pair_typed_by_rule_keeps_its_type(wording):
    work = hand_unit()
    work["MATT 6"]["units"]["MATT 6.9"]["pairs"][1]["t"] = "marks"
    assert problems(work, wording) == [
        'MATT 6.9: the pair нашь → на́шъ is "sound" by rule, not "marks"']
    work["MATT 6"]["units"]["MATT 6.9"]["pairs"][1]["t"] = "words"
    assert problems(work, wording) == [
        'MATT 6.9: the pair нашь → на́шъ is "sound" by rule, not "words"']
    # a pair is "text" exactly when one side is empty
    work = hand_unit()
    work["MATT 6"]["units"]["MATT 6.9"]["pairs"][0]["t"] = "text"
    assert 'MATT 6.9: the pair Отьче → ѻ҆́тче has words on both sides, so it isn\'t "text"' in problems(
        work, wording)


def test_a_pair_whose_grammar_differs_may_be_forms_against_the_rule(wording):
    """всѐ for вьсѣ is spelled as a sound change would spell it, but one is "all", the other "all things"."""
    work = hand_unit()
    unit = work["MATT 6"]["units"]["MATT 6.9"]
    unit["pairs"][1]["t"] = "forms"
    # the same word with the same grammar: the spelling proves the type
    unit["tags"]["MATT.6.9:2"]["m"] = make_unit().olds[1].token.morph
    assert problems(work, wording) == [
        'MATT 6.9: the pair нашь → на́шъ is "sound" by rule, not "forms"']
    # today's word is another form of the old one: a writer may say so
    unit["tags"]["MATT.6.9:2"]["m"] = GENITIVE
    assert apply(work, wording_=wording).pairs[1].type == "forms"
    # but it is no reason for another type
    unit["pairs"][1]["t"] = "marks"
    assert problems(work, wording) == [
        'MATT 6.9: the pair нашь → на́шъ is "sound" by rule, not "marks"']


def test_every_todays_word_of_a_hand_unit_has_grammar(wording):
    work = hand_unit()
    del work["MATT 6"]["units"]["MATT 6.9"]["tags"]["MATT.6.9:2"]
    assert problems(work, wording) == ["MATT 6.9: today's word MATT.6.9:2 has no tag"]
    work = hand_unit()
    work["MATT 6"]["units"]["MATT 6.9"]["tags"]["MATT.6.9:7"] = {"l": FATHER, "p": "Nb", "m": VOCATIVE}
    assert problems(work, wording) == ["MATT 6.9: a tag is on MATT.6.9:7, which isn't a word of the unit"]


def test_a_hand_tag_names_a_known_word_and_grammar(wording):
    work = hand_unit()
    tags = work["MATT 6"]["units"]["MATT 6.9"]["tags"]
    tags["MATT.6.9:1"]["l"] = lemma_id("нѣтъ", "Nb")
    tags["MATT.6.9:2"] = {"l": OUR, "p": "Zz", "m": VOCATIVE}
    found = problems(work, wording)
    assert any("the tag on MATT.6.9:1 names a dictionary word that isn't in the lexicon" in p for p in found)
    assert "MATT 6.9: the tag on MATT.6.9:2 has part of speech Zz, which our wording doesn't know" in found
    tags["MATT.6.9:2"] = {"l": OUR, "p": "Ps", "m": "-s---mq--i"}
    tags["MATT.6.9:2"]["m"] = "-s---mk--i"
    found = problems(work, wording)
    assert 'MATT 6.9: the tag on MATT.6.9:2 has the case code "k", which our wording doesn\'t know' in found
    tags["MATT.6.9:2"]["m"] = "-s---mv-"
    assert any("morphology" in p and "MATT.6.9:2" in p for p in problems(work, wording))


def test_a_record_matches_its_status(wording):
    assert "MATT 6.9: says \"ai-checked\" but has no record of the AI check" in problems(
        hand_unit(status="ai-checked"), wording)
    assert "MATT 6.9: has a check record but is still a draft" in problems(
        hand_unit(checked={"by": "ai", "refs": ["x"], "date": "2027-01-01", "hash": "0" * 16}),
        wording)


def checked(work, **changes):
    unit = work["MATT 6"]["units"]["MATT 6.9"]
    unit["status"] = "ai-checked"
    unit["checked"] = {"by": "ai", "refs": ["Leskien"], "date": "2027-01-01",
                       "hash": fingerprint(unit)}
    unit.update(changes)
    return work


def test_a_checked_unit_that_changed_is_refused(wording):
    work = checked(hand_unit())
    unit = apply(work, wording_=wording)
    assert (unit.status, unit.checked["by"]) == ("ai-checked", "ai")
    work["MATT 6"]["units"]["MATT 6.9"]["tags"]["MATT.6.9:2"]["m"] = GENITIVE
    assert problems(work, wording) == [
        "MATT 6.9: changed since it was checked: check it again, or mark it draft"]
    # back to a draft, it builds again
    work["MATT 6"]["units"]["MATT 6.9"]["status"] = "draft"
    del work["MATT 6"]["units"]["MATT 6.9"]["checked"]
    apply(work, wording_=wording)


def test_a_check_record_names_todays_words_by_number_and_never_quotes_them(wording):
    # A hand file shares the treebank's licence, and today's text has another: its accented
    # spellings must not reach the file through a checker's references
    work = checked(hand_unit())
    unit = work["MATT 6"]["units"]["MATT 6.9"]
    unit["checked"]["refs"] = ["The data: сѧ joined to its verb in моли\u0301тесѧ"]
    assert problems(work, wording) == [
        "MATT 6.9: its check record quotes today's text, whose licence is another: name today's words by number"]
    unit["checked"]["refs"] = ["The data: сѧ joined to its verb in today's word 3 (MATT.6.9:3)"]
    apply(work, wording_=wording)


def test_problems_are_listed_together(wording):
    work = hand_unit()
    unit = work["MATT 6"]["units"]["MATT 6.9"]
    unit["pairs"][1]["t"] = "marks"
    del unit["tags"]["MATT.6.9:1"]
    assert len(problems(work, wording)) == 2


def test_todays_headword_prefers_a_checked_word():
    entries = {FATHER: entry(FATHER, "отьць", "Nb")}
    tags = {w: CarriedTag(FATHER, "Nb", "-s---mn--i", "zogr:1", 1.0, "same")
            for w in ("MATT.1.1:1", "MATT.1.2:1", "MATT.6.9:1")}
    news = {"MATT.1.1:1": "о҆тє́ць", "MATT.1.2:1": "о҆тє́ць", "MATT.6.9:1": "ѻ҆́тецъ"}
    assert todays_headwords(tags, news, entries) == {FATHER: "MATT.1.1:1"}
    assert todays_headwords(tags, news, entries, {"MATT.6.9:1"}) == {FATHER: "MATT.6.9:1"}
    # a lemma none of whose words is checked is chosen as before
    assert todays_headwords(tags, news, entries, {"JOHN.1.1:1"}) == {FATHER: "MATT.1.1:1"}


def write_links(root: Path, units: list[dict]) -> None:
    path = root / "build/data/treebank/links/MATT/6.json"
    path.parent.mkdir(parents=True)
    path.write_text(json.dumps({"schema": 1, "chapter": "MATT 6", "units": units}), "utf-8")


def built_unit(first, tags_t="same"):
    return {"refs": [f"MATT 6.{first}"], "old": "zogr",
            "pairs": [{"o": ["zogr:1"], "n": [f"MATT.6.{first}:1"], "t": "same", "by": "rule", "s": 1},
                      {"o": ["zogr:2"], "n": [f"MATT.6.{first}:2"], "t": "words", "by": "suggested",
                       "s": 0.6}],
            "tags": {f"MATT.6.{first}:1": {"l": FATHER, "p": "Nb", "m": VOCATIVE,
                                           "from": "zogr:1", "s": 1, "t": "same"},
                     f"MATT.6.{first}:2": {"l": OUR, "p": "Ps", "m": VOCATIVE,
                                           "from": "zogr:2", "s": 0.6, "t": tags_t}}}


def test_today_draft_writes_the_builds_units_as_drafts(tmp_path, monkeypatch, capsys, repo_root):
    (tmp_path / "sources.toml").write_text("")
    shutil.copytree(repo_root / "pipeline/schemas", tmp_path / "pipeline/schemas")
    write_links(tmp_path, [built_unit(9, "words"), built_unit(10), built_unit(14)])
    monkeypatch.chdir(tmp_path)
    assert main(["today-draft", "MATT 6", "9", "13"]) == 0
    path = tmp_path / "data-src/treebank/today/MATT/6.json"
    assert b"\r" not in path.read_bytes()           # on Windows too: the file is committed
    body = json.loads(path.read_text("utf-8"))
    assert body["chapter"] == "MATT 6" and list(body["units"]) == ["MATT 6.9", "MATT 6.10"]
    unit = body["units"]["MATT 6.9"]
    assert unit["status"] == "draft" and "checked" not in unit
    assert unit["pairs"][0] == {"o": ["zogr:1"], "n": ["MATT.6.9:1"], "t": "same"}
    # the grammar of a words pair is a guess, which the writer gives by hand
    assert unit["tags"] == {"MATT.6.9:1": {"l": FATHER, "p": "Nb", "m": VOCATIVE}}
    assert set(body["units"]["MATT 6.10"]["tags"]) == {"MATT.6.10:1", "MATT.6.10:2"}
    assert "1 tag" in capsys.readouterr().out
    # a unit the file already holds is refused, and the file is left as it is
    before = path.read_text("utf-8")
    assert main(["today-draft", "MATT 6", "9", "9"]) == 1
    assert path.read_text("utf-8") == before
    assert "MATT 6.9" in capsys.readouterr().err
    # a later run adds the units not in the file yet
    assert main(["today-draft", "MATT 6", "14", "14"]) == 0
    assert list(json.loads(path.read_text("utf-8"))["units"]) == ["MATT 6.9", "MATT 6.10", "MATT 6.14"]


def test_the_words_hand_tags_name_are_found_in_the_rest_of_the_treebank():
    # a partial build reads only its own chapters, whose words are отьць and нашь
    here = [old(1, "Отьче", "Отьче", "отьць").token, old(2, "нашь", "нашь", "нашь", "Ps").token]
    there = [old(3, "небо", "небо", "небо").token, old(4, "небесе", "небесе", "небо").token,
             old(5, "хлѣбъ", "хлѣбъ", "хлѣбъ").token]
    work = hand_unit()
    work["MATT 6"]["units"]["MATT 6.9"]["tags"]["MATT.6.9:2"]["l"] = HEAVEN
    found = today.tokens_elsewhere(work, here, [*here, *there])
    assert [t.id for t in found] == ["zogr:3", "zogr:4"]         # every word of небо, and no other
    # none when the build's own chapters have every word its tags name
    assert today.tokens_elsewhere(hand_unit(), here, [*here, *there]) == []
    # a word the whole treebank lacks isn't found, so apply_today still refuses its tag
    work["MATT 6"]["units"]["MATT 6.9"]["tags"]["MATT.6.9:2"]["l"] = "L0000000000"
    assert today.tokens_elsewhere(work, here, [*here, *there]) == []


def test_the_dictionary_words_a_files_tags_name():
    assert today.words_named(hand_unit()) >= {FATHER}
    assert today.words_named({}) == set()


def test_load_today_reads_and_validates_the_files(tmp_path, repo_root):
    schemas = repo_root / "pipeline/schemas"
    assert today.load_today(tmp_path, schemas) == {}
    path = tmp_path / "data-src/treebank/today/MATT/6.json"
    path.parent.mkdir(parents=True)
    path.write_text(json.dumps(hand_unit()["MATT 6"]), "utf-8")
    assert list(today.load_today(tmp_path, schemas)) == ["MATT 6"]
    # a file belongs at the path its chapter names
    path.rename(path.with_name("7.json"))
    with pytest.raises(ValueError, match="MATT/7.json.*MATT 6"):
        today.load_today(tmp_path, schemas)
    path.with_name("7.json").write_text(json.dumps({"schema": 1, "chapter": "MATT 7", "units": {}}))
    with pytest.raises(ValueError, match="MATT/7.json"):
        today.load_today(tmp_path, schemas)


def test_a_links_record_carries_the_units_status_and_a_tag_leaves_out_an_absent_from(wording):
    from iskoni_data.build import _link_record
    from iskoni_data.bundles import tag

    assert tag(CarriedTag(HEAVEN, "Nb", "-s---na--i", "", 1.0, "text")) == {
        "l": HEAVEN, "p": "Nb", "m": "-s---na--i", "s": 1.0, "t": "text"}
    plain = _link_record(make_unit())
    assert "status" not in plain and "checked" not in plain       # no hand work: the status is unsaid
    unit = apply(checked(hand_unit()), wording_=wording)
    record = _link_record(unit)
    assert record["status"] == "ai-checked" and record["checked"]["by"] == "ai"
    assert record["pairs"][0] == {"o": ["zogr:1"], "n": ["MATT.6.9:1"], "t": "sound", "by": "hand",
                                  "s": 1.0}


def test_a_units_fingerprint_is_the_one_javascript_computes():
    """app/tests/unit/mark-checked.test.ts holds the same unit and the same hash."""
    unit = {"pairs": [{"o": ["zogr:1"], "n": ["MATT.6.9:1"], "t": "sound"}],
            "tags": {"MATT.6.9:1": {"l": "L18ab257755", "p": "Nb", "m": "-s---mv--i"}},
            "status": "draft"}
    assert fingerprint(unit) == "6ab1cf5c4c03deb3"


def test_a_checked_headword_must_be_a_headword():
    from iskoni_data.validate import _headword_references

    body = {"today": {FATHER: "MATT.6.9:1"}, "checked": [FATHER, OUR]}
    found = _headword_references("treebank/headwords.json", body, {FATHER, OUR},
                                 {"MATT 6": {"MATT.6.9:1"}})
    said = f"lemma {OUR} is said to have a checked headword, but has none"
    assert found == [f"treebank/headwords.json: {said}"]
