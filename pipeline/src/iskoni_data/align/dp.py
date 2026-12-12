"""Monotone alignment of two sequences by dynamic programming."""
from __future__ import annotations

from collections.abc import Callable, Sequence

Group = tuple[tuple[int, ...], tuple[int, ...]]       # indexes into a and into b


def align(n_a: int, n_b: int, score: Callable[[range, range], float],
          moves: Sequence[tuple[int, int]], skip: float, merge: float) -> list[Group]:
    """The cheapest grouping of a's and b's items in order, each item in exactly one group.

    A move (da, db) with both parts above 0 costs max(da, db) * (1 - score) plus
    merge * (da + db - 2): a merged group's mismatch counts once for each step it takes along
    its longer side, so an unmatched item is cheaper to skip than to merge into its
    neighbour. A move with one part 0 skips its items at `skip` each. Ties go to the move
    listed first in `moves`.
    """
    inf = float("inf")
    cost = [[inf] * (n_b + 1) for _ in range(n_a + 1)]
    back: list[list[tuple[int, int]]] = [[(0, 0)] * (n_b + 1) for _ in range(n_a + 1)]
    cost[0][0] = 0.0
    for i in range(n_a + 1):
        for j in range(n_b + 1):
            for da, db in moves:
                pi, pj = i - da, j - db
                if pi < 0 or pj < 0 or (da, db) == (0, 0) or cost[pi][pj] == inf:
                    continue
                if da and db:
                    step = (max(da, db) * (1 - score(range(pi, i), range(pj, j)))
                            + merge * (da + db - 2))
                else:
                    step = skip * (da + db)
                if cost[pi][pj] + step < cost[i][j]:
                    cost[i][j], back[i][j] = cost[pi][pj] + step, (da, db)
    if cost[n_a][n_b] == inf:
        raise ValueError(f"no alignment of {n_a} and {n_b} items with moves {list(moves)}")
    groups: list[Group] = []
    i, j = n_a, n_b
    while i or j:
        da, db = back[i][j]
        groups.append((tuple(range(i - da, i)), tuple(range(j - db, j))))
        i, j = i - da, j - db
    groups.reverse()
    return groups
