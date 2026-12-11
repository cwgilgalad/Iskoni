import pytest

from iskoni_data.readers.public import (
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


def test_rp_csv_drops_pilcrow():
    vs = read_rp_csv('chapter,verse,text\n1,2,¶Ἀβραὰμ ἐγέννησεν\n', "MATT")
    assert vs[0].text == "Ἀβραὰμ ἐγέννησεν"


def test_greek_lookup_key():
    assert greek_lookup_key("εἰμί#1") == "εἰμί"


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
