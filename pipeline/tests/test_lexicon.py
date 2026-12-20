import hashlib

import pytest

from iskoni_data.align.words import CarriedTag
from iskoni_data.lexicon import (
    LexiconEntry,
    build_lexicon,
    coverage,
    greek_glosses,
    headword,
    lemma_id,
    load_greek_aliases,
    occurrences,
    todays_headwords,
)
from iskoni_data.readers.public import LexEntry, read_dodson
from iskoni_data.readers.treebank import GreekToken, OldToken
from iskoni_data.refs import Ref


def tok(i, lemma, pos="Nb", g=None):
    return OldToken(f"zogr:{i}", "zogr", lemma, lemma, pos, "-s---mn--i", Ref("MATT", 6, 9),
                    "MATT 6.9", "", " ", g)


def test_lemma_id_is_the_sha256_rule():
    assert lemma_id("отьць", "Nb") == "L" + hashlib.sha256("отьць|Nb".encode()).hexdigest()[:10]


def test_homographs_and_parts_of_speech_differ():
    assert lemma_id("миръ#1", "Nb") != lemma_id("миръ#2", "Nb")
    assert lemma_id("да", "Df") != lemma_id("да", "G-") and headword("миръ#2") == "миръ"


def test_collision_raises(monkeypatch):
    import iskoni_data.lexicon as lx
    monkeypatch.setattr(lx, "lemma_id", lambda lemma, pos: "L0000000000")
    with pytest.raises(ValueError, match="lemma id collision"):
        build_lexicon([tok(1, "а"), tok(2, "б")], {})


def test_usually_translates():
    g = {f"greek-nt:{i}": GreekToken(f"greek-nt:{i}", "πάτερ", "πατήρ", "Nb", "-s---mv--i")
         for i in (1, 2, 3)}
    e = build_lexicon([tok(i, "отьць", g=f"greek-nt:{i}") for i in (1, 2, 3)] + [tok(4, "и", "C-")], g)
    assert e[lemma_id("отьць", "Nb")].usually == "πατήρ" and e[lemma_id("отьць", "Nb")].rank == 1


def test_a_word_only_the_spelling_text_has_comes_last_and_counts_for_nothing():
    words = [tok(1, "миръ"), tok(2, "миръ"), tok(3, "творьць")]
    e = build_lexicon(words, {}, [("миротворьць", "Nb", "supr"), ("миръ", "Nb", "supr")])
    made = e[lemma_id("миротворьць", "Nb")]
    assert (made.freq, made.rank, made.greek, made.src) == (0, 3, [], "supr")
    # a word the old texts have is theirs
    peace = e[lemma_id("миръ", "Nb")]
    assert (peace.freq, peace.rank, peace.src) == (2, 1, "")
    assert coverage(e) == coverage(build_lexicon(words, {}))


@pytest.mark.sources
def test_real_coverage_close_to_the_design(pinned):
    from iskoni_data.readers.treebank import read_treebank
    root = pinned("treebank")
    toks = [t for f in ("proiel/marianus.xml", "torot/zogr.xml", "torot/psal-sin.xml")
            for t in read_treebank(root / f)]
    c = coverage(build_lexicon(toks, {}))
    assert c["tokens"] == 99748 and 4150 <= c["lemmas"] <= 4260
    assert 860 <= c["lemmas_for_90"] <= 910 and 1530 <= c["lemmas_for_95"] <= 1600
    assert 2490 <= c["lemmas_for_98"] <= 2600


def test_a_second_greek_homograph_is_counted_as_its_own_word():
    lemmas = ["δέω#2", "δέω#2", "δέω#2", "δέω#1"]
    g = {f"greek-nt:{i}": GreekToken(f"greek-nt:{i}", "ἐδεήθη", lemma, "V-", "3saio----i")
         for i, lemma in enumerate(lemmas)}
    e = build_lexicon([tok(i, "молити", "V-", g=f"greek-nt:{i}") for i in range(4)], g)
    assert e[lemma_id("молити", "V-")].greek == [("δέω#2", 3), ("δέω", 1)]
    assert e[lemma_id("молити", "V-")].usually == "δέω#2"


def test_usually_needs_two_links_and_half_of_them():
    def greek(lemmas):
        g = {f"greek-nt:{i}": GreekToken(f"greek-nt:{i}", lemma, lemma, "Nb", "-s---mn--i")
             for i, lemma in enumerate(lemmas)}
        return [tok(i, "слово", g=f"greek-nt:{i}") for i in range(len(lemmas))], g
    for lemmas, usually in ((["λόγος"], None), (["λόγος", "ῥῆμα", "ῥῆμα", "λόγος", "λόγος"], "λόγος"),
                            (["λόγος", "λόγος", "ῥῆμα", "ῥῆμα", "φωνή"], None)):
        toks, g = greek(lemmas)
        assert build_lexicon(toks, g)[lemma_id("слово", "Nb")].usually == usually, lemmas
    toks, g = greek(["α", "β", "γ", "δ", "ε", "ζ", "ζ"])
    assert build_lexicon(toks, g)[lemma_id("слово", "Nb")].greek == [
        ("ζ", 2), ("α", 1), ("β", 1), ("γ", 1), ("δ", 1)]


def test_occurrences_are_in_canonical_order():
    def at(i, lemma, ref):
        return tok(i, lemma), ref
    items = [at(1, "отьць", "PS 50.3"), at(2, "отьць", "JOHN 1.1"), at(4, "отьць", "MATT 6.9"),
             at(3, "отьць", "MATT 6.9"), at(5, "и", "LUKE 1.1")]
    occ = occurrences(items)
    assert occ[lemma_id("отьць", "Nb")] == [("MATT 6.9", "zogr:4"), ("MATT 6.9", "zogr:3"),
                                           ("JOHN 1.1", "zogr:2"), ("PS 50.3", "zogr:1")]
    assert occ[lemma_id("и", "Nb")] == [("LUKE 1.1", "zogr:5")]


def test_todays_headword_points_at_the_first_word_with_the_most_frequent_citation_form():
    """A pointer to a word of today's text, not its spelling: the headword list is derived
    from the treebank, so it may not copy the GPL text."""
    father, be, good, and_ = (lemma_id(*k) for k in (("отьць", "Nb"), ("бꙑти", "V-"),
                                                      ("благъ", "A-"), ("и", "C-")))
    well = lemma_id("добрѣ", "Df")
    entries = {lid: None for lid in (father, be, good, and_, well)}
    # the later word comes first in each pair, and later words sort first as strings
    rows = [("MARK.1.1:1", father, "Nb", "-s---mn--i", "ѻ҆те́цъ"),
            ("MATT.28.20:5", father, "Nb", "-s---mn--i", "ѻ҆те́цъ"),
            ("MATT.6.9:2", father, "Nb", "-s---mv--i", "ѻ҆́тче"),
            ("MATT.6.9:3", father, "Nb", "-s---mv--i", "ѻ҆́тче"),
            ("MATT.6.9:4", father, "Nb", "-s---mv--i", "ѻ҆́тче"),
            ("MATT.1.1:1", father, "Nb", "-s---mn--i", "Ѻ҆те́цъ"),       # first, but outvoted
            ("MATT.2.1:1", be, "V-", "3spia----i", "є҆́сть"), ("MATT.2.1:2", be, "V-", "3spia----i", "є҆́сть"),
            ("MATT.2.2:1", be, "V-", "--pna----i", "бы́ти"),
            ("LUKE.1.1:1", good, "A-", "-s---fn--i", "блага̀"), ("LUKE.1.1:2", good, "A-", "-s---fn--i", "блага̀"),
            ("LUKE.10.3:2", good, "A-", "-s---mn--i", "бла́гъ"),
            ("LUKE.9.50:1", good, "A-", "-s---mn--i", "бла́гъ"),
            ("PS.1.1:10", and_, "C-", "---------n", "и҆"), ("PS.1.1:9", and_, "C-", "---------n", "и҆"),
            ("MATT.3.1:1", lemma_id("иное", "Nb"), "Nb", "-s---nn--i", "и҆́но"),
            ("JOHN.1.1:1", well, "Df", "-------c-i", "лꙋ́чше"), ("JOHN.1.1:2", well, "Df", "-------c-i", "лꙋ́чше"),
            ("JOHN.1.10:1", well, "Df", "-------p-i", "добрѣ̀"), ("JOHN.1.9:3", well, "Df", "-------p-i", "добрѣ̀")]
    tags = {w: CarriedTag(lid, pos, morph, "zogr:1", 1.0, "same") for w, lid, pos, morph, _ in rows}
    news = {w: form for w, *_, form in rows}
    assert todays_headwords(tags, news, entries) == {
        father: "MATT.28.20:5", be: "MATT.2.2:1", good: "LUKE.9.50:1", and_: "PS.1.1:9",
        well: "JOHN.1.9:3"}


def test_greek_glosses_match_exactly_then_without_accents():
    dodson = {hw: LexEntry(hw, n, brief) for hw, n, brief in (
        ("πατήρ", "3962", "father"), ("λόγος", "3056", "a word"), ("ἤ", "2228", "or"),
        ("ἦ", "2229", "truly"))}
    entries = {"L1": LexiconEntry("L1", "отьць", "отьць", "Nb", 3, 1, [("πατήρ", 2), ("λογος", 1)], None),
               "L2": LexiconEntry("L2", "ли", "ли", "C-", 2, 2, [("η", 2), ("ξξξ", 1)], "η")}
    glosses, missing = greek_glosses(entries, dodson)
    assert glosses == {"πατήρ": {"brief": "father", "strongs": "3962"},
                       "λογος": {"brief": "a word", "strongs": "3056"}}
    assert missing == ["η", "ξξξ"]


def test_greek_glosses_follow_hand_written_aliases():
    dodson = {hw: LexEntry(hw, n, brief) for hw, n, brief in (
        ("γίνομαι", "1096", "I come into being"), ("τις", "5100", "any one"), ("τίς", "5101", "who"))}
    entries = {"L1": LexiconEntry("L1", "бꙑти", "бꙑти", "V-", 3, 1, [("γίγνομαι", 2), ("τὶς", 1)],
                                  "γίγνομαι")}
    glosses, missing = greek_glosses(entries, dodson, {"γίγνομαι": "γίνομαι", "τὶς": "τις"})
    assert glosses == {"γίγνομαι": {"brief": "I come into being", "strongs": "1096"},
                       "τὶς": {"brief": "any one", "strongs": "5100"}} and missing == []
    with pytest.raises(ValueError, match="not in Dodson"):
        greek_glosses(entries, dodson, {"γίγνομαι": "γίγνεσθαι"})


def test_a_second_greek_homograph_takes_only_the_meaning_an_alias_names():
    dodson = {"δέω": LexEntry("δέω", "1210", "I bind"), "δέομαι": LexEntry("δέομαι", "1189", "I beg"),
              "βάτος": LexEntry("βάτος", "0942", "a bush"), "βάτος#2": LexEntry("βάτος", "0943", "a bath"),
              "σύνειμι": LexEntry("σύνειμι", "4895", "I am with")}
    entries = {"L1": LexiconEntry("L1", "молити", "молити", "V-", 5, 1,
                                  [("δέω#2", 2), ("δέω", 1), ("βάτος#2", 1), ("σύνειμι#2", 1)], None),
               "L2": LexiconEntry("L2", "кѫпина", "кѫпина", "Nb", 1, 2, [("βατος", 1)], None)}
    glosses, missing = greek_glosses(entries, dodson, {"δέω#2": "δέομαι", "βάτος#2": "βάτος#2"})
    assert glosses == {"δέω#2": {"brief": "I beg", "strongs": "1189"},
                       "δέω": {"brief": "I bind", "strongs": "1210"},
                       "βάτος#2": {"brief": "a bath", "strongs": "0943"},
                       "βατος": {"brief": "a bush", "strongs": "0942"}}
    assert missing == ["σύνειμι#2"]          # not σύνειμι's meaning: no alias names one


def test_greek_aliases_file_is_read(tmp_path):
    path = tmp_path / "aliases.tsv"
    path.write_text("# comment\ntreebank_lemma\tdodson_headword\nγίγνομαι\tγίνομαι\n\nτὶς\tτις\n", "utf-8")
    assert load_greek_aliases(path) == {"γίγνομαι": "γίνομαι", "τὶς": "τις"}


def test_the_greek_aliases_live_under_the_treebank_notice(repo_root):
    """Their left column is the Greek treebank's lemmas, so they go where its license holds."""
    assert not (repo_root / "data-src/public/greek-aliases.tsv").exists()
    path = repo_root / "data-src/treebank/greek-aliases.tsv"
    text = path.read_text("utf-8")
    assert load_greek_aliases(path)["γίγνομαι"] == "γίνομαι"
    assert "CC BY-SA" not in text and "LICENSE.txt" in text      # no license of its own
    notice = (repo_root / "data-src/treebank/LICENSE.txt").read_text("utf-8")
    assert all(s in notice for s in ("greek-aliases.tsv", "proiel/greek-nt.xml",
                                     "Dodson-Greek-Lexicon", "CC0"))


@pytest.mark.sources
def test_greek_aliases_point_at_dodson_headwords(repo_root, pinned):
    aliases = load_greek_aliases(repo_root / "data-src/treebank/greek-aliases.tsv")
    dodson = read_dodson(pinned("dodson") / "dodson.xml")
    assert len(aliases) == 51 and [a for a, hw in aliases.items() if hw not in dodson] == []
    assert aliases["δέω#2"] == "δέομαι" and dodson[aliases["βάτος#2"]].strongs == "0943"
