import pytest

from iskoni_data.greek_accents import accent_verse, render

ANT = "ουτως ουν προσευχεσθε υμεις· πατερ ημων ο εν τοις ουρανοις· αγιασθητω το ονομα σου·"
RP = "Οὕτως οὖν προσεύχεσθε ὑμεῖς· Πάτερ ἡμῶν ὁ ἐν τοῖς οὐρανοῖς, ἁγιασθήτω τὸ ὄνομά σου."


def test_matthew_6_9_takes_rp_letters_and_patriarchal_punctuation():
    words = accent_verse(ANT, RP, {})
    assert render(words) == ("Οὕτως οὖν προσεύχεσθε ὑμεῖς· Πάτερ ἡμῶν ὁ ἐν τοῖς οὐρανοῖς· "
                             "ἁγιασθήτω τὸ ὄνομά σου·")
    assert all(w.accented for w in words)


def test_unique_lexicon_entry_fills_a_gap_with_grave_before_a_word():
    words = accent_verse("και ιδου ηλθεν", "Καὶ ἦλθεν", {"ιδου": {"ἰδού"}})
    assert render(words) == "Καὶ ἰδοὺ ἦλθεν"


def test_ambiguous_word_left_unaccented():
    words = accent_verse("ο λογος", None, {"ο": {"ὁ", "ὃ"}, "λογοσ": {"λόγος"}})
    assert render(words) == "ο λόγος" and [w.accented for w in words] == [False, True]


def test_elision_mark_kept():
    assert render(accent_verse("αλλ οι", "ἀλλ᾽ οἱ", {})) == "ἀλλ᾽ οἱ"


def test_leading_dash_kept():
    assert render(accent_verse("— καιτοιγε", "καίτοιγε", {})) == "— καίτοιγε"



def test_grave_before_patriarchal_punctuation_becomes_acute():
    assert render(accent_verse("γυνη, και", "γυνὴ καὶ", {})) == "γυνή, καὶ"


def test_brackets_do_not_stop_a_grave():
    words = accent_verse("και [ιδου] ηλθεν", "Καὶ ἦλθεν", {"ιδου": {"ἰδού"}})
    assert render(words) == "Καὶ [ἰδοὺ] ἦλθεν"


def test_acute_takes_a_grave_where_the_patriarchal_text_drops_the_pause():
    assert render(accent_verse("ιδου αγγελος", "ἰδού, ἄγγελος", {})) == "ἰδοὺ ἄγγελος"


def test_acute_before_an_enclitic_is_kept():
    assert render(accent_verse("υιος μου", "υἱός μου", {})) == "υἱός μου"


def test_interrogative_keeps_its_acute():
    assert render(accent_verse("υμας τι εξεστιν", "ὑμᾶς τί, ἔξεστιν", {})) == "ὑμᾶς τί ἔξεστιν"


@pytest.mark.sources
def test_gospels_are_at_least_99_percent_accented(pinned):
    from iskoni_data.greek_accents import build_accent_lexicon
    from iskoni_data.readers.public import ANT_FILES, RP_FILES, read_antoniades, read_rp_csv
    ant_root, rp_root = pinned("antoniades"), pinned("rp2005")
    rp = {b: read_rp_csv((rp_root / f"editions/rp2005/csv/accented/no-variants/{f}.csv")
                         .read_text("utf-8"), b) for b, f in RP_FILES.items()}
    lex = build_accent_lexicon(v for vs in rp.values() for v in vs)
    total = accented = 0
    for b, f in ANT_FILES.items():
        rp_by = {(v.chapter, v.verse): v.text for v in rp[b]}
        for v in read_antoniades((ant_root / f"textonly/unicode/{f}.txt").read_text("utf-8"), b):
            ws = accent_verse(v.text, rp_by.get((v.chapter, v.verse)), lex)
            total += len(ws)
            accented += sum(w.accented for w in ws)
    assert accented / total >= 0.99
