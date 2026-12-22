import json
import shutil

import pytest


@pytest.fixture
def reported(built, tmp_path):
    from iskoni_data.report import write_report
    out, ctx = built
    copy = tmp_path / "out"
    shutil.copytree(out / "data", copy / "data")
    write_report(copy, ctx, ["a problem"])
    return copy, ctx, json.loads((copy / "reports/build-report.json").read_text("utf-8"))


@pytest.mark.sources
def test_the_report_counts_words_links_and_differences(reported):
    from iskoni_data.validate import match_rates, todays_match_rates
    _, ctx, report = reported
    assert report["words"] == {**{ms: len(ctx.tokens[ms]) for ms in ("marianus", "zogr", "psal-sin")},
                               "elis": len(ctx.news)}
    assert report["greek_words_linked"] == len(ctx.greek)      # not the edition's own word count
    links = {ms: (sum(t.greek_id is not None for t in ctx.tokens[ms]), len(ctx.tokens[ms]))
             for ms in ("marianus", "zogr")}
    linked, words = links["marianus"]
    assert report["greek_links"]["marianus"] == {"linked": linked, "words": words,
                                                 "share": round(linked / words, 4)}
    both = [sum(x) for x in zip(*links.values(), strict=True)]
    assert report["greek_links"]["gospels"] == {"linked": both[0], "words": both[1],
                                                "share": round(both[0] / both[1], 4)}
    assert report["match_rates"] == {b: round(r, 4) for b, r in match_rates(ctx).items()}
    assert report["todays_match_rates"] == {b: round(r, 4)
                                            for b, r in todays_match_rates(ctx).items()}
    pairs = [p for u in ctx.units for p in u.pairs]
    differences = report["differences"]
    assert sum(differences["types"].values()) == sum(differences["by"].values()) == len(pairs)
    assert differences["types"]["sound"] == sum(p.type == "sound" for p in pairs)
    assert report["coverage"] == ctx.coverage and report["greek_missing"] == ctx.greek_missing
    assert report["problems"] == ["a problem"]
    gospels = [c for c in ctx.chapters if not c.startswith("PS ")]
    assert report["verses"]["gospels"] == {"chapters": len(gospels),
                                           "verses": sum(len(ctx.canon[c]) for c in gospels)}
    assert sum(x["chapters"] for x in report["verses"].values()) == len(ctx.chapters)


@pytest.mark.sources
def test_the_report_lists_the_work_left_for_reviewers(reported):
    _, ctx, report = reported
    none = report["reading"]["none"]
    assert 0 < len(none) <= 50
    assert [n for _, n in none] == sorted((n for _, n in none), reverse=True)
    unexpanded = [w.token.form for w in ctx.olds.values() if w.rs == "none"]
    assert all(unexpanded.count(form) == n for form, n in none)
    statuses = report["reading"]["statuses"]
    assert sum(s["words"] for s in statuses.values()) == len(ctx.olds)
    assert statuses["none"]["spellings"] == len(set(unexpanded))
    assert sum(s["words"] for s in report["todays"]["statuses"].values()) == len(ctx.news)
    assert report["unaccented"] == [list(x) for x in ctx.unaccented]
    listed = [g for groups in report["map_groups"].values() for g in groups]
    odd = [g for vm in ctx.maps.values() for c in ctx.chapters for g in vm.groups.get(c, ())
           if not len(g.canon) == len(g.src) == 1]
    assert listed and len(listed) == len(odd)
    assert all(not len(g["canon"]) == len(g["src"]) == 1 for g in listed)


@pytest.mark.sources
def test_the_report_gives_each_chapters_size_and_the_total(reported):
    from iskoni_data import validate
    out, ctx, report = reported
    sizes = validate.gzip_sizes(out / "data")
    assert report["total_size"] == sum(sizes.values())
    assert list(report["chapter_sizes"]) == ctx.chapters
    assert report["chapter_sizes"]["MATT 6"] == sum(sizes[f"{folder}/MATT/6.json"]
                                                    for folder in validate.CHAPTER_FOLDERS)
    forms = sum(n for rel, n in sizes.items() if rel.startswith("treebank/forms/"))
    assert forms > 0 and report["forms_size"] == forms


@pytest.mark.sources
def test_the_markdown_report_is_for_people(reported):
    out, ctx, report = reported
    md = (out / "reports/build-report.md").read_text("utf-8")
    links = report["greek_links"]["marianus"]
    assert f"| Codex Marianus | {len(ctx.tokens['marianus']):,} |" in md
    assert (f"| Codex Marianus | {links['linked']:,} | {links['words']:,} "
            f"| {links['share']:.1%} |") in md
    assert (f"| Matthew | {report['match_rates']['MATT']:.1%} "
            f"| {report['todays_match_rates']['MATT']:.1%} | 85% | yes |") in md
    assert "## Left for reviewers" in md and "## Problems (1)\n\n- a problem" in md
    gospels = report["verses"]["gospels"]
    assert f"| The Gospels | {gospels['chapters']:,} | {gospels['verses']:,} |" in md
    by = report["differences"]["by"]
    assert (f"Found by rule: {by['rule']:,}. Suggested, for a writer to check: "
            f"{by['suggested']:,}.") in md
    assert "`numeral`: " in md                   # every status in the tables is explained
    assert (f"The forms of dictionary words: {report['forms_size'] / 1024:.1f} KB gzipped."
            in md)
    assert "| Greek New Testament (Tischendorf, 1869) |" not in md     # it is not read in full
    assert (f"{report['greek_words_linked']:,} words of the Greek New Testament (Tischendorf, "
            f"1869) are linked to a manuscript word.") in md
    first, every = report["course"]["open chapters"], report["course"]["all"]
    assert (f"Chapters {first['chapters']} are open and teach {first['words']:,} dictionary "
            f"words, covering {first['share']:.1%} of the Gospel and Psalter words; chapters "
            f"1–30 teach {every['words']:,}, covering {every['share']:.1%}.") in md


@pytest.mark.sources
def test_the_report_marks_a_book_under_its_floor(built, tmp_path, monkeypatch):
    from iskoni_data import validate
    from iskoni_data.report import build_report, render_markdown
    out, ctx = built
    monkeypatch.setattr(validate, "FLOORS", {"MATT": 0.99, "MARK": 0.5})
    report = build_report(out, ctx, [])
    assert report["below_floor"] == ["MATT"] and report["floors"]["MATT"] == 0.99
    md = render_markdown(report, {})
    rates, todays = report["match_rates"], report["todays_match_rates"]
    assert f"| Matthew | {rates['MATT']:.1%} | {todays['MATT']:.1%} | 99% | no |" in md
    assert f"| John | {rates['JOHN']:.1%} | {todays['JOHN']:.1%} | 85% | yes |" not in md  # no floor
    assert f"| John | {rates['JOHN']:.1%} | {todays['JOHN']:.1%} | — | yes |" in md


def test_shares_of_nothing_are_nothing():
    from iskoni_data.report import _share
    assert _share(0, 0) == {"linked": 0, "words": 0, "share": 0.0}    # a build of psalms only


def test_the_course_words_are_counted_with_their_share_of_the_text():
    from iskoni_data.course import Outline, OutlineChapter
    from iskoni_data.lexicon import LexiconEntry
    from iskoni_data.report import course_summary
    lexicon = {i: LexiconEntry(i, x, x, "Nb", freq, rank, [], None) for rank, (i, x, freq)
               in enumerate((("L0000000001", "а", 60), ("L0000000002", "б", 30),
                             ("L0000000003", "в", 10)), 1)}
    outline = Outline(2, tuple(OutlineChapter(n, ()) for n in (1, 2, 3)))
    course = {1: [{"l": "L0000000001", "c": "MATT 6", "t": "zogr:1"}], 2: [],
              3: [{"l": "L0000000002"}]}
    assert course_summary(outline, course, lexicon) == {
        "open chapters": {"chapters": "1–2", "words": 1, "share": 0.6},
        "all": {"chapters": "1–3", "words": 2, "share": 0.9}}


@pytest.mark.sources
def test_the_report_says_how_many_of_todays_words_are_checked(reported):
    from iskoni_data.today import checked_words
    out, ctx, report = reported
    n, words = len(checked_words(ctx.units)), len(ctx.news)
    assert n >= 14                         # the 14 words of Matthew 6:9 have passed their check
    assert report["todays_checked"] == {"checked": n, "words": words, "share": round(n / words, 4)}
    text = (out / "reports/build-report.md").read_text("utf-8")
    assert f"Today's words checked: {n:,} of {words:,} ({n / words:.1%})" in text
