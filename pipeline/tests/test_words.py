from wordkit import new, old

from iskoni_data.align.words import align_verse, build_forms_dict, carry_grammar, word_score
from iskoni_data.ids import lemma_id


def test_two_old_words_become_one():
    olds = [old(1, "с҃титъ", "свѧтитъ", "свѧтити", "V-", "3spia----i"), old(2, "сѧ", "сѧ", "себе", "Pk")]
    news = [new(1, "ст҃и́тсѧ", "свѧти́тсѧ")]
    pairs = align_verse(olds, news, {})
    assert [(p.old, p.new, p.type) for p in pairs] == [(("zogr:1", "zogr:2"), ("MATT.6.9:1",), "sound")]
    tags = carry_grammar(pairs, {o.token.id: o for o in olds}, {n.word.id: n for n in news})
    assert tags["MATT.6.9:1"].source == "zogr:1" and tags["MATT.6.9:1"].morph == "3spia----i"


def test_substitution_between_anchors_is_one_words_pair():
    olds = [old(1, "тако", "тако", "тако", "Df"), old(2, "оубо", "оубо", "оубо", "Df")]
    news = [new(1, "Си́це"), new(2, "ᲂу҆̀бо")]
    pairs = align_verse(olds, news, {})
    assert [(p.old, p.new, p.type) for p in pairs] == [
        (("zogr:1",), ("MATT.6.9:1",), "words"), (("zogr:2",), ("MATT.6.9:2",), "marks")]


def test_unexpanded_abbreviation_matches_by_skeleton():
    assert word_score([old(1, "богъ", "богъ", "богъ")], [new(1, "бг҃ъ")], {}) >= 0.8


def test_one_old_word_gives_its_grammar_to_the_closer_new_word():
    olds = [old(1, "въскѫѭ", "въскѫѭ", "въскѫѭ", "Du", "----------")]
    news = [new(1, "въ"), new(2, "скꙋ́ю")]
    pairs = align_verse(olds, news, {})
    assert [(p.old, p.new, p.type) for p in pairs] == [
        (("zogr:1",), ("MATT.6.9:1", "MATT.6.9:2"), "sound")]
    tags = carry_grammar(pairs, {o.token.id: o for o in olds}, {n.word.id: n for n in news})
    assert list(tags) == ["MATT.6.9:2"] and tags["MATT.6.9:2"].lemma_id == lemma_id("въскѫѭ", "Du")


def test_old_word_with_no_counterpart_is_text():
    olds = [old(1, "ѥще", "ѥще", "ѥще", "Df"), old(2, "на", "на", "на", "R-")]
    pairs = align_verse(olds, [new(1, "на")], {})
    assert [(p.old, p.new, p.type, p.by) for p in pairs] == [
        (("zogr:1",), (), "text", "suggested"), (("zogr:2",), ("MATT.6.9:1",), "same", "rule")]
    assert carry_grammar(pairs, {o.token.id: o for o in olds}, {"MATT.6.9:1": new(1, "на")}).keys() == {
        "MATT.6.9:1"}


def test_forms_dictionary_vouches_for_a_one_to_one_group():
    olds, news = [old(1, "бѣаше", "бѣаше", "бꙑти", "V-")], [new(1, "бѣ̀")]
    assert word_score(olds, news, {}) == 0.4
    assert word_score(olds, news, {"бе": lemma_id("бꙑти", "V-")}) == 0.9
    assert word_score(olds, news, {"бе": lemma_id("бѣ", "Df")}) == 0.4


def test_forms_dictionary_keeps_keys_with_a_clear_majority():
    be, other = old(1, "бѣаше", "бѣаше", "бꙑти", "V-"), old(2, "бѣ", "бѣ", "бѣ", "Df")
    bye, on, ize = new(1, "бѣ̀"), new(2, "ѻ҆́нъ"), new(3, "и҆́же")
    matched = [(be, bye, 0.9), (be, bye, 0.8), (other, bye, 1.0),     # бе: бꙑти has 2 of 3
               (be, on, 0.9), (be, on, 0.9), (other, on, 0.9), (other, on, 0.9),  # он: half
               (be, ize, 1.0), (be, ize, 0.7)]                        # иже: one good link only
    assert build_forms_dict(matched) == {"бе": lemma_id("бꙑти", "V-")}


def test_group_scores_are_kept_for_the_second_pass(monkeypatch):
    from iskoni_data.align import words
    olds = [old(1, "бѣаше", "бѣаше", "бꙑти", "V-"), old(2, "на", "на", "на", "R-")]
    news = [new(1, "бѣ̀"), new(2, "на")]
    forms = {"бе": lemma_id("бꙑти", "V-")}
    first, second = align_verse(olds, news, {}), align_verse(olds, news, forms)
    assert [p.type for p in first] == ["words", "same"]
    assert [p.type for p in second] == ["forms", "same"]
    computed = []
    real = words._raw_score
    monkeypatch.setattr(words, "_raw_score", lambda o, n: computed.append(1) or real(o, n))
    scores = words.GroupScores(olds, news)
    assert align_verse(olds, news, {}, scores) == first
    once = len(computed)
    assert align_verse(olds, news, forms, scores) == second
    assert len(computed) == once > 0


def test_group_scores_for_other_words_are_refused():
    import pytest

    from iskoni_data.align.words import GroupScores
    olds, news = [old(1, "на", "на", "на", "R-")], [new(1, "на")]
    with pytest.raises(ValueError):
        align_verse(olds, news, {}, GroupScores(list(olds), news))


def test_a_carried_tag_names_the_kind_of_pair_it_came_from():
    # бѣаше (imperfect) and бѣ̀ (aorist) are two forms of one word: the grammar carried over is
    # the old word's, a guess the app must flag. A marks pair carries grammar that fits.
    olds = [old(1, "бѣаше", "бѣаше", "бꙑти", "V-", "3siia----i"),
            old(2, "оубо", "оубо", "оубо", "Df")]
    news = [new(1, "бѣ̀"), new(2, "ᲂу҆̀бо")]
    pairs = align_verse(olds, news, {"бе": lemma_id("бꙑти", "V-")})
    tags = carry_grammar(pairs, {o.token.id: o for o in olds}, {n.word.id: n for n in news})
    assert {w: t.type for w, t in tags.items()} == {"MATT.6.9:1": "forms", "MATT.6.9:2": "marks"}
