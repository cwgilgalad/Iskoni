import json
import shutil
from dataclasses import replace
from pathlib import Path

import pytest

from iskoni_data.validate import vanished_ids

NONE = "L0000000000"                     # a lemma id no dictionary word has


def test_vanished_ids_need_a_migration(tmp_path):
    prev = tmp_path / "prev.json"; cur = tmp_path / "cur.json"; mig = tmp_path / "mig.json"
    prev.write_text(json.dumps({"lemmas": ["L1", "L2", "L3"]})); cur.write_text(json.dumps({"lemmas": ["L1", "L4"]}))
    mig.write_text(json.dumps({"L2": "L4"}))
    assert vanished_ids(prev, cur, mig) == ["L3"]


def test_a_migration_must_lead_to_an_id_that_still_exists(tmp_path):
    prev, cur, mig = tmp_path / "prev.json", tmp_path / "cur.json", tmp_path / "mig.json"
    prev.write_text(json.dumps({"lemmas": ["L1", "L2"]}))
    cur.write_text(json.dumps({"lemmas": ["L1"]}))
    mig.write_text(json.dumps({"L2": "L9"}))
    assert vanished_ids(prev, cur, mig) == ["L2"]


def test_vanished_word_ids_need_a_migration_too(tmp_path):
    from iskoni_data.validate import vanished_word_ids
    prev, cur, mig = tmp_path / "prev.json", tmp_path / "cur.json", tmp_path / "mig.json"
    prev.write_text(json.dumps({"lemmas": [], "words": {"zogr": ["zogr:1", "zogr:2"],
                                                        "elis": ["e1"]}}))
    cur.write_text(json.dumps({"lemmas": [], "words": {"zogr": ["zogr:2", "zogr:3"], "elis": []}}))
    mig.write_text(json.dumps({"zogr:1": "zogr:3"}))
    assert vanished_word_ids(prev, cur, mig) == ["e1"]


def _one_linked_verse():
    """MATT 6.9 with five old and three of today's words; Mark read but never linked."""
    from wordkit import new, old

    from iskoni_data.align.words import Pair
    from iskoni_data.build import BuildContext, LinkUnit
    olds = [old(i, "а", "а", "а") for i in range(1, 6)]
    news = [new(i, "а") for i in range(1, 4)]
    pairs = [Pair(("zogr:1",), ("MATT.6.9:1",), "same", "rule", 1.0),
             Pair(("zogr:2", "zogr:3"), ("MATT.6.9:2",), "sound", "rule", 0.5),
             Pair(("zogr:4",), ("MATT.6.9:3",), "words", "suggested", 0.0),
             Pair(("zogr:5",), (), "text", "suggested", 0.0)]
    here = Path(".")
    return BuildContext(here, here, here, units=[LinkUnit("MATT 6", ("MATT 6.9",), "zogr", olds,
                                                          news, pairs)],
                        primary={"MATT 6.9": "zogr", "MARK 1.1": "marianus"})


def test_match_rates_count_old_words_in_matched_pairs():
    from iskoni_data.validate import match_rates
    # Mark is read from a manuscript but has no links at all: it scores nothing, not "no score"
    assert match_rates(_one_linked_verse()) == {"MATT": 0.6, "MARK": 0.0}


def test_todays_match_rates_count_todays_words_in_matched_pairs():
    from iskoni_data.validate import todays_match_rates
    assert todays_match_rates(_one_linked_verse()) == {"MATT": 2 / 3, "MARK": 0.0}


# --- The checks, on a copy of the shared partial build -----------------------------------

@pytest.fixture
def tree(built, tmp_path):
    out, ctx = built
    copy = tmp_path / "out"
    shutil.copytree(out / "data", copy / "data")
    return copy, ctx


def edit(out, rel, change):
    path = out / "data" / rel
    body = json.loads(path.read_text("utf-8"))
    change(body)
    path.write_text(json.dumps(body, ensure_ascii=False), "utf-8")


def check(out, ctx):
    from iskoni_data.validate import validate_tree
    return validate_tree(out, ctx)


@pytest.mark.sources
def test_a_good_build_passes(tree):
    assert check(*tree) == []


@pytest.mark.sources
def test_files_are_checked_against_their_schemas(tree):
    out, ctx = tree
    def break_it(body):
        body.pop("chapter")
        body["texts"] = "x" * 300
    edit(out, "public/text/MATT/5.json", break_it)
    (out / "data/treebank/notes.json").write_text("{}", "utf-8")
    (out / "data/public/text/MATT/6.json").write_text("{", "utf-8")
    problems = check(out, ctx)
    assert len(problems) == 4, problems
    assert problems[0].startswith("public/text/MATT/5.json: ") and "chapter" in problems[0]
    assert problems[0].endswith(" (at the top)")
    assert problems[1].startswith("public/text/MATT/5.json: 'xxx")      # the long value, cut
    assert "…" in problems[1] and problems[1].endswith(" (at texts)") and len(problems[1]) < 260
    assert problems[2].startswith("public/text/MATT/6.json: not JSON")
    assert problems[3] == "treebank/notes.json: no schema for this file"


@pytest.mark.sources
def test_a_bundle_that_breaks_its_schema_is_not_read_further(tree):
    import re
    out, ctx = tree
    edit(out, "treebank/old/MATT/5.json", lambda body: body.pop("manuscripts"))
    problems = check(out, ctx)
    assert problems[0].startswith("treebank/old/MATT/5.json: ")
    assert "'manuscripts' is a required property" in problems[0]
    # what follows from it: the links name words no bundle has, and those words are missing
    links = [p for p in problems if p.startswith("treebank/links/MATT/5.json: ")]
    assert len(links) == 21 and re.fullmatch(
        r"treebank/links/MATT/5\.json: and \d+ more problems like these", links[-1])
    assert any(re.fullmatch(r"old words in no old bundle \(\d+\): (\S+, ){4}\S+ and \d+ more", p)
               for p in problems)


@pytest.mark.sources
def test_a_missing_catalog_is_reported(tree):
    out, ctx = tree
    (out / "data/catalog.json").unlink()
    assert check(out, ctx) == ["catalog.json is missing"]


@pytest.mark.sources
def test_every_named_id_resolves(tree):
    from iskoni_data.ids import lemma_id
    out, ctx = tree
    rel = "treebank/old/MATT/6.json"
    name = lemma_id("имѧ", "Nb")              # a headword of the chapters built

    def old_words(body):
        first, second = body["manuscripts"]["zogr"][0]["w"][:2]
        first["g"], second["l"] = "greek-nt:0", NONE
    edit(out, rel, old_words)

    def links(body):
        pair = body["units"][0]["pairs"][0]
        pair["o"], pair["n"] = ["zogr:0"], ["MATT.6.0:0"]
        tags = body["units"][0]["tags"]
        word, tag = next(iter(tags.items()))
        tag["from"], tag["l"] = "zogr:0", NONE
        tags["MATT.6.0:1"] = tags.pop(word)
    edit(out, "treebank/links/MATT/6.json", links)

    def headwords(body):
        today = body["today"]
        today[NONE] = today[name]             # a word that is there, for a lemma that isn't
        today[name] = "MATT.6.0:2"
    edit(out, "treebank/headwords.json", headwords)
    first, second = [w["id"] for w in load(out, rel)["manuscripts"]["zogr"][0]["w"][:2]]
    lk, hw = "treebank/links/MATT/6.json", "treebank/headwords.json"
    assert check(out, ctx) == [
        f"{hw}: lemma {NONE} isn't in the dictionary",
        (f"{hw}: lemma {name} points at today's word MATT.6.0:2, "
         "which isn't in MATT 6's today's words"),
        f"{lk}: a pair names old word zogr:0, which isn't in MATT 6's old words",
        f"{lk}: a pair names today's word MATT.6.0:0, which isn't in MATT 6's today's words",
        f"{lk}: a tag is on today's word MATT.6.0:1, which isn't in MATT 6's today's words",
        f"{lk}: the tag on MATT.6.0:1 comes from old word zogr:0, which isn't in MATT 6's old words",
        f"{lk}: the tag on MATT.6.0:1 names lemma {NONE}, which isn't in the dictionary",
        f"{rel}: word {first} names Greek word greek-nt:0, which isn't in the bundle",
        f"{rel}: word {second} names lemma {NONE}, which isn't in the dictionary"]


@pytest.mark.sources
def test_search_keys_and_occurrences_name_dictionary_words(tree):
    from iskoni_data.ids import lemma_id
    out, ctx = tree
    father = lemma_id("отьць", "Nb")
    shard = father[1:3]
    unknown = f"L{shard}00000000"                # in the shard it would be filed under
    edit(out, "treebank/search/о.json", lambda body: body["keys"]["отче"].append(unknown))
    edit(out, f"treebank/occ/{shard}.json",
         lambda body: body["occ"].update({unknown: body["occ"][father]}))
    assert check(out, ctx) == [f"treebank/occ/{shard}.json: lemma {unknown} isn't in the dictionary",
                               f"treebank/search/о.json: lemma {unknown} isn't in the dictionary"]


@pytest.mark.sources
def test_forms_name_dictionary_words(tree):
    from iskoni_data.ids import lemma_id
    out, ctx = tree
    father = lemma_id("отьць", "Nb")
    shard = father[1:3]
    unknown = f"L{shard}00000000"
    edit(out, f"treebank/forms/{shard}.json",
         lambda body: body["forms"].update({unknown: body["forms"][father]}))
    assert check(out, ctx) == [f"treebank/forms/{shard}.json: lemma {unknown} isn't in the dictionary"]


@pytest.mark.sources
def test_forms_are_checked_against_their_schema(tree):
    from iskoni_data.ids import lemma_id
    out, ctx = tree
    father = lemma_id("отьць", "Nb")
    edit(out, f"treebank/forms/{father[1:3]}.json",
         lambda body: body["forms"][father][0].__setitem__(2, 0))
    problems = check(out, ctx)
    assert len(problems) == 1 and problems[0].startswith(f"treebank/forms/{father[1:3]}.json: ")
    assert "minimum of 1" in problems[0]


@pytest.mark.sources
def test_the_catalog_lists_the_chapter_bundles_there_are(tree):
    out, ctx = tree
    (out / "data/treebank/links/MATT/5.json").unlink()
    shutil.copy(out / "data/treebank/old/MATT/5.json", out / "data/treebank/old/MATT/1.json")
    (out / "data/treebank/greek-lexicon.json").unlink()
    problems = check(out, ctx)
    assert "treebank/greek-lexicon.json is missing" in problems
    assert "catalog.json: MATT 5's links bundle isn't there" in problems
    assert "treebank/old/MATT/1.json isn't listed in catalog.json" in problems


@pytest.mark.sources
def test_every_word_is_written_once(tree):
    out, ctx = tree
    rel = "treebank/old/MATT/6.json"
    zogr = load(out, rel)["manuscripts"]["zogr"]
    twice = zogr[0]["w"][0]["id"]
    edit(out, rel, lambda body: body["manuscripts"]["zogr"][0]["w"].append(
        body["manuscripts"]["zogr"][0]["w"][0]))
    elis = "ponomar/elis/MATT/6.json"
    today_twice = load(out, elis)["units"][0]["w"][0]["id"]
    edit(out, elis, lambda body: body["units"][0]["w"].append(body["units"][0]["w"][0]))
    unread = next(t for t in ctx.tokens["zogr"] if str(t.ref) == "MATT 6.8")
    not_today = next(w for w in ctx.news if w.startswith("MATT.6.8:"))
    tokens = {**ctx.tokens, "zogr": [replace(unread, id="zogr:0")]
              + [t for t in ctx.tokens["zogr"] if t is not unread]}
    news = {**{w: n for w, n in ctx.news.items() if w != not_today}, "MATT.6.0:0": None}
    assert check(out, replace(ctx, tokens=tokens, news=news)) == [
        f"old words written more than once (1): {twice}",
        "old words in no old bundle (1): zogr:0",
        f"old bundles hold words the build didn't read (1): {unread.id}",
        f"today's words written more than once (1): {today_twice}",
        "today's words in no Elizabeth bundle (1): MATT.6.0:0",
        f"Elizabeth bundles hold words the build didn't read (1): {not_today}"]


@pytest.mark.sources
def test_the_verse_maps_are_checked(tree):
    from iskoni_data.align.versemap import VerseMap
    out, ctx = tree
    vm = ctx.maps["marianus"]
    broken = VerseMap(vm.source, vm.collection, {**vm.groups, "MATT 6": vm.groups["MATT 6"][1:]},
                      vm.checked)
    assert check(out, replace(ctx, maps={**ctx.maps, "marianus": broken})) == [
        "marianus MATT 6: source verse MATT 6.1 is in no group",
        "marianus MATT 6: canonical verse MATT 6.1 is in no group"]


@pytest.mark.sources
def test_the_bundles_fit_their_budgets(tree, monkeypatch):
    from iskoni_data import validate
    out, ctx = tree
    monkeypatch.setattr(validate, "CHAPTER_BUDGET", 1)
    monkeypatch.setattr(validate, "TOTAL_BUDGET", 1)
    problems = check(out, ctx)
    data = out / "data"
    six = sum(validate.gzip_size((data / folder / "MATT/6.json").read_bytes())
              for folder in ("treebank/old", "treebank/links", "ponomar/elis", "public/text"))
    total = sum(validate.gzip_size(p.read_bytes()) for p in data.rglob("*") if p.is_file())
    assert f"MATT 6: {six:,} bytes gzipped, over the 1-byte budget" in problems
    assert problems[-1] == f"data: {total:,} bytes gzipped, over the 1-byte budget"
    assert len(problems) == len(ctx.chapters) + 1


@pytest.mark.sources
def test_the_links_reach_the_floors(tree, monkeypatch):
    from iskoni_data import validate
    out, ctx = tree
    monkeypatch.setattr(validate, "FLOORS", {"MATT": 0.99, "MARK": 0.5})   # Mark isn't built
    rate = validate.match_rates(ctx)["MATT"]
    assert check(out, ctx) == [f"MATT: {rate:.1%} of old words linked, under the 99% floor"]


def load(out, rel):
    return json.loads((out / "data" / rel).read_text("utf-8"))


@pytest.mark.sources
def test_the_manifest_lists_lemmas_word_ids_and_its_chapters(tree):
    from iskoni_data.validate import write_manifest
    out, ctx = tree
    path = write_manifest(out, ctx, {"MATT 6", "JOHN 1"})
    assert path == out / "reports/id-manifest.json"
    manifest = json.loads(path.read_text("utf-8"))
    assert manifest["only"] == ["JOHN 1", "MATT 6"]
    assert manifest["lemmas"] == sorted(ctx.lexicon)
    assert manifest["words"]["zogr"] == sorted(t.id for t in ctx.tokens["zogr"])
    assert sorted(manifest["words"]) == ["elis", "marianus", "psal-sin", "zogr"]
    assert manifest["words"]["elis"] == sorted(ctx.news)
    assert json.loads(write_manifest(out, ctx).read_text("utf-8"))["only"] is None  # every chapter
