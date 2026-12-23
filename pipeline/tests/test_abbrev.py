from collections import Counter
from dataclasses import astuple

import pytest

from iskoni_data.readers.elis import read_elis
from iskoni_data.readers.treebank import OldToken
from iskoni_data.refs import Ref
from iskoni_data.text.abbrev import (
    GENERATED,
    AbbrevRow,
    AbbrevTable,
    build_elis_rows,
    build_old_rows,
    candidates,
    is_abbreviated,
    load_shortened,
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
    assert b"\r" not in (tmp_path / "a.tsv").read_bytes()       # on Windows too


def test_old_rows_skip_numerals_and_fall_back_to_the_rule():
    rows = {r.form: r for r in build_old_rows([
        tok(1, "Ѡ҃че", "отьць", "Nb", "-s---mv--i"), tok(2, "ѡ҃че", "отьць", "Nb", "-s---mv--i"),
        tok(3, "отьче", "отьць", "Nb", "-s---mv--i"),
        tok(4, "и҃са", "исоусъ", "Ne", "-s---mg--i"),
        tok(5, "р҃", "съто", "Ma", "---------n")])}
    assert rows["ѡ҃че"] == AbbrevRow("ѡ҃че", "отьче", 2, "corpus", "отьць", "-s---mv--i")
    assert rows["и҃са"] == AbbrevRow("и҃са", "исоуса", 1, "rule", "исоусъ", "-s---mg--i")
    assert "р҃" not in rows


def test_other_manuscripts_fill_in_after_the_texts_own_spellings():
    toks = [tok(1, "г҃ла", "глаголати", "V-", "3saia----i"),
            tok(2, "ѡ҃че", "отьць", "Nb", "-s---mv--i"), tok(3, "отьче", "отьць", "Nb", "-s---mv--i")]
    more = [("глагола", "глаголати", "3saia----i")] + [("отче", "отьць", "-s---mv--i")] * 3
    rows = {r.form: r for r in build_old_rows(toks, {"supr": more})}
    assert (rows["г҃ла"].expansion, rows["г҃ла"].status, rows["г҃ла"].source) == (
        "глагола", "corpus", "supr")                   # the row names the text it took it from
    assert (rows["ѡ҃че"].expansion, rows["ѡ҃че"].source) == ("отьче", "")   # its own comes first


def test_a_spelling_from_a_text_that_writes_ы_is_given_ꙑ():
    toks = [tok(1, "г҃лꙑ", "глаголъ", "Nb", "-p---ma--i"),
            tok(2, "влдⷦ҇мъ", "владꙑка", "Nb", "-p---md--i"),
            tok(3, "бж҃ы", "божии", "A-", "-s---mlpsi")]
    more = [("глаголы", "глаголъ", "-p---ma--i"), ("владыкамъ", "владꙑка", "-p---md--i"),
            ("божы", "божии", "-s---mlpsi")]
    rows = {r.form: r.expansion for r in build_old_rows(toks, {"supr": more})}
    assert rows["г҃лꙑ"] == "глаголꙑ" and rows["влдⷦ҇мъ"] == "владꙑкамъ"
    assert rows["бж҃ы"] == "божы"                      # the manuscript itself has ы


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
    row = t.lookup("ѡ҃че", "отьць", "-s---mv--i")
    assert row.expansion == "отьче" and row.status in {"corpus", "checked"}
    rows = list(t.rows())
    corpus = sum(r.count for r in rows if r.status == "corpus")
    # 5,189 of the 7,331 abbreviated old words that are not numerals are written out by a full
    # spelling of the same word and grammar; reviewers may move a few rows from corpus to draft
    # or exception
    assert corpus >= 5150


def test_suprasliensis_titlo_marks_abbreviations():
    # The Suprasliensis edition writes the titlo as U+A66F or U+0346
    assert is_abbreviated("г꙯и") and is_abbreviated("їс͆")


def test_stem_rule_keeps_the_manuscript_letters_of_the_ending():
    assert stem_rule("г҃лоу", "глаголъ", "Nb", "-s---md--i") == "глаголоу"     # not глаголу
    assert stem_rule("с҃нꙑ", "сꙑнъ#1", "Nb", "-p---ma--i") == "сꙑнꙑ"         # not сꙑны


def test_stem_rule_does_not_jump_over_consonants_the_abbreviation_writes_later():
    assert stem_rule("бл҃агте", "благословити", "V-", "2ppma----i") == "благословите"
    assert stem_rule("д҃авдва", "давꙑдовъ", "A-", "-s---ogpsi") == "давꙑдова"
    assert stem_rule("ц҃срствии", "цѣсарьствиѥ", "Nb", "-s---nl--i") == "цѣсарьствии"
    # a vowel may begin the ending, as the manuscripts write these out
    assert stem_rule("г҃лааше", "глаголати", "V-", "3siia----i") == "глаголааше"
    assert stem_rule("и҃соу", "исоусъ", "Ne", "-s---md--i") == "исоусоу"


def test_stem_rule_builds_nothing_when_the_ending_cannot_be_placed():
    # ꙉ where the dictionary writes г: л, и, е are left over though евангел still has them
    assert stem_rule("е҃внꙉлие", "евангелиѥ", "Nb", "-s---na--i") is None


def test_stem_rule_leaves_out_the_letters_a_dictionary_form_marks_optional():
    assert stem_rule("х҃ва", "христ(ос)овъ", "A-", "-p---napsi") == "христова"


def test_candidates_let_the_short_spelling_leave_out_the_last_jer():
    # the scribes write и҃с for исоусъ far more often than и҃съ
    assert candidates("и҃с", Counter({"ꙇсоусъ": 1, "ис": 1})) == [("ꙇсоусъ", 1)]
    # the last ъ may be all that is left out
    assert candidates("г҃рад", Counter({"градъ": 9, "гдрадъ": 1}))[0] == ("градъ", 9)
    # a spelling with the same last letter comes before one with a ъ or ь after it
    assert candidates("г҃м", Counter({"господьмь": 2, "господм": 1})) == [("господм", 1)]
    # one letter under a titlo is most often a number, and says too little
    assert candidates("б҃", Counter({"богобъ": 1})) == []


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


def test_old_rows_take_the_same_grammar_from_other_manuscripts_before_other_grammar():
    # MATT 3.16: the Spirit "descending" is accusative singular; the text's own full spelling
    # of the word is the locative plural, Suprasliensis has the accusative singular
    toks = [tok(1, "дх҃ъ", "доухъ", "Nb", "-s---ma--i"), tok(2, "доусѣхъ", "доухъ", "Nb", "-p---ml--i")]
    more = [("доухъ", "доухъ", "-s---ma--i")]
    assert build_old_rows(toks, {"supr": more}) == [
        AbbrevRow("дх҃ъ", "доухъ", 1, "corpus", "доухъ", "-s---ma--i", "supr")]


def test_old_rows_never_take_a_spelling_of_another_grammar():
    toks = [tok(1, "дх҃ъ", "доухъ", "Nb", "-s---ma--i"), tok(2, "доусѣхъ", "доухъ", "Nb", "-p---ml--i")]
    assert build_old_rows(toks) == [AbbrevRow("дх҃ъ", "доухъ", 1, "rule", "доухъ", "-s---ma--i")]


def test_one_spelling_of_two_words_or_two_grammars_gets_a_row_for_each():
    toks = [tok(1, "сн҃ове", "сꙑнъ#1", "Nb", "-p---mn--i"), tok(2, "сꙑнове", "сꙑнъ#1", "Nb", "-p---mn--i"),
            tok(3, "сн҃ове", "сънъ", "Nb", "-p---mn--i"), tok(4, "сънове", "сънъ", "Nb", "-p---mn--i"),
            tok(5, "г҃лте", "глаголати", "V-", "2ppma----i"),
            tok(6, "глаголѩте", "глаголати", "V-", "2ppma----i"),
            tok(7, "г҃лте", "глаголати", "V-", "2ppia----i"),
            tok(8, "глаголете", "глаголати", "V-", "2ppia----i")]
    rows = {(r.form, r.lemma, r.morph): (r.expansion, r.count) for r in build_old_rows(toks)}
    assert rows == {("сн҃ове", "сꙑнъ#1", "-p---mn--i"): ("сꙑнове", 1),
                    ("сн҃ове", "сънъ", "-p---mn--i"): ("сънове", 1),
                    ("г҃лте", "глаголати", "2ppma----i"): ("глаголѩте", 1),
                    ("г҃лте", "глаголати", "2ppia----i"): ("глаголете", 1)}


def test_old_rows_never_take_a_spelling_shortened_without_a_titlo():
    # MATT 12.23 "the son of David": the edition writes дадовъ, shortened, with no titlo
    toks = [tok(1, "да҃въ", "давꙑдовъ", "A-", "-s---mnpsi"), tok(2, "дадовъ", "давꙑдовъ", "A-", "-s---mnpsi")]
    more = [("дауидовъ", "давꙑдовъ", "-s---mnpsi")]
    rows = build_old_rows(toks, {"supr": more}, frozenset({"дадовъ"}))
    assert [(r.expansion, r.status) for r in rows] == [("дауидовъ", "corpus")]


def test_the_old_table_keeps_the_text_a_spelling_was_taken_from(tmp_path):
    t = AbbrevTable.from_rows([
        AbbrevRow("дх҃ъ", "доухъ", 1, "corpus", "доухъ", "-s---ma--i", "supr"),
        AbbrevRow("ѡ҃че", "отьче", 2, "corpus", "отьць", "-s---mv--i")])
    t.save(tmp_path / "a.tsv")
    assert (tmp_path / "a.tsv").read_text("utf-8").splitlines()[:2] == [
        "form\tlemma\tmorph\texpansion\tsource\tcount\tstatus",
        "дх҃ъ\tдоухъ\t-s---ma--i\tдоухъ\tsupr\t1\tcorpus"]
    loaded = AbbrevTable.load(tmp_path / "a.tsv")
    assert loaded.lookup("дх҃ъ", "доухъ", "-s---ma--i").source == "supr"
    assert loaded.lookup("ѡ҃че", "отьць", "-s---mv--i").source == ""


def test_load_shortened_reads_one_spelling_a_line(tmp_path):
    p = tmp_path / "shortened.txt"
    p.write_text("# spellings shortened without a titlo\nДадовъ   # давꙑдовъ\n\nглааше\n", "utf-8")
    assert load_shortened(p) == {"дадовъ", "глааше"}

def test_a_word_tagged_with_two_parts_of_speech_gets_one_row():
    # PS 17.51 and PS 131.17 tag the same word and grammar Ne and Nb
    toks = [tok(1, "хо҃у", "христ(ос)ъ", "Ne", "-s---md--i"),
            tok(2, "хо҃у", "христ(ос)ъ", "Nb", "-s---md--i")]
    assert [(r.form, r.count) for r in build_old_rows(toks)] == [("хо҃у", 2)]


def test_old_table_rows_name_their_word_and_grammar(tmp_path):
    t = AbbrevTable.from_rows([AbbrevRow("сн҃ове", "сꙑнове", 2, "corpus", "сꙑнъ#1", "-p---mn--i"),
                               AbbrevRow("сн҃ове", "сънове", 1, "corpus", "сънъ", "-p---mn--i"),
                               AbbrevRow("х҃ъ", "христосъ", 5, "draft")])
    t.save(tmp_path / "a.tsv")
    lines = (tmp_path / "a.tsv").read_text("utf-8").splitlines()
    assert lines[0] == "form\tlemma\tmorph\texpansion\tsource\tcount\tstatus"
    assert "сн҃ове\tсънъ\t-p---mn--i\tсънове\t\t1\tcorpus" in lines
    t = AbbrevTable.load(tmp_path / "a.tsv")
    assert t.lookup("Сн҃ове", "сънъ", "-p---mn--i").expansion == "сънове"
    assert t.lookup("сн҃ове", "сꙑнъ#1", "-p---mn--i").expansion == "сꙑнове"
    assert t.lookup("сн҃ове", "сꙑнъ#1", "-p---ma--i") is None
    assert t.lookup("х҃ъ", "христосъ", "-s---mn--i").expansion == "христосъ"   # a row for every word


def test_a_hand_written_row_for_a_spelling_covers_its_generated_rows():
    t = AbbrevTable.from_rows([AbbrevRow("г҃лѭтъ", "глаголѭтъ", 4, "draft"),
                               AbbrevRow("г҃ѣ", "господѣ", 9, "checked", "господь", "-s---ml--i")])
    t.merge_generated([AbbrevRow("г҃лѭтъ", "глѭтъ", 4, "corpus", "глаголати", "3ppia----i"),
                       AbbrevRow("г҃ѣ", "господи", 9, "rule", "господь", "-s---ml--i"),
                       AbbrevRow("г҃ѣ", "господи", 1, "rule", "господь", "-s---mv--i")])
    assert t.lookup("г҃лѭтъ", "глаголати", "3ppia----i").status == "draft"
    assert t.lookup("г҃ѣ", "господь", "-s---ml--i").status == "checked"
    assert t.lookup("г҃ѣ", "господь", "-s---mv--i").status == "rule"
    assert len(list(t.rows())) == 3


def test_load_rejects_half_a_word_and_generated_rows_without_one(tmp_path):
    p = tmp_path / "a.tsv"
    head = "form\tlemma\tmorph\texpansion\tsource\tcount\tstatus\n"
    p.write_text(head + "дх҃ъ\tдоухъ\t\tдоухъ\t\t1\tcorpus\n", "utf-8")
    with pytest.raises(ValueError, match="not both"):
        AbbrevTable.load(p)
    p.write_text(head + "дх҃ъ\tдоухъ\t-s---ma--i\tдоухъ\t\t1\tcorpus\n"
                 "дх҃ъ\t\t\tдоусѣхъ\t\t14\tcorpus\n", "utf-8")
    with pytest.raises(ValueError, match="word and grammar"):
        AbbrevTable.load(p)
    p.write_text(head + "дх҃ъ\tдоухъ\t-s---ma--i\tдоухъ\t\t1\tcorpus\n"
                 "Дх҃ъ\tдоухъ\t-s---ma--i\tдоухъ\t\t2\trule\n", "utf-8")
    with pytest.raises(ValueError, match="two rows"):
        AbbrevTable.load(p)


def test_the_old_table_gives_each_word_its_own_grammar(repo_root):
    t = AbbrevTable.load(repo_root / "data-src/treebank/abbreviations.tsv")

    def written(form, lemma, morph):
        row = t.lookup(form, lemma, morph)
        return row and (row.expansion, row.status in {"corpus", "checked"})

    assert written("дх҃ъ", "доухъ", "-s---ma--i") == ("доухъ", True)         # MATT 3.16, not доусѣхъ
    assert written("о҃ць", "отьць", "-s---mn--i") == ("о҅ть҆ць҆", True)        # MATT 6.4, not отъцемь
    assert written("ц҃сръ", "цѣсарь", "-s---mn--i") == ("цѣсаръ", True)      # MATT 14.9, not цѣсаремъ
    assert written("цр҃ъ", "цѣсарь", "-s---mn--i") == ("цѣсаръ", True)       # PS 2.6
    assert written("ч҃лвкꙑ", "чловѣкъ", "-p---mi--i") == ("чловѣкꙑ", True)  # MATT 6.1, not чловкꙑ
    assert written("гн҃ь", "господьнь", "-s---mnpsi")[0] != "гнемь"          # PS 21.29
    assert written("да҃въ", "давꙑдовъ", "-s---mnpsi")[0] != "дадовъ"         # MATT 12.23
    assert written("г҃лаше", "глаголати", "3siia----i")[0] != "глааше"
    assert written("б҃гви", "благословити", "3saia----i") is None           # MARK 6.41 is not богови


def test_a_reading_form_has_ы_only_where_the_manuscript_does(repo_root):
    # A word not in the table is read as the manuscript spells it, so the table covers every word.
    table = AbbrevTable.load(repo_root / "data-src/treebank/abbreviations.tsv")
    assert [(r.form, r.expansion) for r in table.rows()
            if "ы" in r.expansion and "ы" not in r.form] == []


@pytest.mark.sources
def test_the_old_tables_generated_rows_are_what_the_sources_give(repo_root, pinned):
    from iskoni_data.readers.treebank import load_corrections, read_spellings, read_treebank
    from iskoni_data.sources import OLD_TEXTS, SPELLING_TEXTS
    treebank = pinned("treebank")
    corrections = load_corrections(repo_root / "data-src/treebank/corrections.json")
    tokens = [t for name in OLD_TEXTS for t in read_treebank(treebank / name, corrections)]
    more = {text: list(read_spellings(treebank / path)) for text, path in SPELLING_TEXTS.items()}
    shortened = load_shortened(repo_root / "data-src/treebank/shortened.txt")
    table = AbbrevTable.load(repo_root / "data-src/treebank/abbreviations.tsv")
    committed = {astuple(r) for r in table.rows()}
    table.merge_generated(build_old_rows(tokens, more, shortened))
    assert {astuple(r) for r in table.rows()} ^ committed == set()   # run `iskoni-data abbrev --write`
    assert any(r[3] in GENERATED for r in committed)
