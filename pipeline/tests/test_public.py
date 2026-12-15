import pytest

from iskoni_data.readers.public import (
    LexEntry,
    greek_lookup_key,
    read_antoniades,
    read_dodson,
    read_rp_csv,
    read_vpl,
)


def test_inline_verse_marker_splits_verse():
    text = ("4:1 ως ουν εγνω ο κυριος η ιωαννης4:2— καιτοιγε ιησους αυτος ουκ εβαπτιζεν, αλλ οι\r\n"
            " μαθηται αυτου—\r\n4:3 αφηκεν την ιουδαιαν\r\n")
    vs = read_antoniades(text, "JOHN")
    assert [(v.chapter, v.verse) for v in vs] == [(4, 1), (4, 2), (4, 3)]
    assert vs[0].text.endswith("ιωαννης")
    assert vs[1].text == "— καιτοιγε ιησους αυτος ουκ εβαπτιζεν, αλλ οι μαθηται αυτου—"


def test_vpl_keeps_only_known_books(tmp_path):
    p = tmp_path / "x.txt"
    p.write_text("MAT 6:9 After this manner [was]\nPSA 50:3 Have mercy\nACT 1:1 no\n", "utf-8")
    vs = read_vpl(p)
    assert [(v.book, v.chapter, v.verse) for v in vs] == [("MATT", 6, 9), ("PS", 50, 3)]
    assert vs[0].text == "After this manner [was]"


def test_vpl_keeps_lettered_verses(tmp_path):
    p = tmp_path / "x.txt"
    p.write_text("PSA 115:4 I will take the cup\nPSA 115:4a I will pay my vows\nPSA 115:6 Precious\n",
                 "utf-8")
    vs = read_vpl(p)
    assert [(v.chapter, v.verse, v.suffix) for v in vs] == [(115, 4, ""), (115, 4, "a"), (115, 6, "")]
    assert vs[1].text == "I will pay my vows"


def test_vpl_line_it_cannot_read_is_an_error(tmp_path):
    p = tmp_path / "x.txt"
    p.write_text("PSA 115:4 I will take the cup\nPSA 115 broken\n", "utf-8")
    with pytest.raises(ValueError, match="line 2"):
        read_vpl(p)


def test_brentons_lettered_verses_are_read(repo_root):
    for name in ("eng-Brenton", "grcbrent"):
        vs = read_vpl(repo_root / f"data-src/public/ebible/{name}.vpl.txt")
        assert [(v.chapter, v.verse, v.suffix) for v in vs if v.suffix] == [(115, 4, "a"),
                                                                            (144, 13, "a")]


def test_rp_csv_drops_pilcrow():
    vs = read_rp_csv('chapter,verse,text\n1,2,¶Ἀβραὰμ ἐγέννησεν\n', "MATT")
    assert vs[0].text == "Ἀβραὰμ ἐγέννησεν"


def test_greek_lookup_key():
    assert greek_lookup_key("εἰμί#1") == "εἰμί" and greek_lookup_key("λόγος") == "λόγος"
    assert greek_lookup_key("δέω#2") == "δέω#2"          # a second homograph is another word


def test_dodson_keeps_a_second_entry_with_the_same_headword_numbered(tmp_path):
    path = tmp_path / "dodson.xml"
    path.write_text(
        '<TEI xmlns="http://www.crosswire.org/2008/TEIOSIS/namespace"><text><body>'
        '<entry n="βάτος | 0942"><orth>βάτος, ου, ὁ, ἡ</orth><def role="brief">a thorn bush</def></entry>'
        '<entry n="βάτος | 0943"><orth>βάτος, ου, ὁ</orth><def role="brief">a bath</def></entry>'
        '</body></text></TEI>', "utf-8")
    lex = read_dodson(path)
    assert lex["βάτος"] == LexEntry("βάτος", "0942", "a thorn bush")
    assert lex["βάτος#2"] == LexEntry("βάτος", "0943", "a bath")


@pytest.mark.sources
def test_real_public_texts(pinned, repo_root):
    from iskoni_data.readers.public import ANT_FILES
    ant = pinned("antoniades") / "textonly/unicode"
    ant_refs = {(v.book, v.chapter, v.verse) for b, f in ANT_FILES.items()
                for v in read_antoniades((ant / f"{f}.txt").read_text("utf-8"), b)}
    ebible = repo_root / "data-src/public/ebible"
    kjv = {(v.book, v.chapter, v.verse) for v in read_vpl(ebible / "eng-kjv2006.vpl.txt")
           if v.book != "PS"}
    web = {(v.book, v.chapter, v.verse) for v in read_vpl(ebible / "eng-web.vpl.txt")
           if v.book != "PS"}
    assert len(kjv) == 3779 and ant_refs == kjv == web
    lex = read_dodson(pinned("dodson") / "dodson.xml")
    assert lex["πατήρ"].brief == "father, Father, ancestor"
    assert lex["οὐρανός"].brief == "the sky, the heaven" and len(lex) > 5000
    assert lex["βάτος#2"].strongs == "0943"                  # Luke 16:6, the liquid measure
