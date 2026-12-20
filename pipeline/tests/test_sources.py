import hashlib
import io
import subprocess
import zipfile

import pytest

from iskoni_data.sources import (
    EbibleSource,
    GitSource,
    SourceMismatch,
    fetch_git,
    load_pins,
    refresh_ebible,
    verify_ebible,
)


def make_repo(tmp_path):
    src = tmp_path / "src"
    src.mkdir()

    def git(*a):
        return subprocess.run(["git", "-C", str(src), *a], check=True,
                              capture_output=True, text=True).stdout.strip()

    git("init", "-q")
    (src / "a.txt").write_text("A")
    (src / "b.txt").write_text("B")
    git("add", ".")
    git("-c", "user.name=t", "-c", "user.email=t@example.org", "commit", "-qm", "x")
    for key in ("uploadpack.allowFilter", "uploadpack.allowAnySHA1InWant"):
        git("config", key, "true")
    return src, git("rev-parse", "HEAD")


def test_load_pins_reads_the_real_file(repo_root):
    git, ebible = load_pins(repo_root / "sources.toml")
    assert git["treebank"].commit == "525cee4fb40590d7d514376c11acaed1bdd91c15"
    assert git["ponomar"].commit == "b1025b31f88cf2f7d660735224d34316bcadbceb"
    assert ebible["brenton"].id == "eng-Brenton"
    assert set(ebible) == {"kjv", "web", "brenton", "lxx2012", "grcbrent"}


def test_fetch_git_checks_out_only_listed_paths(tmp_path):
    src, sha = make_repo(tmp_path)
    s = GitSource("t", src.as_uri(), sha, "x", ["a.txt"])
    out = fetch_git(s, tmp_path / "cache")
    assert (out / "a.txt").read_text() == "A" and not (out / "b.txt").exists()
    assert fetch_git(s, tmp_path / "cache") == out          # reused, not fetched again


def test_fetch_git_keeps_a_files_bytes_where_git_converts_line_endings(tmp_path, monkeypatch):
    src, _ = make_repo(tmp_path)
    (src / "a.txt").write_bytes(b"A\nB\n")
    subprocess.run(["git", "-C", str(src), "-c", "core.autocrlf=false", "-c", "user.name=t",
                    "-c", "user.email=t@example.org", "commit", "-qam", "y"], check=True)
    sha = subprocess.run(["git", "-C", str(src), "rev-parse", "HEAD"], check=True,
                         capture_output=True, text=True).stdout.strip()
    # Git for Windows sets this for the whole computer
    (tmp_path / "gitconfig").write_text("[core]\n\tautocrlf = true\n")
    monkeypatch.setenv("GIT_CONFIG_GLOBAL", str(tmp_path / "gitconfig"))
    out = fetch_git(GitSource("t", src.as_uri(), sha, "x", ["a.txt"]), tmp_path / "cache")
    assert (out / "a.txt").read_bytes() == b"A\nB\n"


def test_fetch_git_unknown_commit_raises(tmp_path):
    src, _ = make_repo(tmp_path)
    with pytest.raises(SourceMismatch):
        fetch_git(GitSource("t", src.as_uri(), "0" * 40, "x", ["a.txt"]), tmp_path / "cache")
    assert not any((tmp_path / "cache").iterdir())           # no half-fetched copy is left


def test_fetch_git_removes_a_copy_whose_checkout_fails(tmp_path):
    src, sha = make_repo(tmp_path)
    with pytest.raises(SourceMismatch):                       # fetched, with its read-only packs
        fetch_git(GitSource("t", src.as_uri(), sha, "x", ["no-such.txt"]), tmp_path / "cache")
    assert not any((tmp_path / "cache").iterdir())


def test_verify_ebible_mismatch_names_the_fix(tmp_path):
    (tmp_path / "f.txt").write_text("x")
    s = EbibleSource("kjv", "eng-kjv2006", "u", "f.txt", hashlib.sha256(b"y").hexdigest())
    with pytest.raises(SourceMismatch, match="refresh-ebible kjv"):
        verify_ebible(s, tmp_path)


def test_refresh_keeps_only_gospel_and_psalm_lines(tmp_path):
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr("eng-kjv2006_vpl.txt", "GEN 1:1 In the beginning\nMAT 1:1 The book\n"
                                          "PSA 50:3 Have mercy\nACT 1:1 The former\n")
    s = EbibleSource("kjv", "eng-kjv2006", "u", "f.txt", "")
    digest = refresh_ebible(s, tmp_path, download=lambda url: buf.getvalue())
    assert (tmp_path / "f.txt").read_text() == "MAT 1:1 The book\nPSA 50:3 Have mercy\n"
    assert digest == hashlib.sha256((tmp_path / "f.txt").read_bytes()).hexdigest()


def test_http_get_sends_a_generic_client_name(monkeypatch):
    # eBible.org answers 403 to Python's default "Python-urllib" client name.
    from iskoni_data import sources
    seen = {}

    class Response(io.BytesIO):
        def __enter__(self):
            return self

        def __exit__(self, *exc):
            return False

    def fake_urlopen(req, timeout):
        seen["ua"] = req.get_header("User-agent")
        return Response(b"zip")

    monkeypatch.setattr(sources.urllib.request, "urlopen", fake_urlopen)
    assert sources.http_get("https://example.org/x.zip") == b"zip"
    assert seen["ua"] and "python-urllib" not in seen["ua"].lower()


def test_fetch_git_fetches_again_when_a_path_is_added(tmp_path):
    src, sha = make_repo(tmp_path)
    fetch_git(GitSource("t", src.as_uri(), sha, "x", ["a.txt"]), tmp_path / "cache")
    out = fetch_git(GitSource("t", src.as_uri(), sha, "x", ["a.txt", "b.txt"]), tmp_path / "cache")
    assert (out / "b.txt").read_text() == "B"
