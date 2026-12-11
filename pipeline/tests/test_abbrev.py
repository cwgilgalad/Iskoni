from collections import Counter

import pytest

from iskoni_data.readers.elis import read_elis
from iskoni_data.readers.treebank import OldToken
from iskoni_data.refs import Ref
from iskoni_data.text.abbrev import (
    AbbrevRow,
    AbbrevTable,
    build_elis_rows,
    build_old_rows,
    candidates,
    is_abbreviated,
    stem_rule,
)


def tok(i, form, lemma, pos, morph):
    return OldToken(f"marianus:{i}", "marianus", form, lemma, pos, morph, Ref("MATT", 6, 9),
                    "MATT 6.9", "", " ", None)


def verses(*lines):
    return read_elis("#1\n" + "".join(f"{i}| {line}\n" for i, line in enumerate(lines, 1)),
                     "MATT")


def test_is_abbreviated():
    assert is_abbreviated("Ѡ҃че") and is_abbreviated("гдⷭ҇и") and not is_abbreviated("на́шъ")


def test_candidates_pick_most_frequent_full_spelling():
    got = candidates("Ѡ҃че", Counter({"отьче": 30, "отче": 2, "оче": 1, "отьчь": 4}))
    assert got == [("отьче", 30), ("отче", 2)]


def test_stem_rule():
    assert stem_rule("г҃ю", "господь", "Nb", "-s---md--i") == "господю"
    assert stem_rule("и҃са", "исоусъ", "Ne", "-s---mg--i") == "исоуса"
    assert stem_rule("и҃с", "исоусъ", "Ne", "-s---mn--i") == "исоусъ"


def test_merge_keeps_checked_rows(tmp_path):
    t = AbbrevTable.from_rows([AbbrevRow("г҃ѣ", "господѣ", 9, "checked")])
    t.merge_generated([AbbrevRow("г҃ѣ", "господи", 9, "rule"),
                       AbbrevRow("д҃хъ", "доухъ", 4, "corpus")])
    assert t.lookup("г҃ѣ").expansion == "господѣ" and t.lookup("Д҃хъ").status == "corpus"
    t.save(tmp_path / "a.tsv")
    assert AbbrevTable.load(tmp_path / "a.tsv").lookup("г҃ѣ").status == "checked"


def test_old_rows_skip_numerals_and_fall_back_to_the_rule():
    rows = {r.form: r for r in build_old_rows([
        tok(1, "Ѡ҃че", "отьць", "Nb", "-s---mv--i"), tok(2, "ѡ҃че", "отьць", "Nb", "-s---mv--i"),
        tok(3, "отьче", "отьць", "Nb", "-s---mv--i"),
        tok(4, "и҃са", "исоусъ", "Ne", "-s---mg--i"),
        tok(5, "р҃", "съто", "Ma", "---------n")])}
    assert rows["ѡ҃че"] == AbbrevRow("ѡ҃че", "отьче", 2, "corpus")
    assert rows["и҃са"] == AbbrevRow("и҃са", "исоуса", 1, "rule")
    assert "р҃" not in rows


def test_other_manuscripts_fill_in_after_the_texts_own_spellings():
    toks = [tok(1, "г҃ла", "глаголати", "V-", "3saia----i"),
            tok(2, "ѡ҃че", "отьць", "Nb", "-s---mv--i"), tok(3, "отьче", "отьць", "Nb", "-s---mv--i")]
    more = [("глагола", "глаголати", "3saia----i")] + [("отче", "отьць", "-s---mv--i")] * 3
    rows = {r.form: r for r in build_old_rows(toks, more)}
    assert (rows["г҃ла"].expansion, rows["г҃ла"].status) == ("глагола", "corpus")
    assert rows["ѡ҃че"].expansion == "отьче"          # the text's own spelling comes first


def test_todays_rows_are_proposals_with_the_fewest_letters_added():
    rows = {r.form: r for r in build_elis_rows(verses(
        "гдⷭ҇ь гдⷭ҇ь го́рдость го́рдость го́рдость госпо́дь",
        "бг҃ъ богѡ́мъ богѡ́мъ бо́гъ",
        "а҃ а҆́ва"))}
    assert rows["гдⷭ҇ь"] == AbbrevRow("гдⷭ҇ь", "госпо́дь", 2, "rule")
    assert rows["бг҃ъ"].expansion == "бо́гъ"
    assert "а҃" not in rows                            # one letter under a titlo is a numeral


@pytest.mark.sources
def test_tables_cover_the_old_text(repo_root):
    t = AbbrevTable.load(repo_root / "data-src/treebank/abbreviations.tsv")
    assert t.lookup("ѡ҃че").expansion == "отьче" and t.lookup("ѡ҃че").status in {"corpus", "checked"}
    rows = list(t.rows())
    corpus = sum(r.count for r in rows if r.status == "corpus")
    # 5,597 of the 7,331 abbreviated old words that are not numerals; reviewers may move a
    # few rows from corpus to draft or exception
    assert corpus >= 5550


def test_suprasliensis_titlo_marks_abbreviations():
    # The Suprasliensis edition writes the titlo as U+A66F or U+0346
    assert is_abbreviated("г꙯и") and is_abbreviated("їс͆")


def test_stem_rule_keeps_the_manuscript_letters_of_the_ending():
    assert stem_rule("г҃лоу", "глаголъ", "Nb", "-s---md--i") == "глаголоу"     # not глаголу
    assert stem_rule("с҃нꙑ", "сꙑнъ#1", "Nb", "-p---ma--i") == "сꙑнꙑ"         # not сꙑны


def test_candidates_skip_spellings_with_editorial_brackets():
    got = candidates("ѩз҃коу", Counter({"ѩ(з)ъікоу": 3, "ѩзꙑкоу": 1, "[ѩзꙑкоу]": 2}))
    assert got == [("ѩзꙑкоу", 1)]


def test_merge_drops_generated_rows_the_sources_no_longer_give():
    t = AbbrevTable.from_rows([AbbrevRow("с҃нъ", "сꙑнъ", 3, "corpus"),
                               AbbrevRow("г҃ѣ", "господѣ", 9, "draft")])
    t.merge_generated([AbbrevRow("д҃хъ", "доухъ", 4, "corpus")])
    assert t.lookup("с҃нъ") is None and t.lookup("г҃ѣ").status == "draft"


def test_load_rejects_unknown_status_and_repeated_spellings(tmp_path):
    p = tmp_path / "a.tsv"
    p.write_text("form\texpansion\tcount\tstatus\nг҃ь\tгосподь\t3\tchecekd\n", "utf-8")
    with pytest.raises(ValueError, match="checekd"):
        AbbrevTable.load(p)
    p.write_text("form\texpansion\tcount\tstatus\nг҃ь\tгосподь\t3\tcorpus\n"
                 "Г҃ь\tгосподь\t1\tdraft\n", "utf-8")
    with pytest.raises(ValueError, match="two rows"):
        AbbrevTable.load(p)
