import tomllib


def test_every_package_data_pattern_matches_a_file(repo_root):
    """Package data named in pyproject.toml exists; the build reads its schemas from
    pipeline/schemas/ in the repository, not from the installed package."""
    pipeline = repo_root / "pipeline"
    setuptools = tomllib.loads((pipeline / "pyproject.toml").read_text("utf-8"))["tool"]["setuptools"]
    roots = setuptools["packages"]["find"]["where"]
    for package, patterns in setuptools.get("package-data", {}).items():
        for pattern in patterns:
            found = [p for root in roots for p in (pipeline / root / package).glob(pattern)]
            assert found, f"{package}: {pattern} matches no file"
