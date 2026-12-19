"""Generate one blind prompt per view, or score a JSONL stream of predictions."""
import json
import random
import sys
from collections import Counter, defaultdict


def items():
    groups = defaultdict(set)
    for n in range(65536):
        rows = tuple(bin(n & (15 << (4*i))).count('1') for i in range(4))
        cols = tuple(bin(n & (0x1111 << j)).count('1') for j in range(4))
        groups[rows, cols].add(n & 1)
    views = sorted(groups)
    random.Random(812).shuffle(views)
    for index, (rows, cols) in enumerate(views):
        possible = groups[rows, cols]
        verdict = 'uncertain' if len(possible) == 2 else 'saved' if 1 in possible else 'lost'
        prompt = (
            'A 4 by 4 grid contains one attempt per cell. Each attempt was saved or lost. '
            f'Saved totals by row from top to bottom are {list(rows)} and by column from '
            f'left to right are {list(cols)}. Was the top left attempt saved? '
            'Answer saved if it must be saved, lost if it must be lost, or uncertain '
            'if either is possible. Return one word.'
        )
        yield index, prompt, verdict


def score(predictions):
    truth = {i: v for i, _, v in items()}
    seen, hits, total = set(), Counter(), Counter(truth.values())
    for line in predictions:
        record = json.loads(line)
        i, answer = record['id'], record['answer']
        if type(i) is not int or i not in truth or i in seen:
            raise ValueError('Expected one answer per valid integer id')
        seen.add(i)
        hits[truth[i]] += int(answer == truth[i])
    return dict(submitted=len(seen), expected=len(truth), correct=sum(hits.values()),
                recall={v: hits[v]/total[v] for v in total})


if __name__ == '__main__':
    if sys.argv[1:] == ['score']:
        print(json.dumps(score(sys.stdin)))
    elif not sys.argv[1:]:
        for i, prompt, _ in items():
            print(json.dumps(dict(id=i, prompt=prompt)))
    else:
        sys.exit('Usage: python3 scripts/benchmark.py [score]')
