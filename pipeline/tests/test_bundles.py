import json

import jsonschema
import pytest

from iskoni_data.align.words import NewWord, OldWord
from iskoni_data.bundles import BundleWriter, elis_unit, old_word, spaced, todays_word
from iskoni_data.readers.elis import ElisMarker, ElisVariant, ElisVerse, ElisWord
from iskoni_data.readers.treebank import OldToken
from iskoni_data.refs import Ref


@pytest.fixture
def writer(tmp_path, repo_root):
    return BundleWriter(tmp_path, repo_root / "pipeline/schemas")


def test_writer_validates_and_writes_compact_sorted_json(writer, tmp_path):
    path = writer.write("treebank/headwords.json", "headwords",
                        {"today": {"L1123456789": "MATT.6.9:2", "L0123456789": "PS.50.0:3"},
                         "checked": ["L1123456789"]})
    assert path == tmp_path / "treebank/headwords.json"
    assert path.read_text("utf-8") == \
        '{"checked":["L1123456789"],"schema":1,'\
        '"today":{"L0123456789":"PS.50.0:3","L1123456789":"MATT.6.9:2"}}'
    assert writer.written == [path]


@pytest.mark.parametrize("today", [{"not-an-id": "MATT.6.9:2"},
                                   {"L0123456789": "оте́цъ"}])     # a spelling, not a pointer
def test_writer_refuses_a_bundle_its_schema_rejects(writer, tmp_path, today):
    with pytest.raises(jsonschema.ValidationError):
        writer.write("treebank/headwords.json", "headwords", {"today": today, "checked": []})
    assert not (tmp_path / "treebank/headwords.json").exists()


def token(form="Ѡ҃че", greek_id="greek-nt:269717", before="", after=" "):
    return OldToken("zogr:3523813", "zogr", form, "отьць", "Nb", "-s---mv--i",
                    Ref("MATT", 6, 9), "MATT 6.9", before, after, greek_id)


def test_old_word_leaves_out_empty_fields():
    w = old_word(OldWord(token(), "Отьче", "corpus", "отче", "отьче"))
    assert w == {"id": "zogr:3523813", "ms": "Ѡ҃че", "rd": "Отьче", "rs": "corpus", "k": "отче",
                 "l": w["l"], "p": "Nb", "m": "-s---mv--i", "g": "greek-nt:269717", "a": " "}
    plain = old_word(OldWord(token("нашь", None, "", ""), "нашь", "plain", "наш", "нашь"))
    assert not {"rs", "rsrc", "g", "b", "a"} & set(plain)


def test_old_word_names_the_text_its_reading_spelling_was_taken_from():
    w = old_word(OldWord(token("дх҃ъ"), "доухъ", "corpus", "доух", "доухъ", "supr"))
    assert (w["rs"], w["rsrc"]) == ("corpus", "supr")


def test_todays_word_keeps_the_written_out_form_only_for_abbreviations():
    abbr = ElisWord("MATT.6.9:5", "ѻ҆́ч҃е", "", " ")
    assert todays_word(NewWord(abbr, "ѻ҆́тче", "corpus", "отче", "отче")) == \
        {"id": "MATT.6.9:5", "f": "ѻ҆́ч҃е", "e": "ѻ҆́тче", "es": "corpus", "k": "отче", "a": " "}
    left = ElisWord("PS.50.1:1", "бг҃ъ", "(", "")
    assert todays_word(NewWord(left, None, "none", "бг", "бг")) == \
        {"id": "PS.50.1:1", "f": "бг҃ъ", "es": "none", "k": "бг", "b": "("}
    plain = ElisWord("MATT.6.9:6", "на́шъ", "", " ")
    assert todays_word(NewWord(plain, None, "plain", "наш", "нашъ")) == \
        {"id": "MATT.6.9:6", "f": "на́шъ", "k": "наш", "a": " "}


def test_elis_unit_counts_markers_and_variants_across_its_verses():
    def verse(n, forms, markers=(), variants=()):
        words = tuple(ElisWord(f"PS.50.{n}:{i}", f, "", " ") for i, f in enumerate(forms, 1))
        return ElisVerse("PS", 50, n, f"50.{n}", words, markers, variants)

    v0 = verse(0, ["а", "б"], markers=(ElisMarker("zachalo", 3, "Зача́ло 3", 0),))
    v1 = verse(1, ["в", "г", "д"], markers=(ElisMarker("other", None, "Сла́ва", 1),),
               variants=(ElisVariant("е", 3),))
    news = {w.id: NewWord(w, None, "plain", w.form, w.form) for v in (v0, v1) for w in v.words}
    unit = elis_unit(["PS 50.1", "PS 50.2"], [v0, v1], news)
    assert unit["refs"] == ["PS 50.1", "PS 50.2"] and unit["src"] == ["50.0", "50.1"]
    assert [w["id"] for w in unit["w"]] == ["PS.50.0:1", "PS.50.0:2", "PS.50.1:1", "PS.50.1:2",
                                            "PS.50.1:3"]
    assert unit["markers"] == [{"kind": "zachalo", "n": 3, "at": 0},
                               {"kind": "other", "text": "Сла́ва", "at": 3}]
    assert unit["variants"] == [{"text": "е", "at": 5}]
    lone = elis_unit(["PS 50.3"], [verse(3, ["ж"])], {**news, "PS.50.3:1": news["PS.50.0:1"]})
    assert not {"markers", "variants"} & set(lone)


def test_words_of_a_group_are_set_apart_unless_something_joins_them():
    # the treebank gives a sentence's last word no space after it, and a verse can end without one
    words = [{"id": "1", "a": "."}, {"id": "2"}, {"id": "3", "a": "-"}, {"id": "4", "a": " ("},
             {"id": "5", "a": ","}, {"id": "6", "b": " ["}, {"id": "7", "a": "."}]
    assert [w.get("a") for w in spaced(words)] == [". ", " ", "-", " (", ",", " ", "."]
    # a mark that ends in a dash isn't a hyphen: the Psalter ends verses with ":.-"
    assert [w.get("a") for w in spaced([{"id": "1", "a": ":.-"}, {"id": "2"}])] == [":.- ", None]


def test_elis_unit_sets_its_verses_apart():
    v0 = ElisVerse("PS", 129, 0, "129.0", (ElisWord("PS.129.0:1", "степе́ней", "", ","),), (), ())
    v1 = ElisVerse("PS", 129, 1, "129.1", (ElisWord("PS.129.1:1", "И҆з̾", "", " "),), (), ())
    news = {w.id: NewWord(w, None, "plain", w.form, w.form) for v in (v0, v1) for w in v.words}
    assert [w["a"] for w in elis_unit(["PS 129.1"], [v0, v1], news)["w"]] == [", ", " "]


def test_written_json_round_trips(writer):
    body = {"chapter": "MATT 6", "units": [{"refs": ["MATT 6.9"], "src": ["6.9"], "w": []}]}
    path = writer.write("ponomar/elis/MATT/6.json", "elis", body)
    assert json.loads(path.read_text("utf-8")) == {"schema": 1, **body}


def test_writer_checks_rules_reached_through_definitions(writer):
    word = {"id": "zogr:1", "ms": "на", "rd": "на", "k": "на", "l": "L0123456789", "p": "R-",
            "m": "---------n"}
    body = {"chapter": "MATT 6", "primary": {"MATT 6.9": "zogr"},
            "manuscripts": {"zogr": [{"refs": ["MATT 6.9"], "src": ["MATT 6.9"], "w": [word]}]}}
    writer.write("treebank/old/MATT/6.json", "old", body)
    for bad in ({**word, "id": "zogr-1"}, {**word, "rs": "plain"}, {**word, "x": 1}):
        body["manuscripts"]["zogr"][0]["w"] = [bad]
        with pytest.raises(jsonschema.ValidationError):
            writer.write("treebank/old/MATT/6.json", "old", body)


def test_inlining_replaces_references_everywhere_and_refuses_keywords_beside_one():
    from iskoni_data.bundles import _inline
    defs = {"id": {"type": "string", "pattern": "^L"}}
    schema = {"anyOf": [{"$ref": "#/$defs/id"}, {"type": "null"}], "$defs": defs}
    assert _inline(schema, defs) == {"anyOf": [defs["id"], {"type": "null"}]}
    with pytest.raises(ValueError):
        _inline({"$ref": "#/$defs/id", "minLength": 2}, defs)


def test_todays_word_is_found_by_a_written_out_form_only_once_it_is_public():
    # A proposed written-out form (rule, draft) is kept for reviewers, but the word's key is
    # its printed letters until the corpus or a reviewer gives the form.
    abbr = ElisWord("MATT.6.9:12", "ст҃и́тсѧ", "", " ")
    proposed = todays_word(NewWord(abbr, "стыди́тсѧ", "rule", "стыдится", "стыдитсѧ"))
    assert (proposed["e"], proposed["es"], proposed["k"]) == ("стыди́тсѧ", "rule", "стится")
    checked = todays_word(NewWord(abbr, "свѧти́тсѧ", "checked", "святится", "свѧтитсѧ"))
    assert checked["k"] == "святится"
