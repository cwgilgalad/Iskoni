"""The iskoni-data command: fetch the pinned sources and build the data."""
from __future__ import annotations

import argparse
import sys
from pathlib import Path


def find_repo(start: Path | None = None) -> Path:
    """The repository root: the nearest folder upward that holds sources.toml."""
    here = (start or Path.cwd()).resolve()
    for folder in (here, *here.parents):
        if (folder / "sources.toml").is_file():
            return folder
    raise SystemExit("iskoni-data: run this inside the Iskoni repository (no sources.toml found)")


def _cache(repo: Path, value: str) -> Path:
    path = Path(value)
    return path if path.is_absolute() else repo / path


def cmd_fetch(args: argparse.Namespace) -> int:
    from iskoni_data.sources import SourceMismatch, fetch_git, load_pins, verify_ebible

    repo = find_repo()
    git, ebible = load_pins(repo / "sources.toml")
    cache = _cache(repo, args.cache)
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
    from iskoni_data.text.abbrev import AbbrevTable, build_elis_rows, build_old_rows

    repo = find_repo()
    cache = _cache(repo, args.cache)
    treebank, ponomar = _fetched(repo, cache, "treebank"), _fetched(repo, cache, "ponomar")
    corrections = load_corrections(repo / "data-src/treebank/corrections.json")
    tokens = [t for name in OLD_TEXTS for t in read_treebank(treebank / name, corrections)]
    more = [s for name in SPELLING_TEXTS for s in read_spellings(treebank / name)]
    verses = [v for path in sorted((ponomar / ELIS_DIR).glob("*.text"))
              for v in read_elis(path.read_text("utf-8"), path.stem)]
    for rows, path in ((build_old_rows(tokens, more), repo / "data-src/treebank/abbreviations.tsv"),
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
        summary = ", ".join(f"{s} {spellings[s]} spellings / {words[s]} words" for s in sorted(spellings))
        print(f"{path.relative_to(repo)}: {summary}{'' if args.write else ' (not written)'}")
    return 0


def cmd_maps(args: argparse.Namespace) -> int:
    from iskoni_data.align.versemap import MAPS, VerseMap, build_maps, is_plain, write_report

    repo = find_repo()
    cache = _cache(repo, args.cache)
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
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    if not getattr(args, "run", None):
        parser.print_help()
        return 2
    return args.run(args)
