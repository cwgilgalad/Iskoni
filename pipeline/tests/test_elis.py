import pytest

from iskoni_data.readers.elis import ElisMarker, ElisVariant, read_elis

LINE_6_9 = ("9| Си́це ᲂу҆̀бо моли́тесѧ вы̀: ѻ҆́ч҃е на́шъ, и҆́же є҆сѝ на нб҃сѣ́хъ, "
            "да ст҃и́тсѧ и҆́мѧ твоѐ: ")


def test_matthew_6_9_words():
    v = read_elis("#6\n" + LINE_6_9 + "\n", "MATT")[0]
    assert [w.form for w in v.words] == ["Си́це", "ᲂу҆̀бо", "моли́тесѧ", "вы̀", "ѻ҆́ч҃е", "на́шъ",
        "и҆́же", "є҆сѝ", "на", "нб҃сѣ́хъ", "да", "ст҃и́тсѧ", "и҆́мѧ", "твоѐ"]
    assert v.label == "6.9" and v.words[4].id == "MATT.6.9:5" and v.words[3].after == ": "


def test_printed_form_kept_byte_for_byte():
    v = read_elis("#6\n" + LINE_6_9, "MATT")[0]
    assert "".join(w.before + w.form + w.after for w in v.words) == LINE_6_9[3:]


def test_zachalo_marker():
    v = read_elis("#1\n1| **(Зача́ло 1)** Зача́ло є҆ѵⷢ҇лїа\n", "MARK")[0]
    assert v.markers == (ElisMarker("zachalo", 1, "Зача́ло 1", 0),)
    assert [w.form for w in v.words] == ["Зача́ло", "є҆ѵⷢ҇лїа"]


def test_abbreviated_zachalo_marker():
    v = read_elis("#1\n5| **(Заⷱ҇ 2)** Бы́сть\n", "MARK")[0]
    assert (v.markers[0].kind, v.markers[0].n) == ("zachalo", 2)


def test_variant_braces():
    v = read_elis("#6\n34| не пецы́тесѧ ᲂу҆̀бо {попече́нїе} на ᲂу҆́трѣ:\n", "MATT")[0]
    assert v.variants == (ElisVariant("попече́нїе", 3),)      # 3 words come before it
    assert [w.form for w in v.words] == ["не", "пецы́тесѧ", "ᲂу҆̀бо", "на", "ᲂу҆́трѣ"]


def test_bracketed_letters_stay_in_word():
    v = read_elis("#1\n1| сло́во [и҆] бг҃ъ\n", "JOHN")[0]
    assert [w.form for w in v.words] == ["сло́во", "[и҆]", "бг҃ъ"]


def test_psalm_title_is_verse_zero():
    vs = read_elis("#50\n0| Въ коне́цъ, ѱало́мъ дв҃дꙋ\n1| Поми́лꙋй мѧ̀\n", "PS")
    assert [v.label for v in vs] == ["50.0", "50.1"] and vs[0].words[0].id == "PS.50.0:1"


def test_unknown_line_raises():
    with pytest.raises(ValueError):
        read_elis("#1\nwhat is this\n", "MATT")


@pytest.mark.sources
def test_real_gospels_and_psalter(pinned):
    elis = pinned("ponomar") / "Ponomar/languages/cu/bible/elis"
    gospels = sum(len(read_elis((elis / f"{s}.text").read_text("utf-8"), b))
                  for b, s in [("MATT", "Mt"), ("MARK", "Mk"), ("LUKE", "Lk"), ("JOHN", "Jn")])
    assert gospels == 3779
    psalms = read_elis((elis / "Psalm.text").read_text("utf-8"), "PS")
    assert len({v.chapter for v in psalms}) == 151
    assert [v.verse for v in psalms if v.chapter == 50] == [0, 1] + list(range(3, 21))


def test_unnumbered_zachalo_marker():
    # Three readings in Matthew and Luke are marked **(Заⷱ҇)** with no number.
    v = read_elis("#7\n7| **(Заⷱ҇)** Проси́те\n", "MATT")[0]
    assert v.markers == (ElisMarker("zachalo", None, "Заⷱ҇", 0),)


def test_book_end_note_is_not_a_verse():
    vs = read_elis("#50\n26| И҆ сконча́сѧ.\n"
                   " Коне́цъ кни́зѣ пе́рвѣй мѡѷсе́овѣ: и҆́мать въ себѣ̀ гла́въ 50\n", "GEN")
    assert [v.label for v in vs] == ["50.26"]
