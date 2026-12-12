import random

from iskoni_data.align.dp import align

M = ((1, 1), (1, 0), (0, 1), (2, 1), (1, 2))


def words_score(a, b):
    def s(r, xs):
        return " ".join(xs[i] for i in r).split()

    def score(ra, rb):
        x, y = set(s(ra, a)), set(s(rb, b))
        return 2 * len(x & y) / (len(x) + len(y)) if x and y else 0.0
    return score


def test_identity():
    a = b = ["x", "y", "z"]
    assert align(3, 3, words_score(a, b), M, 0.6, 0.1) == [((0,), (0,)), ((1,), (1,)), ((2,), (2,))]


def test_two_to_one_merge():
    a, b = ["x y", "z"], ["x", "y", "z"]
    assert align(2, 3, words_score(a, b), M, 0.6, 0.1) == [((0,), (0, 1)), ((1,), (2,))]


def test_unmatched_heading_is_skipped():
    a, b = ["heading", "x", "y"], ["x", "y"]
    assert align(3, 2, words_score(a, b), M, 0.6, 0.1)[0] == ((0,), ())


def test_every_index_appears_once():
    rnd = random.Random(7)
    for _ in range(50):
        na, nb = rnd.randint(0, 8), rnd.randint(0, 8)
        groups = align(na, nb, lambda ra, rb: rnd.random(), M, 0.6, 0.1)
        assert [i for g in groups for i in g[0]] == list(range(na))
        assert [j for g in groups for j in g[1]] == list(range(nb))
