"""Enumerate synthetic binary grids with one attempt per region/device pair.
All grids weighted equally. Target: the top-left cell. Python 3.9+.
"""
from collections import defaultdict
from itertools import product
import json


def result(n):
    groups = defaultdict(lambda: [0,0])
    for bits in product((0,1), repeat=n*n):
        rows = tuple(sum(bits[i*n:(i+1)*n]) for i in range(n))
        cols = tuple(sum(bits[j::n]) for j in range(n))
        groups[rows,cols][bits[0]] += 1
    total = 2**(n*n)
    proved = sum(a+b for a,b in groups.values() if not a or not b)
    correct = sum(max(a,b) for a,b in groups.values())
    tied = sum(a+b for a,b in groups.values() if a==b)
    return dict(n=n, grids=total, distinct=len(groups), provable=proved,
                best_guesses=correct, tied=tied, proved_pct=round(100*proved/total,2),
                best_pct=round(100*correct/total,2))


if __name__ == '__main__':
    print(json.dumps([result(n) for n in (2,3,4)], indent=2))
