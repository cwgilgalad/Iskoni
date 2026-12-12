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
