"""The iskoni-data command: fetch the pinned sources and build the data."""
from __future__ import annotations

import argparse
import json
import sys
from collections.abc import Iterable
from pathlib import Path


def find_repo(start: Path | None = None) -> Path:
    """The repository root: the nearest folder upward that holds sources.toml."""
    here = (start or Path.cwd()).resolve()
    for folder in (here, *here.parents):
        if (folder / "sources.toml").is_file():
            return folder
    raise SystemExit("iskoni-data: run this inside the Iskoni repository (no sources.toml found)")


def _in_repo(repo: Path, value: str) -> Path:
    path = Path(value)
    return path if path.is_absolute() else repo / path


def cmd_fetch(args: argparse.Namespace) -> int:
    from iskoni_data.sources import SourceMismatch, fetch_git, load_pins, verify_ebible

    repo = find_repo()
    git, ebible = load_pins(repo / "sources.toml")
    cache = _in_repo(repo, args.cache)
    problems = []
    for src in git.values():
        try:
            print(f"{src.name}: {fetch_git(src, cache)}")
        except SourceMismatch as e:
            problems.append(str(e))
    for src in ebible.values():
        try:
            verify_ebible(src, repo)
            print(f"{src.name}: {src.file} ok")
        except SourceMismatch as e:
            problems.append(str(e))
    for problem in problems:
        print(problem, file=sys.stderr)
    return 1 if problems else 0


def cmd_refresh_ebible(args: argparse.Namespace) -> int:
    from iskoni_data.sources import load_pins, refresh_ebible

    repo = find_repo()
    _, ebible = load_pins(repo / "sources.toml")
    names = list(ebible) if args.all else args.names
    unknown = [n for n in names if n not in ebible]
    if unknown or not names:
        print(f"unknown or missing names: {unknown or '(none given)'}; known: {list(ebible)}",
              file=sys.stderr)
        return 2
    for name in names:
        print(f"{name} {refresh_ebible(ebible[name], repo)}")
    return 0


def _fetched(repo: Path, cache: Path, name: str) -> Path:
    from iskoni_data.sources import load_pins, source_root

    src = load_pins(repo / "sources.toml")[0][name]
    root = source_root(src, cache)
    marker = root / ".complete"
    if not (marker.is_file() and marker.read_text("utf-8").strip() == src.commit
            and all((root / path).exists() for path in src.paths)):
        raise SystemExit(f"iskoni-data: {name} is not fetched; run `iskoni-data fetch` first")
    return root


def cmd_abbrev(args: argparse.Namespace) -> int:
    from collections import Counter

    from iskoni_data.readers.elis import read_elis
    from iskoni_data.readers.treebank import load_corrections, read_spellings, read_treebank
    from iskoni_data.sources import ELIS_DIR, OLD_TEXTS, SPELLING_TEXTS
    from iskoni_data.text.abbrev import AbbrevTable, build_elis_rows, build_old_rows, load_shortened

    repo = find_repo()
    cache = _in_repo(repo, args.cache)
    treebank, ponomar = _fetched(repo, cache, "treebank"), _fetched(repo, cache, "ponomar")
    corrections = load_corrections(repo / "data-src/treebank/corrections.json")
    tokens = [t for name in OLD_TEXTS for t in read_treebank(treebank / name, corrections)]
    more = {text: list(read_spellings(treebank / path)) for text, path in SPELLING_TEXTS.items()}
    shortened = load_shortened(repo / "data-src/treebank/shortened.txt")
    verses = [v for path in sorted((ponomar / ELIS_DIR).glob("*.text"))
              for v in read_elis(path.read_text("utf-8"), path.stem)]
    for rows, path in ((build_old_rows(tokens, more, shortened),
                        repo / "data-src/treebank/abbreviations.tsv"),
                       (build_elis_rows(verses), repo / "data-src/ponomar/abbreviations.tsv")):
        table = AbbrevTable.load(path) if path.exists() else AbbrevTable()
        table.merge_generated(rows)
        spellings: Counter[str] = Counter()
        words: Counter[str] = Counter()
        for row in table.rows():
            spellings[row.status] += 1
            words[row.status] += row.count
        if args.write:
            table.save(path)
        summary = ", ".join(f"{s} {spellings[s]} rows / {words[s]} words" for s in sorted(spellings))
        print(f"{path.relative_to(repo)}: {summary}{'' if args.write else ' (not written)'}")
    return 0


def cmd_maps(args: argparse.Namespace) -> int:
    from iskoni_data.align.versemap import MAPS, VerseMap, build_maps, is_plain, write_report

    repo = find_repo()
    cache = _in_repo(repo, args.cache)
    for name in ("treebank", "ponomar", "antoniades"):
        _fetched(repo, cache, name)
    folder = repo / "data-src/public/maps"
    old = {name: VerseMap.load(folder / collection / f"{name}.json")
           for collection, names in MAPS.items() for name in names
           if (folder / collection / f"{name}.json").exists()}
    maps = build_maps(repo, cache, old)
    report = repo / "build/reports/verse-maps.md"
    listed = write_report(maps, repo, cache, report)
    for vm in maps:
        groups = [g for gs in vm.groups.values() for g in gs]
        path = folder / vm.collection / f"{vm.source}.json"
        if args.write:
            vm.save(path)
        print(f"{path.relative_to(repo)}: {len(vm.groups)} chapters, {len(groups)} groups, "
              f"{sum(not is_plain(g) for g in groups)} to check, {len(vm.checked)} chapters checked"
              f"{'' if args.write else ' (not written)'}")
    print(f"{report.relative_to(repo)}: {listed} groups listed")
    return 0


def cmd_today_draft(args: argparse.Namespace) -> int:
    from iskoni_data.today import Refusal, draft_units

    repo = find_repo()
    try:
        path, keys, left = draft_units(repo, _in_repo(repo, args.out), args.chapter, args.first,
                                       args.last)
    except Refusal as e:
        print(f"iskoni-data: {e}", file=sys.stderr)
        return 1
    print(f"{path.relative_to(repo)}: wrote {len(keys)} draft unit{'' if len(keys) == 1 else 's'} "
          f"({', '.join(keys)}); left out {left} tag{'' if left == 1 else 's'} to give by hand")
    return 0


MIGRATIONS = "data-src/public/id-migrations.json"


def cmd_released_ids(args: argparse.Namespace) -> int:
    from iskoni_data.released import add_release, read_released, write_released

    repo = find_repo()
    path = _in_repo(repo, args.out) / "reports/id-manifest.json"
    if not path.is_file():
        raise SystemExit(f"iskoni-data: no ID manifest at {path}; run iskoni-data build first")
    manifest = json.loads(path.read_text("utf-8"))
    if manifest["only"] is not None:
        raise SystemExit(f"iskoni-data: the last build was of {', '.join(manifest['only'])} alone; "
                         "a release has every chapter, so run iskoni-data build first")
    try:
        released = add_release(read_released(repo), manifest, args.release)
    except ValueError as e:
        raise SystemExit(f"iskoni-data: {e}") from e
    written = write_released(repo, released)
    print(f"{written.relative_to(repo).as_posix()}: the ids of {', '.join(released['releases'])}, "
          f"{len(released['lemmas']):,} dictionary words among them")
    return 0


def cmd_build(args: argparse.Namespace) -> int:
    from iskoni_data.build import run_build
    from iskoni_data.released import problems as released_problems
    from iskoni_data.report import write_report
    from iskoni_data.validate import (
        validate_tree,
        vanished_ids,
        vanished_word_ids,
        write_manifest,
    )

    repo = find_repo()
    cache, out = _in_repo(repo, args.cache), _in_repo(repo, args.out)
    only = {key.strip() for key in args.only.split(",") if key.strip()} if args.only else None
    previous = None
    if args.previous:
        path = Path(args.previous)
        if not path.is_file():
            raise SystemExit(f"iskoni-data: no previous manifest at {path}")
        previous = path.read_bytes()        # read now: this build may write over that very file
        _check_comparable(json.loads(previous), only, path)
    data = out / "data"            # the build clears it first: only if an earlier build wrote it
    if data.is_dir() and any(data.iterdir()) and not (data / "catalog.json").is_file():
        raise SystemExit(f"iskoni-data: {data} isn't an Iskoni build; move it away or choose "
                         "another --out")
    try:
        ctx = run_build(repo, cache, out, only)
    except (FileNotFoundError, ValueError) as e:        # not fetched, maps that don't fit, ...
        raise SystemExit(f"iskoni-data: {e}") from e
    problems = validate_tree(out, ctx)
    manifest = write_manifest(out, ctx, only)
    if previous is not None:
        kept = manifest.with_name("id-manifest.previous.json")
        kept.write_bytes(previous)
        problems += [f"lemma id {lid} vanished, and {MIGRATIONS} doesn't move it to an id this "
                     "build has" for lid in vanished_ids(kept, manifest, repo / MIGRATIONS)]
        problems += [f"word id {wid} vanished, and {MIGRATIONS} doesn't move it to an id this "
                     "build has" for wid in vanished_word_ids(kept, manifest, repo / MIGRATIONS)]
    problems += released_problems(repo, json.loads(manifest.read_text("utf-8")))
    write_report(out, ctx, problems)
    print(f"report: {out / 'reports/build-report.md'}")
    for problem in problems:
        print(problem)
    print(f"{len(problems)} problem{'' if len(problems) == 1 else 's'}")
    return 1 if problems else 0


def _check_comparable(previous: dict, only: set[str] | None, path: Path) -> None:
    """Stop before building if this build's ids can't be compared with the previous manifest's:
    a build of some chapters has only their ids."""
    def chapters(keys: Iterable[str] | None) -> str:
        return "every chapter" if keys is None else ", ".join(sorted(keys))
    before = previous.get("only")
    if (None if before is None else set(before)) != only:
        raise SystemExit(f"iskoni-data: {path} is from a build of {chapters(before)}, and this "
                         f"build is of {chapters(only)}; ids can be compared only between builds "
                         "of the same chapters")
    if not all(isinstance(ids, list) for ids in previous["words"].values()):
        raise SystemExit(f"iskoni-data: {path} keeps no word ids (an older build kept only a "
                         "count and a hash); make it again with this version")


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="iskoni-data", description=__doc__)
    sub = parser.add_subparsers(dest="command", metavar="COMMAND")

    p = sub.add_parser("fetch", help="fetch the pinned git sources and check the eBible files")
    p.add_argument("--cache", default=".cache/sources")
    p.set_defaults(run=cmd_fetch)

    p = sub.add_parser("refresh-ebible", help="store eBible lines again and print their hashes")
    group = p.add_mutually_exclusive_group(required=True)
    group.add_argument("--all", action="store_true")
    group.add_argument("names", nargs="*", default=[], metavar="NAME")
    p.set_defaults(run=cmd_refresh_ebible)

    p = sub.add_parser("abbrev", help="generate the abbreviation tables from the pinned sources")
    p.add_argument("--write", action="store_true", help="write the tables (otherwise just count)")
    p.add_argument("--cache", default=".cache/sources")
    p.set_defaults(run=cmd_abbrev)

    p = sub.add_parser("maps", help="generate the verse maps from the pinned sources")
    p.add_argument("--write", action="store_true", help="write the maps (otherwise just count)")
    p.add_argument("--cache", default=".cache/sources")
    p.set_defaults(run=cmd_maps)

    p = sub.add_parser("today-draft", help="write the last build's units of today's words for some "
                                           "verses into the chapter's hand-made file, as drafts")
    p.add_argument("chapter", metavar="CHAPTER", help="a chapter like 'MATT 6'")
    p.add_argument("first", metavar="FROM", type=int, help="the first verse")
    p.add_argument("last", metavar="TO", type=int, help="the last verse")
    p.add_argument("--out", default="build", help="the folder the last build wrote (default: build)")
    p.set_defaults(run=cmd_today_draft)

    p = sub.add_parser("released-ids", help="add the last build's ids to those released, which no "
                                            "later build may lose")
    p.add_argument("release", metavar="RELEASE", help="the release's tag, like v1.0")
    p.add_argument("--out", default="build", help="the folder the last build wrote (default: build)")
    p.set_defaults(run=cmd_released_ids)

    p = sub.add_parser("build", help="build the data, check it, and write the report and the "
                                     "ID manifest")
    p.add_argument("--only", metavar="KEYS",
                   help="build only these chapters, separated by commas: 'MATT 6,PS 50'")
    p.add_argument("--previous", metavar="MANIFEST",
                   help="a previous build's id-manifest.json: every lemma id it has must be in "
                        f"this build, or moved to one by {MIGRATIONS}")
    p.add_argument("--cache", default=".cache/sources")
    p.add_argument("--out", default="build", help="the output folder (default: build)")
    p.set_defaults(run=cmd_build)
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    if not getattr(args, "run", None):
        parser.print_help()
        return 2
    return args.run(args)
