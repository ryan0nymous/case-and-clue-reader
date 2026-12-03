"""
Per-book helper for sampling from the shared names corpus (data/names-corpus.json).

Each book's own generator (e.g. a future pipelines/<book>/01_generate_corpus.py,
mirroring pipelines/word/01_generate_corpus.py) imports pick_names() and calls it
with that book's own seed. Names are NOT reserved or retired across books —
the corpus is a static pool and different books may freely reuse the same names.

Usage:
    from pick_names import pick_names
    names = pick_names(count=69, seed=42)
"""
import json
import os
import random

CORPUS_FILE = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
    "data",
    "names-corpus.json",
)

_cache = None


def _load_corpus():
    global _cache
    if _cache is None:
        with open(CORPUS_FILE, encoding="utf-8") as f:
            _cache = json.load(f)
    return _cache


def pick_names(count, seed, exclude=None):
    """Return `count` unique names sampled deterministically from the corpus.

    `seed` should be specific to the calling book (e.g. its own generator
    seed) so different books draw different, reproducible samples.
    `exclude` is an optional iterable of names to keep out of the result —
    e.g. a name already fixed as the killer, or names used elsewhere within
    the same book — not a cross-book uniqueness mechanism.
    """
    corpus = _load_corpus()
    pool = corpus if not exclude else [n for n in corpus if n not in set(exclude)]
    if count > len(pool):
        raise ValueError(f"Requested {count} names but pool only has {len(pool)}")
    rng = random.Random(seed)
    return rng.sample(pool, count)


if __name__ == "__main__":
    print(pick_names(count=10, seed=42))
