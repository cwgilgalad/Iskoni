"""The build report: what the build read, linked and wrote, and the work left for reviewers.

out/reports/build-report.json is for machines and build-report.md for people.
"""
from __future__ import annotations

import json
from collections import Counter, defaultdict
from collections.abc import Iterable, Mapping, Sequence
from pathlib import Path

from iskoni_data import validate
from iskoni_data.build import GOSPEL_MANUSCRIPTS, MANUSCRIPTS, BuildContext
from iskoni_data.course import Outline
from iskoni_data.lexicon import LexiconEntry
from iskoni_data.today import checked_words

TOP = 50                             # the most frequent spellings still not written out
BOOK_NAMES = {"MATT": "Matthew", "MARK": "Mark", "LUKE": "Luke", "JOHN": "John", "PS": "Psalms"}
PARTS = {"gospels": "The Gospels", "psalter": "The Psalter"}
STATUSES = ("`plain`: not abbreviated. `numeral`: a letter numeral, read as a number. `none`: "
            "abbreviated and not yet written out. `corpus`: written out as the manuscripts write "
            "the same word in the same grammatical form. `rule` and `draft`: written out by a rule "
            "or a first draft, waiting for a reviewer. `checked` and `exception`: confirmed or "
            "written by a reviewer.")
FOUND = {"rule": "Found by rule", "suggested": "Suggested, for a writer to check",
         "hand": "Written by hand"}


def write_report(out: Path, ctx: BuildContext, problems: list[str]) -> None:
    report = build_report(out, ctx, problems)
    folder = out / "reports"
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "build-report.json").write_text(json.dumps(report, ensure_ascii=False, indent=1)
                                              + "\n", "utf-8", newline="\n")
    titles = {name: text["title"] for name, text in ctx.texts.items()}
    (folder / "build-report.md").write_text(render_markdown(report, titles), "utf-8",
                                             newline="\n")


def build_report(out: Path, ctx: BuildContext, problems: list[str]) -> dict:
    sizes = validate.gzip_sizes(out / "data")
    pairs = [p for u in ctx.units for p in u.pairs]
    words = {ms: len(ctx.tokens.get(ms, ())) for ms in MANUSCRIPTS}
    links = {ms: _share(sum(t.greek_id is not None for t in ctx.tokens.get(ms, ())), words[ms])
             for ms in GOSPEL_MANUSCRIPTS}
    links["gospels"] = _share(sum(x["linked"] for x in links.values()),
                              sum(x["words"] for x in links.values()))
    rates = validate.match_rates(ctx)
    parts = {"gospels": [c for c in ctx.chapters if not c.startswith("PS ")],
             "psalter": [c for c in ctx.chapters if c.startswith("PS ")]}
    return {
        "verses": {part: {"chapters": len(chapters),
                          "verses": sum(len(ctx.canon[c]) for c in chapters)}
                   for part, chapters in parts.items()},
        "words": {**words, "elis": len(ctx.news)},
        "greek_words_linked": len(ctx.greek),   # read_greek reads only the words a manuscript links to
        "greek_links": links,
        "reading": _statuses((w.token.form, w.rs) for w in ctx.olds.values()),
        "todays": _statuses((n.word.form, n.es) for n in ctx.news.values()),
        "unaccented": [list(x) for x in ctx.unaccented],
        "map_groups": {name: [{"chapter": chapter, "canon": list(g.canon), "src": list(g.src)}
                              for chapter in ctx.chapters for g in vm.groups.get(chapter, ())
                              if not len(g.canon) == len(g.src) == 1]
                       for name, vm in ctx.maps.items()},
        "match_rates": {book: round(rate, 4) for book, rate in rates.items()},
        "todays_match_rates": {book: round(rate, 4)
                               for book, rate in validate.todays_match_rates(ctx).items()},
        "todays_checked": _checked_share(len(checked_words(ctx.units)), len(ctx.news)),
        "floors": dict(validate.FLOORS),
        "below_floor": [book for book, floor in validate.FLOORS.items()
                        if book in rates and rates[book] < floor],
        "differences": {"types": _counted(p.type for p in pairs),
                        "by": _counted(p.by for p in pairs)},
        "coverage": ctx.coverage,
        "course": course_summary(ctx.outline, ctx.course, ctx.lexicon),
        "greek_missing": ctx.greek_missing,
        "chapter_sizes": validate.chapter_sizes(sizes),
        "total_size": sum(sizes.values()),
        "forms_size": sum(n for rel, n in sizes.items() if rel.startswith("treebank/forms/")),
        "budgets": {"chapter": validate.CHAPTER_BUDGET, "total": validate.TOTAL_BUDGET},
        "problems": list(problems),
    }


def course_summary(outline: Outline, course: Mapping[int, list[dict]],
                   lexicon: Mapping[str, LexiconEntry]) -> dict:
    """How many words the open chapters and all the chapters teach, and their share of the old
    words of the Gospels and the Psalter."""
    total = sum(e.freq for e in lexicon.values())

    def part(numbers: Sequence[int]) -> dict:
        lemmas = {e["l"] for n in numbers for e in course.get(n, ())}
        tokens = sum(lexicon[lid].freq for lid in lemmas if lid in lexicon)
        return {"chapters": f"{min(numbers)}–{max(numbers)}" if numbers else "",
                "words": len(lemmas), "share": round(tokens / total, 4) if total else 0.0}

    every = [c.n for c in outline.chapters]
    return {"open chapters": part([n for n in every if n <= outline.open]), "all": part(every)}


def _share(linked: int, words: int) -> dict:
    return {"linked": linked, "words": words, "share": round(linked / words, 4) if words else 0.0}


def _checked_share(checked: int, words: int) -> dict:
    return {"checked": checked, "words": words, "share": round(checked / words, 4) if words else 0.0}


def _counted(values: Iterable[str]) -> dict[str, int]:
    return dict(sorted(Counter(values).items()))


def _statuses(words: Iterable[tuple[str, str]]) -> dict:
    """Words and distinct spellings per status, and the most frequent spellings still `none`."""
    counts: Counter[str] = Counter()
    spellings: dict[str, set[str]] = defaultdict(set)
    none: Counter[str] = Counter()
    for form, status in words:
        counts[status] += 1
        spellings[status].add(form)
        if status == "none":
            none[form] += 1
    return {"statuses": {s: {"spellings": len(spellings[s]), "words": counts[s]}
                         for s in sorted(counts)},
            "none": [[form, n] for form, n in sorted(none.items(), key=lambda x: (-x[1], x[0]))[:TOP]]}


# --- Markdown ---------------------------------------------------------------------------

def render_markdown(report: Mapping, titles: Mapping[str, str]) -> str:
    problems = report["problems"]
    lines = ["# Iskoni data build report", "",
             (f"{len(report['chapter_sizes'])} chapters built. "
              f"{len(problems)} problem{'' if len(problems) == 1 else 's'}."), "",
             f"## Problems ({len(problems)})", ""]
    lines += [f"- {p}" for p in problems] or ["None."]

    lines += ["", "## Chapters and verses", "", "| | Chapters | Verses |", "|---|---:|---:|"]
    lines += [f"| {PARTS[part]} | {x['chapters']:,} | {x['verses']:,} |"
              for part, x in report["verses"].items()]

    lines += ["", "## Words", "", "| Source | Words |", "|---|---:|"]
    lines += [f"| {titles.get(name, name)} | {n:,} |" for name, n in report["words"].items()]

    lines += ["", "## Gospel words with a Greek link", "",
              "| Manuscript | Linked | Words | Share |", "|---|---:|---:|---:|"]
    for name, x in report["greek_links"].items():
        label = "Both manuscripts" if name == "gospels" else titles.get(name, name)
        lines.append(f"| {label} | {x['linked']:,} | {x['words']:,} | {x['share']:.1%} |")
    lines += ["", (f"{report['greek_words_linked']:,} words of the "
                   f"{titles.get('greek-nt', 'Greek New Testament')} are linked to a manuscript "
                   "word.")]

    lines += ["", "## Old and today's words linked", "",
              ("The share of the read manuscript's words, and of today's words in the verses "
               "linked to it, that are in a matched pair. The floor is for the old words."), "",
              "| Book | Old words | Today's words | Floor | Meets it |", "|---|---:|---:|---:|---|"]
    for book, rate in report["match_rates"].items():
        floor = report["floors"].get(book)
        lines.append(f"| {BOOK_NAMES[book]} | {rate:.1%} | "
                     f"{report['todays_match_rates'][book]:.1%} | "
                     f"{'—' if floor is None else f'{floor:.0%}'} | "
                     f"{'no' if book in report['below_floor'] else 'yes'} |")

    done = report["todays_checked"]
    lines += ["", (f"Today's words checked: {done['checked']:,} of {done['words']:,} "
                   f"({done['share']:.1%}). Only words in a unit that has passed its check show "
                   "their full note in the public app.")]

    differences = report["differences"]
    lines += ["", "## Differences between old and today's words", "", "| Type | Pairs |", "|---|---:|"]
    lines += [f"| {t} | {n:,} |" for t, n in differences["types"].items()]
    lines += ["", " ".join(f"{FOUND.get(by, by)}: {n:,}." for by, n in differences["by"].items())]

    c = report["coverage"]
    lines += ["", "## Dictionary coverage", "",
              (f"{c['lemmas']:,} dictionary words over {c['tokens']:,} old words. The most "
               f"frequent {c['lemmas_for_90']:,} cover 90% of the text, {c['lemmas_for_95']:,} "
               f"cover 95%, and {c['lemmas_for_98']:,} cover 98%.")]

    first, every = report["course"]["open chapters"], report["course"]["all"]
    lines += ["", "## Course words", "",
              (f"Chapters {first['chapters']} are open and teach {first['words']:,} dictionary "
               f"words, covering {first['share']:.1%} of the Gospel and Psalter words; chapters "
               f"{every['chapters']} teach {every['words']:,}, covering {every['share']:.1%}.")]

    lines += ["", "## Left for reviewers", ""]
    for title, key in (("Abbreviations in the old texts", "reading"),
                       ("Abbreviations in today's text", "todays")):
        lines += [f"### {title}", "", "| Status | Spellings | Words |", "|---|---:|---:|"]
        lines += [f"| {s} | {x['spellings']:,} | {x['words']:,} |"
                  for s, x in report[key]["statuses"].items()]
        none = report[key]["none"]
        if none:
            lines += ["", f"The {len(none)} most frequent spellings not yet written out:", "",
                      ", ".join(f"{form} ({n:,})" for form, n in none)]
        lines.append("")
    lines += [STATUSES, ""]
    by_verse: dict[str, list[str]] = defaultdict(list)
    for ref, word in report["unaccented"]:
        by_verse[ref].append(word)
    lines += [f"### Greek words without accents ({len(report['unaccented'])})", ""]
    lines += [f"- {ref}: {', '.join(words)}" for ref, words in by_verse.items()] or ["None."]
    missing = report["greek_missing"]
    lines += ["", f"### Greek lemmas without a Dodson meaning ({len(missing)})", "",
              ", ".join(missing) or "None.", "", "### Verse-map groups that aren't one to one", ""]
    for name, groups in report["map_groups"].items():
        lines += [f"#### {name} ({len(groups)})", ""]
        lines += [f"- {g['chapter']}: {', '.join(g['canon']) or '—'} ← {', '.join(g['src']) or '—'}"
                  for g in groups] or ["None."]
        lines.append("")

    sizes = report["chapter_sizes"]
    largest = max(sizes.items(), key=lambda item: item[1], default=("—", 0))
    lines += ["## Sizes", "",
              (f"All data: {report['total_size'] / 2**20:.2f} MB gzipped "
               f"(budget {report['budgets']['total'] / 2**20:.0f} MB). "
               f"Largest chapter: {largest[0]}, {largest[1] / 1024:.1f} KB "
               f"(budget {report['budgets']['chapter'] / 1024:.0f} KB). "
               f"The forms of dictionary words: {report['forms_size'] / 1024:.1f} KB gzipped."), "",
              "| Chapter | KB gzipped |", "|---|---:|"]
    lines += [f"| {chapter} | {n / 1024:.1f} |" for chapter, n in sizes.items()]
    return "\n".join(lines) + "\n"
