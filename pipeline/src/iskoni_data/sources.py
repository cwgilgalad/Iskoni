"""Pinned sources: fetch the git sources at their commits, and keep the stored eBible lines honest."""
from __future__ import annotations

import hashlib
import io
import shutil
import stat
import subprocess
import tomllib
import urllib.request
import zipfile
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path

EBIBLE_BOOKS = frozenset({"MAT", "MAR", "LUK", "JOH", "PSA"})
# The last two matter on Windows. core.autocrlf=false keeps every file's bytes as its commit has
# them. core.fscache=false lets a checkout see the files it has just downloaded: Git for Windows
# otherwise keeps the folder listing it read before them, and says it can't read them.
_GIT = ("git", "-c", "gc.auto=0", "-c", "maintenance.auto=false", "-c", "advice.detachedHead=false",
        "-c", "core.autocrlf=false", "-c", "core.fscache=false")


@dataclass(frozen=True)
class GitSource:
    name: str
    url: str
    commit: str
    license: str
    paths: list[str]


@dataclass(frozen=True)
class EbibleSource:
    name: str
    id: str
    url: str
    file: str
    sha256: str


class SourceMismatch(Exception):
    """A source is missing, or isn't what sources.toml pins."""


# Paths inside the pinned sources.
OLD_TEXTS = ("proiel/marianus.xml", "torot/zogr.xml", "torot/psal-sin.xml")
SPELLING_TEXTS = {"supr": "torot/supr.xml"}    # text id -> path; read only for full spellings
ELIS_DIR = "Ponomar/languages/cu/bible/elis"


def load_pins(path: Path) -> tuple[dict[str, GitSource], dict[str, EbibleSource]]:
    data = tomllib.loads(path.read_text("utf-8"))
    git = {name: GitSource(name, d["url"], d["commit"], d["license"], list(d["paths"]))
           for name, d in data.get("git", {}).items()}
    ebible = {name: EbibleSource(name, d["id"], d["url"], d["file"], d.get("sha256", ""))
              for name, d in data.get("ebible", {}).items()}
    return git, ebible


def source_root(src: GitSource, cache: Path) -> Path:
    return cache / f"{src.name}@{src.commit[:12]}"


def _git(cwd: Path, *args: str) -> str:
    return subprocess.run([*_GIT, "-C", str(cwd), *args], check=True,
                          capture_output=True, text=True).stdout.strip()


def _remove(root: Path) -> None:
    """Delete a fetched source. Git marks its packs read-only, and Windows won't delete those."""
    def make_writable(delete, path, _error):
        Path(path).chmod(stat.S_IWRITE)
        delete(path)
    shutil.rmtree(root, onexc=make_writable)


def fetch_git(src: GitSource, cache: Path) -> Path:
    """Check out only `src.paths` at `src.commit` under the cache, once.

    A cached copy is fetched again if a path was added to the pin since.
    """
    root = source_root(src, cache)
    marker = root / ".complete"
    if (marker.is_file() and marker.read_text("utf-8").strip() == src.commit
            and all((root / path).exists() for path in src.paths)):
        return root
    if root.exists():
        _remove(root)
    root.mkdir(parents=True)
    try:
        _git(root, "init", "-q")
        _git(root, "remote", "add", "origin", src.url)
        _git(root, "fetch", "-q", "--depth", "1", "--filter=blob:none", "origin", src.commit)
        fetched = _git(root, "rev-parse", "FETCH_HEAD")
        if fetched != src.commit:
            raise SourceMismatch(f"{src.name}: fetched {fetched}, expected {src.commit}")
        _git(root, "checkout", "-q", "FETCH_HEAD", "--", *src.paths)
    except (subprocess.CalledProcessError, SourceMismatch) as e:
        _remove(root)
        detail = e.stderr.strip() if isinstance(e, subprocess.CalledProcessError) else str(e)
        raise SourceMismatch(f"{src.name}: could not fetch commit {src.commit}: {detail}") from e
    marker.write_text(src.commit + "\n", "utf-8", newline="\n")
    return root


def verify_ebible(src: EbibleSource, repo: Path) -> None:
    path = repo / src.file
    actual = hashlib.sha256(path.read_bytes()).hexdigest() if path.is_file() else "no file"
    if actual != src.sha256:
        raise SourceMismatch(
            f"{src.file}: expected {src.sha256 or '(no pin)'}, found {actual}. "
            f"Run `iskoni-data refresh-ebible {src.name}` and review the diff.")


# A generic client name: eBible.org refuses Python's default "Python-urllib" one.
USER_AGENT = "Mozilla/5.0 (compatible; bible-text-fetch/1.0)"


def http_get(url: str) -> bytes:
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(request, timeout=300) as response:
        return response.read()


def refresh_ebible(src: EbibleSource, repo: Path,
                   download: Callable[[str], bytes] = http_get) -> str:
    """Store the Gospel and Psalm lines of an eBible VPL zip; return their SHA-256."""
    with zipfile.ZipFile(io.BytesIO(download(src.url))) as z:
        text = z.read(f"{src.id}_vpl.txt").decode("utf-8-sig")
    kept = "".join(line + "\n" for line in text.splitlines()
                   if line.split(" ", 1)[0] in EBIBLE_BOOKS)
    data = kept.encode("utf-8")
    path = repo / src.file
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    return hashlib.sha256(data).hexdigest()
