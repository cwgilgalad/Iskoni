import json
import re

import pytest

from iskoni_data.build import run_build
from iskoni_data.ids import lemma_id


def load(out, rel):
    return json.loads((out / "data" / rel).read_text("utf-8"))


def forms_of(built, lemma):
    """The rows of one dictionary word's forms, read from its shard."""
    out, _ = built
    return load(out, f"treebank/forms/{lemma[1:3]}.json")["forms"][lemma]


@pytest.mark.sources
def test_gap_chapters_have_todays_text_and_gap_flags(built):
    out, _ = built
    cat = {c["key"]: c for c in load(out, "catalog.json")["chapters"]}
    assert cat["MATT 1"]["old"] == [] and len(cat["MATT 1"]["gaps"]) == 25
    assert cat["MATT 3"]["gaps"] == [f"MATT 3.{v}" for v in range(1, 11)]
    assert cat["MATT 5"]["old"] == ["marianus", "zogr"] and cat["MATT 5"]["gaps"] == []
    assert cat["PS 1"]["old"] == [] and cat["PS 1"]["files"]["old"] is False
    assert cat["PS 11"]["old"] == ["psal-sin"] and cat["PS 11"]["gaps"] == []
    assert not (out / "data/treebank/old/MATT/1.json").exists()
    assert len(load(out, "ponomar/elis/MATT/1.json")["units"]) == 25
    assert load(out, "public/text/PS/11.json")["texts"]["brenton"][0]["refs"] == ["PS 11.1"]


@pytest.mark.sources
def test_lords_prayer_links(built):
    out, _ = built
    unit = next(u for u in load(out, "treebank/links/MATT/6.json")["units"]
                if u["refs"] == ["MATT 6.9"])
    assert unit["old"] == "zogr"
    pairs = {(tuple(p["o"]), tuple(p["n"])): p["t"] for p in unit["pairs"]}
    assert pairs[(("zogr:3523813",), ("MATT.6.9:5",))] == "sound"       # Ѡ҃че → ѻ҆́ч҃е
    assert pairs[(("zogr:3523814",), ("MATT.6.9:6",))] == "sound"       # нашь → на́шъ
    assert pairs[(("zogr:3523815",), ("MATT.6.9:7",))] == "marks"       # ꙇже → и҆́же
    assert pairs[(("zogr:3523808",), ("MATT.6.9:1",))] == "words"       # тако → Си́це
    assert pairs[(("zogr:3523820", "zogr:3523821"), ("MATT.6.9:12",))] == "sound"  # с҃титъ сѧ → ст҃и́тсѧ
    tag = unit["tags"]["MATT.6.9:5"]
    assert (tag["l"], tag["m"], tag["from"], tag["t"]) == (lemma_id("отьць", "Nb"), "-s---mv--i",
                                                           "zogr:3523813", "sound")


@pytest.mark.sources
def test_old_words_are_read_in_their_own_grammar(built):
    out, _ = built
    old = load(out, "treebank/old/MATT/3.json")
    w = next(w for g in old["manuscripts"]["zogr"] for w in g["w"] if w["id"] == "zogr:3522434")
    # MATT 3.16, the Spirit descending: accusative singular, not the locative plural доусѣхъ
    assert (w["ms"], w["m"], w["rd"], w.get("rs")) == ("дх҃ъ", "-s---ma--i", "доухъ", "corpus")


@pytest.mark.sources
def test_spellings_taken_from_suprasliensis_name_it(built):
    out, _ = built
    old = load(out, "treebank/old/MATT/3.json")
    words = {w["id"]: w for g in old["manuscripts"]["zogr"] for w in g["w"]}
    assert words["zogr:3522434"].get("rsrc") == "supr"   # MATT 3.16 доухъ, as Suprasliensis has it
    own = [w for w in words.values() if w.get("rs") == "corpus" and "rsrc" not in w]
    assert own                                           # the manuscripts' own spellings name none
    supr = load(out, "catalog.json")["texts"]["supr"]
    assert (supr["title"], supr["license"]) == ("Codex Suprasliensis", "CC BY-NC-SA 4.0")
    assert "annotator" in supr["credits"]

@pytest.mark.sources
def test_no_license_mixing(built):
    out, _ = built
    today = [w["f"] for u in load(out, "ponomar/elis/MATT/6.json")["units"] for w in u["w"]]
    # today's spellings carry accents; the treebank never does
    accented = [f for f in today if "́" in f and len(f) > 4][:20]
    assert len(accented) == 20
    for p in (out / "data/treebank").rglob("*.json"):
        text = p.read_text("utf-8")
        assert not any(f in text for f in accented), p
    # nothing derived from the treebank goes in the GPL folder: no old spelling, no lemma id
    lemma = re.compile(r'"L[0-9a-f]{10}"')
    for p in (out / "data/ponomar").rglob("*.json"):
        text = p.read_text("utf-8")
        assert "Ѡ҃че" not in text and not lemma.search(text), p


@pytest.mark.sources
def test_todays_headwords_point_at_todays_words(built):
    out, _ = built
    assert not (out / "data/ponomar/headwords.json").exists()
    heads = load(out, "treebank/headwords.json")["today"]
    words = {w["id"]: w for p in (out / "data/ponomar/elis").rglob("*.json")
             for u in json.loads(p.read_text("utf-8"))["units"] for w in u["w"]}
    assert heads and set(heads.values()) <= set(words)
    assert words[heads[lemma_id("имѧ", "Nb")]]["f"] == "\u0438\u0486\u0301\u043c\u0467"  # и҆́мѧ


@pytest.mark.sources
def test_greek_meanings_live_with_the_treebank_that_names_the_words(built):
    out, _ = built
    assert not (out / "data/public/greek-lexicon.json").exists()
    entries = load(out, "treebank/greek-lexicon.json")["entries"]
    assert entries["πατήρ"] == {"brief": "father, Father, ancestor", "strongs": "3962"}
    credit = (out / "data/treebank/LICENSE.txt").read_text("utf-8")
    assert all(s in credit for s in ("greek-lexicon.json", "proiel/greek-nt.xml",
                                     "Dodson-Greek-Lexicon", "CC0"))


@pytest.mark.sources
def test_every_word_once(built):
    out, ctx = built
    seen = [w["id"] for p in (out / "data/ponomar/elis").rglob("*.json")
            for u in json.loads(p.read_text("utf-8"))["units"] for w in u["w"]]
    assert len(seen) == len(set(seen)) == ctx.counts["elis_words"]


@pytest.mark.sources
def test_license_files_travel_with_the_data(built, repo_root):
    out, _ = built
    data = out / "data"
    assert (data / "treebank/LICENSE.txt").read_text("utf-8") == \
        (repo_root / "data-src/treebank/LICENSE.txt").read_text("utf-8")
    gpl = (data / "ponomar/LICENSE.txt").read_text("utf-8")
    assert gpl.startswith((repo_root / "data-src/ponomar/LICENSE.txt").read_text("utf-8"))
    assert gpl.endswith((repo_root / "LICENSE").read_text("utf-8"))
    assert "public domain" in (data / "public/README.txt").read_text("utf-8")


def test_the_links_credit_both_texts_they_compare(repo_root):
    from iskoni_data.sources import load_pins
    git, _ = load_pins(repo_root / "sources.toml")
    notice = (repo_root / "data-src/treebank/LICENSE.txt").read_text("utf-8")
    assert "links/" in notice and "headwords.json" in notice
    for name in ("treebank", "ponomar"):                # each text, at the commit it is pinned to
        assert git[name].url.removesuffix(".git") in notice and git[name].commit in notice


def test_read_manuscript_per_verse():
    from iskoni_data.align.versemap import VerseGroup as G
    from iskoni_data.build import _primary
    groups = {"marianus": [G(("MATT 6.8",), ("MATT 6.8",)), G(("MATT 6.9",), ("MATT 6.9",)),
                           G(("MATT 6.10",), ())],
              "zogr": [G(("MATT 6.8",), ("MATT 6.8",)), G(("MATT 6.9",), ("MATT 6.9",)),
                       G(("MATT 6.11", "MATT 6.12"), ("MATT 6.11",))]}
    canon = ["MATT 6.8", "MATT 6.9", "MATT 6.10", "MATT 6.11", "MATT 6.12", "MATT 6.13"]
    assert _primary("MATT 6", canon, groups) == {
        "MATT 6.8": "marianus", "MATT 6.9": "zogr", "MATT 6.11": "zogr", "MATT 6.12": "zogr"}
    psalter = {"psal-sin": [G(("PS 11.1",), ("PS 11.1",))]}
    assert _primary("PS 11", ["PS 11.1", "PS 11.2"], psalter) == {"PS 11.1": "psal-sin"}


@pytest.mark.sources
def test_the_build_stops_on_a_correction_no_word_used(pinned, repo_root, tmp_path, monkeypatch):
    from iskoni_data import build
    from iskoni_data.readers.treebank import Corrections
    pinned("treebank")
    fix = {"token": "zogr:0", "field": "lemma", "from": "а", "to": "б", "note": "no such word"}
    monkeypatch.setattr(build, "load_corrections", lambda path: Corrections({"zogr:0": [fix]}))
    with pytest.raises(ValueError, match="zogr:0 lemma"):
        build.run_build(repo_root, repo_root / ".cache/sources", tmp_path / "out", only={"PS 1"})


def test_linking_units_join_groups_that_share_a_verse():
    from wordkit import new, old

    from iskoni_data.align.versemap import VerseGroup as G
    from iskoni_data.build import _link_units
    o1, o2, o3 = old(1, "а", "а", "а"), old(2, "б", "б", "б"), old(3, "в", "в", "в")
    n1, n2, n3 = new(1, "а"), new(2, "б"), new(3, "в")
    primary = {"MATT 6.1": "marianus", "MATT 6.2": "marianus", "MATT 6.3": "marianus"}
    ms = {"marianus": [G(("MATT 6.1", "MATT 6.2"), ("MATT 6.1",)), G(("MATT 6.3",), ("MATT 6.3",))],
          "zogr": [G(("MATT 6.3", "MATT 6.4"), ("MATT 6.3",))]}     # not read: joins nothing
    words = {"marianus": {"MATT 6.1": [o1, o2], "MATT 6.3": [o3]},
             "zogr": {"MATT 6.3": [old(4, "в", "в", "в")]}}
    today = [G((f"MATT 6.{v}",), (f"6.{v}",)) for v in (1, 2, 3, 4)]
    news = {"6.1": [n1], "6.2": [n2], "6.3": [n3], "6.4": [new(4, "г")]}
    units = _link_units("MATT 6", primary, ms, words, today, news)
    assert [(u.refs, u.old, u.olds, u.news) for u in units] == [
        (("MATT 6.1", "MATT 6.2"), "marianus", [o1, o2], [n1, n2]),
        (("MATT 6.3",), "marianus", [o3], [n3])]
    mixed = {**primary, "MATT 6.2": "zogr"}
    with pytest.raises(ValueError):
        _link_units("MATT 6", mixed, {**ms, "zogr": [G(("MATT 6.2",), ("MATT 6.2",))]},
                    {**words, "zogr": {"MATT 6.2": [o2]}}, today, news)


def test_a_group_without_canonical_verses_is_found_at_the_verse_before_it():
    from iskoni_data.align.versemap import VerseGroup as G
    from iskoni_data.build import _anchors
    groups = [G((), ("31.0",)), G(("PS 31.1", "PS 31.2"), ("31.1",)), G((), ("31.2",)),
              G(("PS 31.3",), ("31.3",))]
    assert _anchors(groups, ["PS 31.1", "PS 31.2", "PS 31.3"]) == [
        "PS 31.1", "PS 31.1", "PS 31.1", "PS 31.3"]


def test_psalm_texts_are_read_by_their_own_labels_across_chapters():
    from iskoni_data.align.versemap import VerseGroup as G
    from iskoni_data.align.versemap import VerseMap
    from iskoni_data.build import _public_texts
    maps = {"brenton": VerseMap("brenton", "psalter", {"PS 113": [G(("PS 113.9",), ("113.9",))]}),
            "grcbrent": VerseMap("grcbrent", "psalter", {"PS 113": [G(("PS 113.9",), ("113.9",))]}),
            "lxx2012": VerseMap("lxx2012", "psalter",
                                {"PS 113": [G(("PS 113.9",), ("114.1",)), G(("PS 113.10",), ())]})}
    ebible = {"brenton": {"PS 113.9": "When Israel"}, "grcbrent": {"PS 113.9": "Ἐν ἐξόδῳ"},
              "lxx2012": {"PS 114.1": "When Israel went", "PS 113.9": "wrong verse"}}
    texts = _public_texts("PS 113", maps, ebible, {})
    assert texts["lxx2012"] == [{"refs": ["PS 113.9"], "src": ["114:1"], "t": "When Israel went"}]
    assert texts["grc"] == [{"refs": ["PS 113.9"], "src": ["113:9"], "t": "Ἐν ἐξόδῳ"}]


@pytest.mark.sources
def test_old_words_name_the_read_manuscript_and_the_linked_greek(built):
    out, _ = built
    old = load(out, "treebank/old/MATT/6.json")
    assert old["primary"]["MATT 6.8"] == "marianus" and old["primary"]["MATT 6.9"] == "zogr"
    word = next(w for g in old["manuscripts"]["zogr"] for w in g["w"] if w["id"] == "zogr:3523813")
    assert (word["ms"], word["rd"], word["rs"], word["k"]) == ("Ѡ҃че", "Отьче", "corpus", "отче")
    assert word["l"] == lemma_id("отьць", "Nb") and old["greek"][word["g"]]["l"] == "πατήρ"


@pytest.mark.sources
def test_search_finds_the_word_and_the_verse(built):
    out, _ = built
    father = lemma_id("отьць", "Nb")
    keys = load(out, "treebank/search/о.json")["keys"]
    assert father in keys["отче"] and father in keys["оче"] and father in keys["отц"]
    # today's ѻ҆́ч҃е is found by its letters; ѻ҆́тче is only a proposal until a reviewer checks it
    assert "MATT 6.9" in load(out, "ponomar/search/о.json")["keys"]["оче"]
    occ = load(out, f"treebank/occ/{father[1:3]}.json")["occ"][father]
    assert ["MATT 6.9", "zogr:3523813"] in occ


@pytest.mark.sources
def test_todays_search_and_headwords_use_no_unreviewed_written_out_form(built):
    from iskoni_data.text.abbrev import PUBLIC
    out, ctx = built
    keys = load(out, "ponomar/search/с.json")["keys"]
    assert "MATT 6.9" in keys["стится"]                       # ст҃и́тсѧ, by its printed letters
    assert "MATT 6.9" not in keys.get("стыдится", [])         # not by the rule's wrong guess
    proposed = {n.expanded for n in ctx.news.values() if n.expanded and n.es not in PUBLIC}
    printed = {n.word.form for n in ctx.news.values() if n.es == "plain"}
    headwords = {ctx.news[w].shown for w in load(out, "treebank/headwords.json")["today"].values()}
    assert proposed - printed and not headwords & (proposed - printed)


@pytest.mark.sources
def test_a_sentence_that_ends_inside_a_verse_is_set_apart_from_the_next(built):
    out, _ = built
    groups = load(out, "treebank/old/MATT/6.json")["manuscripts"]["marianus"]
    words = next(g["w"] for g in groups if g["refs"] == ["MATT 6.9"])
    assert [(w["ms"], w.get("a")) for w in words[3:6]] == [("вꙑ", " "), ("сѧ", ". "), ("Ѡ҅тьче", " ")]


@pytest.fixture(scope="session")
def full_build(tmp_path_factory, pinned, repo_root):
    pinned("treebank")
    out = tmp_path_factory.mktemp("full")
    return out, run_build(repo_root, repo_root / ".cache/sources", out)   # one full build, shared


@pytest.mark.sources
def test_verses_the_sinai_psalter_lacks_are_gaps_with_todays_text(full_build):
    out, _ = full_build
    cat = {c["key"]: c for c in load(out, "catalog.json")["chapters"]}
    assert cat["PS 67"]["verses"] == 36 and cat["PS 67"]["gaps"] == [f"PS 67.{v}" for v in range(20, 37)]
    assert cat["PS 144"]["gaps"] == ["PS 144.18"]
    units = {tuple(u["src"]): u["refs"] for u in load(out, "ponomar/elis/PS/67.json")["units"]}
    assert units[("67.35",)] == ["PS 67.36"]          # "Wonderful is God in his saints"
    units = {tuple(u["src"]): u["refs"] for u in load(out, "ponomar/elis/PS/144.json")["units"]}
    assert units[("144.18",)] == ["PS 144.18"]        # "The Lord is near to all who call upon him"


@pytest.mark.sources
def test_alignment_floors(full_build):
    from iskoni_data.validate import FLOORS, match_rates
    rates = match_rates(full_build[1])
    assert all(rates[b] >= floor for b, floor in FLOORS.items()), rates


@pytest.mark.sources
def test_full_build_validates(full_build):
    from iskoni_data.validate import validate_tree
    out, ctx = full_build
    assert validate_tree(out, ctx) == []


@pytest.mark.sources
def test_build_command_checks_the_build_and_compares_ids(pinned, repo_root, tmp_path, monkeypatch,
                                                         capsys):
    from iskoni_data.cli import main
    pinned("treebank")
    monkeypatch.chdir(repo_root)
    out = tmp_path / "build"
    assert main(["build", "--only", "MATT 6", "--out", str(out)]) == 0
    assert capsys.readouterr().out.splitlines()[-1] == "0 problems"
    assert (out / "reports/build-report.md").is_file()
    manifest = out / "reports/id-manifest.json"
    ids = json.loads(manifest.read_text("utf-8"))
    ids["lemmas"].append("L0000000000")          # a lemma id that has since vanished
    ids["words"]["zogr"].append("zogr:0")        # and a word id
    manifest.write_text(json.dumps(ids), "utf-8")
    # the previous manifest is read before this build replaces it
    assert main(["build", "--only", "MATT 6", "--out", str(out), "--previous", str(manifest)]) == 1
    assert capsys.readouterr().out.splitlines()[-3:] == [
        ("lemma id L0000000000 vanished, and data-src/public/id-migrations.json doesn't move "
         "it to an id this build has"),
        ("word id zogr:0 vanished, and data-src/public/id-migrations.json doesn't move "
         "it to an id this build has"), "2 problems"]


def test_build_command_refuses_to_compare_builds_of_other_chapters(repo_root, tmp_path,
                                                                   monkeypatch):
    from iskoni_data.cli import main
    monkeypatch.chdir(repo_root)
    previous = tmp_path / "id-manifest.json"
    previous.write_text(json.dumps({"only": ["MATT 6"], "lemmas": [], "words": {}}), "utf-8")
    out = str(tmp_path / "out")
    with pytest.raises(SystemExit, match="MATT 6.*JOHN 1"):        # before anything is built
        main(["build", "--only", "JOHN 1", "--out", out, "--previous", str(previous)])
    with pytest.raises(SystemExit, match="MATT 6.*every chapter"):
        main(["build", "--out", out, "--previous", str(previous)])


def test_build_command_stops_early_without_sources_or_a_previous_manifest(repo_root, tmp_path,
                                                                          monkeypatch):
    from iskoni_data.cli import main
    monkeypatch.chdir(repo_root)
    with pytest.raises(SystemExit, match="no previous manifest"):
        main(["build", "--out", str(tmp_path / "out"), "--previous", str(tmp_path / "none.json")])
    with pytest.raises(SystemExit, match="not fetched"):
        main(["build", "--cache", str(tmp_path / "empty"), "--out", str(tmp_path / "out")])


def test_build_command_clears_only_a_data_folder_it_wrote(repo_root, tmp_path, monkeypatch):
    from iskoni_data.cli import main
    monkeypatch.chdir(repo_root)
    mine = tmp_path / "mine"
    (mine / "data").mkdir(parents=True)
    (mine / "data/notes.txt").write_text("someone's own", "utf-8")
    with pytest.raises(SystemExit, match="isn't an Iskoni build"):
        main(["build", "--cache", str(tmp_path / "empty"), "--out", str(mine)])
    assert (mine / "data/notes.txt").read_text("utf-8") == "someone's own"


def test_build_command_reads_chapter_keys_separated_by_commas(repo_root, monkeypatch):
    import iskoni_data.build
    from iskoni_data.cli import main
    asked = []

    def stop(repo, cache, out, only=None):
        asked.append(only)
        raise ValueError("stopped here")
    monkeypatch.setattr(iskoni_data.build, "run_build", stop)
    monkeypatch.chdir(repo_root)
    with pytest.raises(SystemExit, match="stopped here"):
        main(["build", "--only", "MATT 6, PS 50,"])
    assert asked == [{"MATT 6", "PS 50"}]


def test_build_command_refuses_a_manifest_without_word_ids(repo_root, tmp_path, monkeypatch):
    from iskoni_data.cli import main
    monkeypatch.chdir(repo_root)
    older = tmp_path / "id-manifest.json"         # from a build that kept only a count and a hash
    older.write_text(json.dumps({"only": ["PS 1"], "lemmas": [],
                                 "words": {"zogr": {"count": 1, "sha256": "0" * 64}}}), "utf-8")
    with pytest.raises(SystemExit, match="keeps no word ids"):
        main(["build", "--only", "PS 1", "--out", str(tmp_path / "out"), "--previous", str(older)])


@pytest.mark.sources
def test_forms_count_every_word_of_each_dictionary_word(built):
    out, _ = built
    forms = {k: v for shard in out.glob("data/treebank/forms/*.json")
             for k, v in json.loads(shard.read_text("utf-8"))["forms"].items()}
    lexicon = load(out, "treebank/lexicon.json")["entries"]
    # a word of today's text that the manuscripts lack has no forms to count, and names its source
    lacking = {k for k, e in lexicon.items() if not e["freq"]}
    assert lacking == {k for k, e in lexicon.items() if "src" in e}
    assert set(forms) == set(lexicon) - lacking
    assert all(sum(n for _, _, n in rows) == lexicon[k]["freq"] for k, rows in forms.items())


@pytest.mark.sources
def test_forms_show_the_public_spelling(built):
    # Marianus writes к҃рщаѭ in John 1, and its reading form крьщаѭ was made by rule, so the row
    # shows the word as written
    rows = forms_of(built, lemma_id("крьщати", "V-"))
    assert any(s == "к҃рщаѭ" for s, _, _ in rows)
