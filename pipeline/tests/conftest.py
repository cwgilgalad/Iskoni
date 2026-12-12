from pathlib import Path

import pytest


@pytest.fixture(scope="session")
def repo_root() -> Path:
    return Path(__file__).resolve().parents[2]


@pytest.fixture(scope="session")
def pinned(repo_root):
    """Root of a fetched git source named in sources.toml; skips when it isn't fetched."""
    from iskoni_data.sources import load_pins, source_root

    git, _ = load_pins(repo_root / "sources.toml")
    cache = repo_root / ".cache" / "sources"

    def get(name: str) -> Path:
        src = git[name]
        root = source_root(src, cache)
        marker = root / ".complete"
        if not (marker.is_file() and marker.read_text("utf-8").strip() == src.commit):
            pytest.skip("run `iskoni-data fetch` first")
        return root

    return get


ONLY = {"MATT 1", "MATT 3", "MATT 5", "MATT 6", "JOHN 1", "PS 1", "PS 11", "PS 50"}


@pytest.fixture(scope="session")
def built(tmp_path_factory, pinned, repo_root):
    """A build of the chapters in ONLY, shared by the tests that need one."""
    from iskoni_data.build import run_build

    pinned("treebank")                           # skip early if the sources aren't fetched
    out = tmp_path_factory.mktemp("build")
    return out, run_build(repo_root, repo_root / ".cache/sources", out, only=ONLY)
