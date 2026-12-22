"""The ids of released words: packed small, kept from release to release, and none may vanish."""
import json

import pytest

from iskoni_data.cli import main
from iskoni_data.released import RELEASED, add_release, pack, vanished


def manifest(lemmas, only=None, **words):
    return {"only": only, "lemmas": lemmas, "words": words}


def test_packing_keeps_every_id():
    m = {"only": None, "lemmas": ["La", "Lb"],
         "words": {"zogr": ["zogr:1", "zogr:2", "zogr:9"], "elis": ["JOHN.1.1:1", "JOHN.1.1:2"]}}
    assert pack(m)["words"] == {"zogr": [[1, 2], [9, 9]], "elis": {"JOHN.1.1": 2}}
    assert vanished(pack(m), m) == []


def test_packing_orders_ids_by_number_not_as_text():
    m = manifest([], zogr=["zogr:10", "zogr:11", "zogr:9"],
                 elis=[f"JOHN.1.1:{i}" for i in (1, 10, 11, 2, 3, 4, 5, 6, 7, 8, 9)])
    assert pack(m)["words"] == {"zogr": [[9, 11]], "elis": {"JOHN.1.1": 11}}


def test_a_verse_whose_words_are_not_numbered_from_1_is_refused():
    with pytest.raises(ValueError, match="JOHN.1.1"):
        pack(manifest([], elis=["JOHN.1.1:1", "JOHN.1.1:3"]))


def test_a_build_that_loses_a_released_id_fails():
    m = {"only": None, "lemmas": ["La"], "words": {"zogr": ["zogr:1"], "elis": ["JOHN.1.1:1"]}}
    released = {"lemmas": ["La", "Lb"], "words": {"zogr": [[1, 2]], "elis": {"JOHN.1.1": 2}}}
    assert vanished(released, m) == ["JOHN.1.1:2", "Lb", "zogr:2"]


def test_a_new_release_keeps_the_ids_of_the_one_before():
    first = add_release(None, manifest(["La", "Lb"], zogr=["zogr:1", "zogr:2"],
                                       elis=["JOHN.1.1:1", "JOHN.1.1:2"]), "v1.0")
    assert first["releases"] == ["v1.0"]
    second = add_release(first, manifest(["La", "Lc"], zogr=["zogr:2", "zogr:3"],
                                         elis=["JOHN.1.1:1", "JOHN.1.2:1"]), "v1.1")
    assert second == {"releases": ["v1.0", "v1.1"], "lemmas": ["La", "Lb", "Lc"],
                      "words": {"zogr": [[1, 3]], "elis": {"JOHN.1.1": 2, "JOHN.1.2": 1}}}
    # adding a release again changes nothing
    assert add_release(second, manifest(["La"], zogr=["zogr:2"], elis=["JOHN.1.1:1"]),
                       "v1.1") == second


# --- The commands, in a repository of their own -----------------------------------------


@pytest.fixture
def repo(tmp_path, monkeypatch):
    (tmp_path / "sources.toml").write_text("", "utf-8")
    (tmp_path / RELEASED).parent.mkdir(parents=True)
    (tmp_path / "build/reports").mkdir(parents=True)
    monkeypatch.chdir(tmp_path)
    return tmp_path


def last_build(repo, body):
    (repo / "build/reports/id-manifest.json").write_text(json.dumps(body), "utf-8")


def test_the_command_adds_the_last_builds_ids(repo, capsys):
    last_build(repo, manifest(["La"], zogr=["zogr:1"], elis=["JOHN.1.1:1"]))
    assert main(["released-ids", "v1.0"]) == 0
    assert json.loads((repo / RELEASED).read_text("utf-8")) == {
        "releases": ["v1.0"], "lemmas": ["La"],
        "words": {"zogr": [[1, 1]], "elis": {"JOHN.1.1": 1}}}
    assert "v1.0" in capsys.readouterr().out
    last_build(repo, manifest(["Lb"], zogr=["zogr:1"], elis=["JOHN.1.1:1"]))
    assert main(["released-ids", "v1.1"]) == 0
    assert json.loads((repo / RELEASED).read_text("utf-8"))["lemmas"] == ["La", "Lb"]


def test_the_command_refuses_a_build_of_some_chapters(repo):
    last_build(repo, manifest(["La"], only=["MATT 6"], zogr=["zogr:1"], elis=[]))
    with pytest.raises(SystemExit, match="MATT 6"):
        main(["released-ids", "v1.0"])
    assert not (repo / RELEASED).exists()


def test_the_command_needs_a_build(repo):
    with pytest.raises(SystemExit, match="no ID manifest"):
        main(["released-ids", "v1.0"])


@pytest.mark.parametrize(("args", "only", "code", "lines"), [
    ([], None, 1, ["released Lb has vanished: learners' saved cards may use it",
                   "released zogr:2 has vanished: learners' saved cards may use it",
                   "2 problems"]),
    (["--only", "MATT 6"], ["MATT 6"], 0, ["0 problems"]),
])
def test_a_full_build_names_each_released_id_it_lost(repo, monkeypatch, capsys, args, only, code,
                                                     lines):
    """The build itself is stood in for: only its manifest matters here."""
    (repo / RELEASED).write_text(json.dumps(
        {"releases": ["v1.0"], "lemmas": ["La", "Lb"], "words": {"zogr": [[1, 2]], "elis": {}}}),
        "utf-8")

    def write(out, _ctx, _only):
        last_build(repo, manifest(["La"], only=only, zogr=["zogr:1"], elis=[]))
        return out / "reports/id-manifest.json"

    reported = []
    monkeypatch.setattr("iskoni_data.build.run_build", lambda *_: None)
    monkeypatch.setattr("iskoni_data.validate.validate_tree", lambda *_: [])
    monkeypatch.setattr("iskoni_data.validate.write_manifest", write)
    monkeypatch.setattr("iskoni_data.report.write_report",
                        lambda _out, _ctx, problems: reported.extend(problems))
    assert main(["build", *args]) == code
    assert capsys.readouterr().out.splitlines()[1:] == lines
    assert reported == lines[:-1]                       # and the build report lists them too
