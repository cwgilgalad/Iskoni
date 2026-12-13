import pytest

from iskoni_data.refs import Ref, lxx_to_hebrew, todays_word_id, treebank_ref


def test_ref_round_trip():
    assert str(Ref.parse("MATT 6.9")) == "MATT 6.9"
    assert Ref.parse("PS 50.3") == Ref("PS", 50, 3)
    assert Ref.parse("PS 50.3").chapter_key == "PS 50"
    assert min(Ref.parse("MATT 6.10"), Ref.parse("MATT 6.9")) == Ref("MATT", 6, 9)


def test_treebank_ref():
    assert treebank_ref("MATT 5.24", "marianus") == Ref("MATT", 5, 24)
    assert treebank_ref("50.0", "psal-sin") == Ref("PS", 50, 0)
    assert treebank_ref("", "zogr") is None
    assert treebank_ref("MATT 5", "zogr") is None


def test_bom_in_citation_part():
    assert treebank_ref("﻿17.1", "psal-sin") == Ref("PS", 17, 1)


def test_todays_word_id():
    assert todays_word_id("MATT", 6, 9, 5) == "MATT.6.9:5"
    assert todays_word_id("PS", 50, 0, 3) == "PS.50.0:3"


@pytest.mark.parametrize("lxx,heb", [
    (1, "1"), (8, "8"), (9, "9–10"), (10, "11"), (50, "51"), (112, "113"), (113, "114–115"),
    (114, "116"), (115, "116"), (116, "117"), (145, "146"), (146, "147"), (147, "147"),
    (148, "148"), (150, "150"), (151, None)])
def test_lxx_to_hebrew(lxx, heb):
    assert lxx_to_hebrew(lxx) == heb


def test_canonical_order_puts_books_in_bible_order_and_numbers_by_value():
    from iskoni_data.refs import canonical_order
    refs = ["PS 2.1", "MATT 10.1", "JOHN 1.1", "MATT 2.10", "MATT 2.9", "MARK 1.1"]
    assert sorted(refs, key=canonical_order) == ["MATT 2.9", "MATT 2.10", "MATT 10.1",
                                                 "MARK 1.1", "JOHN 1.1", "PS 2.1"]


def test_todays_word_order_puts_books_in_bible_order_and_numbers_by_value():
    from iskoni_data.refs import todays_word_order
    ids = ["PS.1.1:2", "MARK.1.1:1", "MATT.10.1:1", "MATT.9.10:1", "MATT.9.9:10", "MATT.9.9:9"]
    assert sorted(ids, key=todays_word_order) == ["MATT.9.9:9", "MATT.9.9:10", "MATT.9.10:1",
                                                  "MATT.10.1:1", "MARK.1.1:1", "PS.1.1:2"]
