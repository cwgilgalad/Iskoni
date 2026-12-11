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
