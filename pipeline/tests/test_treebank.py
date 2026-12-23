import json
import re
from pathlib import Path

import pytest

from iskoni_data.readers.treebank import (
    load_corrections,
    read_greek,
    read_lemmas,
    read_spellings,
    read_treebank,
)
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


def test_a_correction_to_an_empty_form_drops_the_word(tmp_path):
    path = tmp_path / "c.json"
    path.write_text('[{"token": "zogr:3523814", "field": "form", "from": "нашь", "to": "",'
                    ' "note": "a later hand", "reported": ""}]', "utf-8")
    corrections = load_corrections(path)
    assert [t.id for t in read_treebank(FIX, corrections)] == ["zogr:3523813", "psal-sin:9"]
    assert corrections.unused() == []


def test_corrections_name_the_ones_no_word_used(tmp_path):
    path = tmp_path / "c.json"
    path.write_text('[{"token": "zogr:3523814", "field": "lemma", "from": "нашь", "to": "нашь#1",'
                    ' "note": "test", "reported": ""},'
                    ' {"token": "zogr:0", "field": "form", "from": "а", "to": "б",'
                    ' "note": "no such word", "reported": ""}]', "utf-8")
    corrections = load_corrections(path)
    list(read_treebank(FIX, corrections))
    assert corrections.unused() == ["zogr:0 form (no such word)"]


# Latin x, c and e (written here as \x78, \x63, \x65) inside Cyrillic words, as in Zographensis
# MATT 4.3, the Sinai Psalter's PS 144.10 and Marianus's lemma of недѫжьнъ; FIXME has no
# Cyrillic letter, so it is left as it is.
MIXED = [("\x78лѣби", "хлѣбъ"), ("І\x63повѣдѩтъ", "н\x65дѫжьнъ"), ("Вѣхъ", "FIXME")]
READ = [("хлѣби", "хлѣбъ"), ("Ісповѣдѩтъ", "недѫжьнъ"), ("Вѣхъ", "FIXME")]


def test_latin_look_alikes_in_cyrillic_words_are_read_as_cyrillic(tmp_path):
    tokens = "".join(f'<token id="{n}" form="{form}" lemma="{lemma}" citation-part="MATT 4.3" '
                     'part-of-speech="Nb" morphology="-p---ma--i"/>'
                     for n, (form, lemma) in enumerate(MIXED, 1))
    path = tmp_path / "t.xml"
    path.write_text('<proiel><source id="zogr"><div id="1"><sentence id="1">'
                    f'{tokens}</sentence></div></source></proiel>', "utf-8")
    assert [(t.form, t.lemma) for t in read_treebank(path)] == READ
    assert [(form, lemma) for form, lemma, _ in read_spellings(path)] == READ


# Zographensis marks where a reading starts with з҃ач, five times with a Latin a (\x61 here); the
# text around a word is cleaned word by word, so a Latin word beside it (Mt, made up) is kept.
def test_latin_look_alikes_in_the_text_around_words_are_read_as_cyrillic(tmp_path):
    path = tmp_path / "t.xml"
    path.write_text('<proiel><source id="zogr"><div id="1"><sentence id="1">'
                    '<token id="1" form="зълоба" lemma="злоба" citation-part="MATT 6.34" '
                    'part-of-speech="Nb" morphology="-s---fn--i" presentation-before="Mt "'
                    ' presentation-after=". к҃он. з҃\x61ч. "/>'
                    '<token id="2" form="ѥго" lemma="и" citation-part="MATT 6.34" '
                    'part-of-speech="Pp" morphology="3s---mg--i" presentation-after=" ⁘ з҃\x61ч Mt ⁘"/>'
                    '</sentence></div></source></proiel>', "utf-8")
    assert [(t.before, t.after) for t in read_treebank(path)] == [
        ("Mt ", ". к҃он. з҃ач. "), ("", " ⁘ з҃ач Mt ⁘")]


LATIN, CYRILLIC = re.compile("[A-Za-z]"), re.compile("[Ѐ-ԯⷠ-ⷿꙀ-ꚟ]")


@pytest.mark.sources
def test_no_word_of_the_old_texts_mixes_latin_and_cyrillic_letters(pinned):
    root = pinned("treebank")
    words = [(t.id, t.form, t.lemma) for name in ("proiel/marianus.xml", "torot/zogr.xml",
                                                  "torot/psal-sin.xml")
             for t in read_treebank(root / name)]
    words += [("supr", form, lemma) for form, lemma, _ in read_spellings(root / "torot/supr.xml")]
    assert [w for w in words if any(LATIN.search(s) and CYRILLIC.search(s) for s in w[1:])] == []
    # nor any word in the text around them
    around = [(t.id, word) for name in ("proiel/marianus.xml", "torot/zogr.xml", "torot/psal-sin.xml")
              for t in read_treebank(root / name) for word in f"{t.before} {t.after}".split()]
    assert [w for w in around if LATIN.search(w[1]) and CYRILLIC.search(w[1])] == []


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


@pytest.mark.sources
def test_placeholder_lemmas_are_corrected_where_the_word_is_clear(pinned, repo_root):
    root = pinned("treebank")
    corrections = load_corrections(repo_root / "data-src/treebank/corrections.json")
    words = {t.id: t for t in read_treebank(root / "torot/psal-sin.xml", corrections)}
    assert words["psal-sin:3575393"].lemma == "коньць"                     # PS 7.7, πέρασι
    w = words["psal-sin:3578470"]                                           # PS 21.21, μονογενῆ
    assert (w.lemma, w.pos, w.morph) == ("иночѧдъ", "A-", "-s---fapwi")     # as at PS 34.17
    w = words["psal-sin:3581514"]                                           # PS 35.2 Сѩтъ, φησίν
    assert (w.lemma, w.morph) == ("сѧти", "3spia----i")                     # sęti, 3sg sętъ (LOVe)
    # Вѣхъ (PS 24.19) is struck out in the manuscript: kept, with a note saying so
    assert sorted(t.citation for t in words.values() if t.lemma == "FIXME") == ["24.19"]


@pytest.mark.sources
def test_two_words_of_john_1_are_filed_by_their_greek(pinned, repo_root):
    root = pinned("treebank")
    corrections = load_corrections(repo_root / "data-src/treebank/corrections.json")
    words = {t.id: t for t in read_treebank(root / "torot/zogr.xml", corrections)}
    assert words["zogr:3561626"].lemma == "отьць"              # John 1:14 отъ о҃ца, παρὰ πατρός
    w = words["zogr:3561661"]                                  # John 1:17 ѣко законъ, ὅτι ὁ νόμος
    assert (w.lemma, w.pos) == ("ꙗко#2", "Df")


@pytest.mark.sources
def test_placeholder_lemmas_left_in_place_say_why(pinned, repo_root):
    from iskoni_data.sources import OLD_TEXTS

    path = repo_root / "data-src/treebank/corrections.json"
    kept = {fix["token"]: fix["note"] for fix in json.loads(path.read_text("utf-8"))
            if fix["field"] == "lemma" and fix["from"] == fix["to"] == "FIXME"}
    root = pinned("treebank")
    left = sorted(t.id for name in OLD_TEXTS
                  for t in read_treebank(root / name, load_corrections(path)) if t.lemma == "FIXME")
    assert left == sorted(kept) and all(kept.values())


@pytest.mark.sources
def test_porfirys_note_of_1850_is_not_read_as_psalm_137(pinned, repo_root):
    root = pinned("treebank")
    corrections = load_corrections(repo_root / "data-src/treebank/corrections.json")
    verse = [t.form for t in read_treebank(root / "torot/psal-sin.xml", corrections)
             if t.citation == "137.8"]
    assert verse[-4:] == ["рѫкоу", "твоею", "не", "прѣзьри"]   # the psalm's last words
    # every correction to the psalter is for a word it has; the build checks the other files' too
    assert not [fix for fix in corrections.unused() if fix.startswith("psal-sin:")]


def test_read_lemmas_gives_each_dictionary_word_of_a_file_once(tmp_path):
    path = tmp_path / "t.xml"
    path.write_text("<t>" + "".join(
        f'<token form="{f}" lemma="{lemma}" part-of-speech="Nb"/>'
        for f, lemma in (("миротворьцъ", "миротворьць"), ("миръ", "миръ"), ("мира", "миръ")))
        + '<token empty-token-sort="C"/></t>', "utf-8")
    assert read_lemmas(path) == {("миротворьць", "Nb"), ("миръ", "Nb")}
