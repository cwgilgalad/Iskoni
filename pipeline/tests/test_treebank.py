from pathlib import Path

import pytest

from iskoni_data.readers.treebank import load_corrections, read_greek, read_treebank
from iskoni_data.refs import Ref

FIX = Path(__file__).parent / "fixtures" / "treebank-mini.xml"


def test_reads_tokens_and_skips_empty():
    toks = list(read_treebank(FIX))
    assert [t.id for t in toks] == ["zogr:3523813", "zogr:3523814", "psal-sin:9"]
    t = toks[0]
    assert (t.form, t.lemma, t.pos, t.morph) == ("Ѡ҃че", "отьць", "Nb", "-s---mv--i")
    assert (t.ref, t.after, t.greek_id) == (Ref("MATT", 6, 9), " ", "greek-nt:269717")
    assert toks[2].ref == Ref("PS", 17, 1) and toks[2].citation == "17.1"


def test_correction_applied_and_stale_correction_raises(tmp_path):
    good = tmp_path / "c.json"
    good.write_text('[{"token": "zogr:3523814", "field": "lemma", "from": "нашь", "to": "нашь#1",'
                    ' "note": "test", "reported": ""}]', "utf-8")
    toks = list(read_treebank(FIX, load_corrections(good)))
    assert toks[1].lemma == "нашь#1"
    good.write_text(good.read_text("utf-8").replace('"from": "нашь"', '"from": "x"'), "utf-8")
    with pytest.raises(ValueError, match="stale correction"):
        list(read_treebank(FIX, load_corrections(good)))


def test_corrections_name_the_ones_no_word_used(tmp_path):
    path = tmp_path / "c.json"
    path.write_text('[{"token": "zogr:3523814", "field": "lemma", "from": "нашь", "to": "нашь#1",'
                    ' "note": "test", "reported": ""},'
                    ' {"token": "zogr:0", "field": "form", "from": "а", "to": "б",'
                    ' "note": "no such word", "reported": ""}]', "utf-8")
    corrections = load_corrections(path)
    list(read_treebank(FIX, corrections))
    assert corrections.unused() == ["zogr:0 form (no such word)"]


@pytest.mark.sources
def test_real_counts(pinned):
    root = pinned("treebank")
    for name, words, linked in [("proiel/marianus.xml", 57556, 52154),
                                ("torot/zogr.xml", 11704, 10454), ("torot/psal-sin.xml", 30488, 0)]:
        toks = list(read_treebank(root / name))
        assert len(toks) == words and sum(t.greek_id is not None for t in toks) == linked


@pytest.mark.sources
def test_zographensis_lords_prayer(pinned):
    root = pinned("treebank")
    toks = [t for t in read_treebank(root / "torot/zogr.xml") if str(t.ref) == "MATT 6.9"]
    forms = [t.form for t in toks]
    i = forms.index("Ѡ҃че")
    assert forms[i:i + 7] == ["Ѡ҃че", "нашь", "ꙇже", "еси", "на", "небесехъ", "да"]
    assert toks[i + 2].greek_id is None                      # ꙇже has no Greek link
    g = read_greek(root / "proiel/greek-nt.xml", {toks[i].greek_id})[toks[i].greek_id]
    assert (g.form, g.lemma) == ("πάτερ", "πατήρ")


def test_source_info_reads_header_fields():
    from iskoni_data.readers.treebank import read_source_info
    info = read_source_info(FIX)
    assert (info.id, info.title) == ("zogr", "Codex Zographensis")
    assert info.fields["license"] == "CC BY-NC-SA 4.0" and "div" not in info.fields


def test_read_spellings_needs_no_verse_citations(tmp_path):
    from iskoni_data.readers.treebank import read_spellings
    xml = tmp_path / "supr.xml"
    xml.write_text(
        '<proiel><source id="supr"><div><sentence id="1">'
        '<token id="7" form="глагола" lemma="глаголати" part-of-speech="V-" '
        'morphology="3saia----i" citation-part="1"/>'
        '<token id="8" empty-token-sort="P" citation-part="1"/>'
        '</sentence></div></source></proiel>', "utf-8")
    assert list(read_spellings(xml)) == [("глагола", "глаголати", "3saia----i")]
