import pytest

from iskoni_data.align.versemap import (
    VerseGroup,
    VerseMap,
    check_complete,
    compose,
    english_score,
    length_score,
    load_chapters,
    map_chapter,
    map_manuscript_chapter,
    merge_ref_groups,
    slavonic_score,
    verse_number,
)


def test_compose_joins_through_the_middle():
    lxx_to_brenton = [VerseGroup(("50.1", "50.2", "50.3"), ("50.1",)),
                      VerseGroup(("50.4",), ("50.2",))]
    brenton_to_canon = [VerseGroup(("PS 50.1",), ("50.1",)), VerseGroup(("PS 50.2",), ("50.2",)),
                        VerseGroup(("PS 50.3",), ("50.3",)), VerseGroup(("PS 50.4",), ("50.4",))]
    assert compose(lxx_to_brenton, brenton_to_canon) == [
        VerseGroup(("PS 50.1", "PS 50.2", "PS 50.3"), ("50.1",)),
        VerseGroup(("PS 50.4",), ("50.2",))]


def test_merge_ref_groups():
    assert merge_ref_groups([("PS 50.1",), ("PS 50.2",)], [("PS 50.1", "PS 50.2")],
                            [("PS 50.3",)]) == [("PS 50.1", "PS 50.2"), ("PS 50.3",)]


def test_check_complete_finds_duplicates_and_gaps():
    groups = [VerseGroup(("PS 1.1",), ("1",)), VerseGroup(("PS 1.1",), ("2",))]
    problems = check_complete(groups, ["PS 1.1", "PS 1.2"], ["1", "2", "3"])
    assert any("PS 1.1" in p for p in problems) and any("PS 1.2" in p for p in problems)
    assert any("3" in p for p in problems)


def test_slavonic_score_compares_folded_text():
    assert slavonic_score(["Поми́лꙋй мѧ̀"], ["помилоуй", "мѩ"]) == 1.0
    assert slavonic_score(["мѧ"], ["нб҃о"]) == 0.0


def test_length_score_scales_the_first_side():
    assert length_score(["abcd"], ["abcdefgh"], 2.0) == 1.0
    assert length_score(["ab, c"], ["abcdef"], 1.0) == 0.5
    assert length_score(["ab"], [""], 1.0) == 0.0


def test_english_score_is_dice_on_words():
    assert english_score(["The Lord is"], ["the LORD;"]) == 0.8


def test_verse_number_reads_lettered_verses():
    assert [verse_number(x) for x in ("JOHN 1.52", "50.0", "115.4a")] == [52, 0, 4]


def test_number_bonus_settles_a_tie():
    canon, src = [("JOHN 1.1", "x"), ("JOHN 1.2", "x")], [("JOHN 1.2", "x")]
    assert map_chapter(canon, src, lambda a, b: 0.5, number_bonus=True) == [
        VerseGroup(("JOHN 1.1",), ()), VerseGroup(("JOHN 1.2",), ("JOHN 1.2",))]


def word_score(a, b):
    x, y = set(" ".join(a).split()), set(" ".join(b).split())
    return 2 * len(x & y) / (len(x) + len(y)) if x and y else 0.0


def test_manuscript_verse_past_its_last_number_is_found():
    canon = [("LUKE 17.1", "a b c"), ("LUKE 17.2", "d e f"), ("LUKE 17.3", "g h i"),
             ("LUKE 17.4", "j k l")]
    src = [("LUKE 17.1", "a b c"), ("LUKE 17.2", "d e f"), ("LUKE 17.3", "j k l")]
    assert map_manuscript_chapter(canon, src, word_score) == [
        VerseGroup(("LUKE 17.1",), ("LUKE 17.1",)), VerseGroup(("LUKE 17.2",), ("LUKE 17.2",)),
        VerseGroup(("LUKE 17.3",), ()), VerseGroup(("LUKE 17.4",), ("LUKE 17.3",))]


def test_manuscript_fragment_gets_no_groups_beyond_its_verses():
    canon = [(f"MATT 5.{v}", f"w{v} x{v} y{v}") for v in range(1, 7)]
    src = [("MATT 5.3", "w3 x3 y3"), ("MATT 5.4", "w4 x4 y4")]
    assert map_manuscript_chapter(canon, src, word_score) == [
        VerseGroup(("MATT 5.3",), ("MATT 5.3",)), VerseGroup(("MATT 5.4",), ("MATT 5.4",))]


def test_verse_map_round_trips_one_group_per_line(tmp_path):
    vm = VerseMap("ponomar", "psalter",
                  {"PS 50": [VerseGroup(("PS 50.1", "PS 50.2"), ("50.0",)),
                             VerseGroup(("PS 50.3",), ("50.1",))],
                   "PS 2": [VerseGroup(("PS 2.0",), ())]}, {"PS 50"})
    path = tmp_path / "maps/psalter/ponomar.json"
    vm.save(path)
    assert VerseMap.load(path) == vm
    assert b"\r" not in path.read_bytes()           # on Windows too
    assert '{"canon": ["PS 2.0"], "src": []}' in path.read_text("utf-8").splitlines()[6]


def test_lxx2012_psalms_113_to_115_are_read_into_brentons_psalms(repo_root):
    # eBible's LXX2012 divides these psalms as the Hebrew does; its own labels are kept.
    psalms = load_chapters("psalter", "lxx2012", repo_root, repo_root / ".cache/sources")
    labels = {ch: [label for label, _ in psalms[ch]] for ch in ("PS 113", "PS 114", "PS 115")}
    assert labels["PS 113"] == [f"113.{v}" for v in range(1, 9)] + [f"114.{v}" for v in range(1, 19)]
    assert labels["PS 114"] == [f"115.{v}" for v in range(1, 10)]
    assert labels["PS 115"] == [f"115.{v}" for v in range(10, 20)]


def maps(repo_root, coll, name):
    return VerseMap.load(repo_root / f"data-src/public/maps/{coll}/{name}.json")


@pytest.mark.sources
def test_psalm_50_ponomar(repo_root):
    g = maps(repo_root, "psalter", "ponomar").groups["PS 50"]
    assert g[0] == VerseGroup(("PS 50.1", "PS 50.2"), ("50.0",))
    assert g[1] == VerseGroup(("PS 50.3",), ("50.1",))
    assert g[2] == VerseGroup(("PS 50.4",), ("50.3",))
    assert g[-1] == VerseGroup(("PS 50.21",), ("50.20",)) and len(g) == 20


@pytest.mark.sources
def test_psalm_50_lxx2012_and_brenton(repo_root):
    g = maps(repo_root, "psalter", "lxx2012").groups["PS 50"]
    assert g[0] == VerseGroup(("PS 50.1", "PS 50.2", "PS 50.3"), ("50.1",))
    assert g[1] == VerseGroup(("PS 50.4",), ("50.2",))
    assert g[-1] == VerseGroup(("PS 50.21",), ("50.19",))
    b = maps(repo_root, "psalter", "brenton").groups["PS 50"]
    assert b == [VerseGroup((f"PS 50.{v}",), (f"50.{v}",)) for v in range(1, 22)]


@pytest.mark.sources
def test_psalm_11_ponomar_title_is_verse_1(repo_root):
    g = maps(repo_root, "psalter", "ponomar").groups["PS 11"]
    assert g[0] == VerseGroup(("PS 11.1",), ("11.0",)) and g[1] == VerseGroup(("PS 11.2",), ("11.1",))


@pytest.mark.sources
def test_marianus_john_1_numbering(repo_root):
    g = maps(repo_root, "gospels", "marianus").groups["JOHN 1"]
    by_src = {x.src: x.canon for x in g}
    assert by_src[("JOHN 1.52",)] == ("JOHN 1.51",) and by_src[("JOHN 1.50",)] == ("JOHN 1.49",)


@pytest.mark.sources
def test_lxx2012_psalms_113_to_115_map_through_brenton(repo_root):
    lxx = maps(repo_root, "psalter", "lxx2012")
    canon_of = {s: g.canon for ch in ("PS 113", "PS 114", "PS 115") for g in lxx.groups[ch] for s in g.src}
    assert canon_of["114.1"] == ("PS 113.9",)                     # "Not to us, O Lord"
    assert canon_of["115.3"] == ("PS 114.3", "PS 114.4")          # Brenton's 114.3-5
    assert canon_of["115.14"] == ("PS 115.5",)                    # "I will pay my vows", Brenton's 115.4a


@pytest.mark.sources
def test_every_source_verse_in_exactly_one_group(repo_root, pinned):
    from iskoni_data.align.versemap import verse_labels
    pinned("treebank")                            # skip if the sources aren't fetched
    for coll, names in [("gospels", ["marianus", "zogr"]),
                        ("psalter", ["ponomar", "brenton", "grcbrent", "lxx2012"])]:
        for name in names:
            vm = maps(repo_root, coll, name)
            for chapter, groups in vm.groups.items():
                canon, src = verse_labels(coll, name, chapter, repo_root,
                                          repo_root / ".cache/sources")
                assert check_complete(groups, canon, src) == [], (name, chapter)


# Psalter groups with a verse on one side only: titles or a colophon that one text has and the
# other doesn't. Any other such group is a verse placed under no number, or a number left empty.
ONE_SIDED = {"ponomar": {"PS 2.0", "PS 36.0", "115.0"},
             **{name: {"PS 2.0", "71.20"} for name in ("brenton", "grcbrent", "lxx2012")}}


def test_psalter_groups_with_a_verse_on_one_side_only_are_the_known_ones(repo_root):
    for name, known in ONE_SIDED.items():
        found = {label for groups in maps(repo_root, "psalter", name).groups.values()
                 for g in groups if not g.canon or not g.src for label in g.canon + g.src}
        assert found == known, name


def test_ponomar_titles_are_placed_with_the_verses_that_hold_them(repo_root):
    canon_of = {g.src: g.canon for groups in maps(repo_root, "psalter", "ponomar").groups.values()
                for g in groups}
    for psalm in (31, 94, 95, 136):               # the Sinai Psalter opens verse 1 with the title
        assert canon_of[(f"{psalm}.0", f"{psalm}.1")] == (f"PS {psalm}.1",)
    assert canon_of[("59.0",)] == ("PS 59.1", "PS 59.2")     # its title fills 59.1 and 59.2


def test_verses_the_sinai_psalter_lacks_are_numbered_as_brenton_numbers_them(repo_root):
    by_map = {name: {g.src: g.canon for groups in maps(repo_root, "psalter", name).groups.values()
                     for g in groups} for name in ONE_SIDED}
    for name in ("brenton", "grcbrent"):
        assert by_map[name][("67.36",)] == ("PS 67.36",) and by_map[name][("144.18",)] == ("PS 144.18",)
    for name in ("ponomar", "lxx2012"):           # they number Psalm 67's title, or its first verse, 67.1
        assert by_map[name][("67.19",)] == ("PS 67.20",) and by_map[name][("67.35",)] == ("PS 67.36",)
        assert by_map[name][("144.18",)] == ("PS 144.18",)


@pytest.mark.sources
def test_the_canon_takes_brentons_verses_where_the_sinai_psalter_has_none(repo_root):
    canon = load_chapters("psalter", "canon", repo_root, repo_root / ".cache/sources")
    ps67 = [label for label, _ in canon["PS 67"]]
    assert ps67[-18:] == [f"PS 67.{v}" for v in range(19, 37)]
    ps144 = [label for label, _ in canon["PS 144"]]
    at = ps144.index("PS 144.17")
    assert ps144[at:at + 3] == ["PS 144.17", "PS 144.18", "PS 144.19"]
    assert [label for label, _ in canon["PS 1"]][:2] == ["PS 1.1", "PS 1.2"]


@pytest.mark.sources
def test_old_verse_text_reads_each_word_in_its_own_grammar(repo_root, pinned):
    pinned("treebank")                            # skip if the sources aren't fetched
    zogr = dict(load_chapters("gospels", "zogr", repo_root, repo_root / ".cache/sources")["MATT 3"])
    assert "доухъ" in zogr["MATT 3.16"].split() and "доусѣхъ" not in zogr["MATT 3.16"].split()
