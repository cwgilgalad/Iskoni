from wordkit import new, old

from iskoni_data.align.differences import classify
from iskoni_data.ids import lemma_id


def test_types():
    assert classify([old(1, "ꙇже", "иже", "иже")], [new(1, "и҆́же")], {}, False) == ("marks", "rule")
    assert classify([old(1, "еси", "еси", "бꙑти")], [new(1, "є҆сѝ")], {}, False) == ("marks", "rule")
    assert classify([old(1, "бѫдетъ", "бѫдетъ", "бꙑти")], [new(1, "бꙋ́детъ")], {},
                    False) == ("sound", "rule")
    assert classify([old(1, "нашь", "нашь", "нашь")], [new(1, "на́шъ")], {}, False) == ("sound", "rule")
    assert classify([old(1, "на", "на", "на")], [new(1, "на")], {}, False) == ("same", "rule")
    forms = {"бе": lemma_id("бꙑти", "V-")}
    assert classify([old(1, "бѣаше", "бѣаше", "бꙑти", "V-")], [new(1, "бѣ̀")], forms,
                    False) == ("forms", "suggested")
    assert classify([old(1, "отъпоусти", "отъпоусти", "отъпоустити", "V-")], [new(1, "ѡ҆ста́ви")], {},
                    False) == ("words", "suggested")
    assert classify([old(1, "Искони", "Искони", "искони", "Df")], [new(1, "Въ"), new(2, "нача́лѣ")],
                    {}, False) == ("words", "suggested")
    assert classify([old(1, "ѥще", "ѥще", "ѥще", "Df")], [], {}, False) == ("text", "suggested")
    assert classify([old(1, "богъ", "богъ", "богъ")], [new(1, "бг҃ъ")], {}, True) == ("sound", "suggested")


def sound(olds, news):
    return classify(olds, news, {}, False) == ("sound", "rule")


def test_regular_sound_changes_are_sound_by_rule():
    # a jer spoken as о or е inside a word, or at the end of a preposition or нъ
    assert sound([old(1, "нъ", "нъ", "нъ", "C-")], [new(1, "но")])
    assert sound([old(1, "въ", "въ", "въ", "R-")], [new(1, "во")])
    assert sound([old(1, "сътвори", "сътвори", "сътворити", "V-")], [new(1, "сотворѝ")])
    assert sound([old(1, "дьнь", "дьнь", "дьнь")], [new(1, "де́нь")])
    assert sound([old(1, "въ", "въ", "въ", "R-"), old(2, "ньже", "ньже", "иже", "Pr")],
                 [new(1, "во́ньже")])
    # и spoken ы at the start of a root after a prefix, and after ц
    assert sound([old(1, "вьзиде", "вьзиде", "вьзити", "V-")], [new(1, "взы́де")])
    assert sound([old(1, "пророци", "пророци", "пророкъ", "Nb", "-p---mn--i")], [new(1, "проро́цы")])


def test_a_different_ending_is_not_a_sound_change():
    # a word's last jer is silent: ново is another form of новъ, матере of матерь
    assert not sound([old(1, "новъ", "новъ", "новъ", "A-")], [new(1, "но́во")])
    assert not sound([old(1, "матерь", "матерь", "мати")], [new(1, "ма́тере")])
    # elsewhere ы marks another form: хлѣби is nominative, хлѣ́бы accusative
    assert not sound([old(1, "хлѣби", "хлѣби", "хлѣбъ", "Nb", "-p---mn--i")], [new(1, "хлѣ́бы")])
