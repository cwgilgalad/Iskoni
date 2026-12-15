import json

import pytest

from iskoni_data.text.abbrev import AbbrevRow, AbbrevTable
from iskoni_data.text.fold import fold
from iskoni_data.text.reading import reading_form, shown_reading

T = AbbrevTable.from_rows([AbbrevRow("ѡ҃че", "отьче", 30, "corpus"),
                           AbbrevRow("с҃титъ", "свѧтитъ", 3, "corpus"),
                           AbbrevRow("и҃съ", "исоусъ", 0, "rule")])


@pytest.mark.parametrize("ms,rd", [
    ("Ѡ҃че", "Отьче"), ("с҃титъ", "свѧтитъ"), ("ꙇмѧ", "имѧ"), ("ꙇже", "иже"), ("ѣко", "ꙗко"),
    ("Ѣко", "Ꙗко"), ("вол҄ѣ", "волꙗ"), ("биѣаше", "биꙗаше"), ("хотѣаше", "хотѣаше"),
    ("безаконньѣ", "безаконньꙗ"), ("небесехъ", "небесехъ"), ("о҅твръста", "отвръста")])
def test_reading_form(ms, rd):
    assert reading_form(ms, T)[0] == rd


def test_statuses():
    assert reading_form("Ѡ҃че", T) == ("Отьче", "corpus")
    assert reading_form("и҃съ", T) == ("исоусъ", "rule")
    assert reading_form("нашь", T) == ("нашь", "plain")
    assert reading_form("р҃", T, pos="Ma") == ("р҃", "numeral")


def test_unexpanded_abbreviation_kept_and_flagged():
    assert reading_form("б҃же", T) == ("б҃же", "none")
    assert fold("б҃же") == "бже"            # still findable by its letters


def test_reading_form_takes_the_row_of_the_words_own_dictionary_word_and_grammar():
    t = AbbrevTable.from_rows([AbbrevRow("дх҃ъ", "доухъ", 7, "corpus", "доухъ", "-s---ma--i"),
                               AbbrevRow("б҃гви", "богови", 1, "corpus", "богъ", "-s---md--i")])
    assert reading_form("дх҃ъ", t, "Nb", "доухъ", "-s---ma--i") == ("доухъ", "corpus")
    assert reading_form("б҃гви", t, "Nb", "богъ", "-s---md--i") == ("богови", "corpus")
    assert reading_form("б҃гви", t, "V-", "благословити", "3saia----i") == ("б҃гви", "none")


def test_a_spelling_borrowed_from_suprasliensis_writes_its_little_yus_as_little_yus():
    # The Suprasliensis edition writes ѧ in some words as ⱕ, a Glagolitic letter ("сⱕ", "имⱕ").
    # Borrowed into a reading form it would show a letter no Cyrillic font has.
    t = AbbrevTable.from_rows([AbbrevRow("с҃тааго", "свⱕтааго", 2, "corpus", source="supr"),
                               AbbrevRow("с҃тꙑи", "Ⱕ", 1, "corpus", source="supr")])
    assert reading_form("с҃тааго", t) == ("свѧтааго", "corpus")
    assert reading_form("с҃тꙑи", t) == ("Ѧ", "corpus")


def test_closed_little_yus_is_written_as_little_yus():
    # ꙙ is a way of writing ѧ, in the scribes' own words and in spellings borrowed from the
    # Suprasliensis edition: "holy" would otherwise read свꙙтꙑ beside the manuscripts' свѧтитъ.
    t = AbbrevTable.from_rows([AbbrevRow("с҃тꙑ", "свꙙтꙑ", 6, "corpus", source="supr")])
    assert reading_form("с҃тꙑ", t) == ("свѧтꙑ", "corpus")
    assert reading_form("горꙙ", t) == ("горѧ", "plain")
    assert reading_form("ѣдꙙи", t) == ("ꙗдѧи", "plain")
    assert reading_form("Ꙙзꙑкъ", t) == ("Ѧзꙑкъ", "plain")


def test_shown_reading_matches_the_shared_vectors(repo_root):
    cases = json.loads((repo_root / "pipeline/tests/vectors/shown.json").read_text("utf-8"))["old"]
    reading = [case for case in cases if case["spelling"] == "reading"]
    assert reading
    for case in reading:
        w = case["word"]
        assert shown_reading(w["ms"], w["rd"], w.get("rs")) == case["shown"], case
