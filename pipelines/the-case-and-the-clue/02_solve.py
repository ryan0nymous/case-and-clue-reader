#!/usr/bin/env python3
"""Solver / uniqueness gate for the DEMO title, 'The Case and The Clue'.

Reads the GENERATED corpus.json and runs the reader's own elimination for all 7 clues
over all 1,000 names, then asserts the survivors collapse to exactly {Tristan}. This is
the real proof the seeding resolves the puzzle; nothing downstream is built until it
passes. Seven clues is not too few to bother proving — the proof is cheap and it is the
whole guarantee.

Clue semantics:
  * clues 1-4 are string facts about the NAME, independent of position.
  * clues 5-7 are about WHERE the name sits in the list. Every name is written exactly
    once, so each has exactly one position and there is no "which sighting?" ambiguity.
  * Reading order runs left to right within a page and carries on to the next page, so
    the first name on a page has the last name of the previous page as its predecessor.

The per-clue kill log is printed and MUST be read: it is the only thing that catches two
clues doing the same elimination work.
"""
import io
import json
import os
import sys

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
CORPUS = os.path.join(ROOT, "data", "the-case-and-the-clue", "corpus.json")
CLUES = os.path.join(HERE, "clues.json")

VOWELS = set("aeiou")


def letters(s):
    return "".join(ch for ch in s.lower() if ch.isalpha())


def main():
    corpus = json.load(io.open(CORPUS, encoding="utf-8"))
    spec = json.load(io.open(CLUES, encoding="utf-8"))
    killer = spec["killer"]
    words = corpus["words"]
    npages = corpus["n_pages"]

    # reading order: page, then index within page
    seq = sorted(words, key=lambda w: (w["page"], w["word_idx"]))
    order = [w["kind"] for w in seq]
    page_of_slot = [w["page"] for w in seq]

    at = {}
    for i, k in enumerate(order):
        at.setdefault(k, []).append(i)
    cast = sorted(at)
    assert all(len(v) == 1 for v in at.values()), "a name is written more than once"

    def pred_of(i):
        return order[i - 1] if i > 0 else None

    def succ_of(i):
        return order[i + 1] if i + 1 < len(order) else None

    NAME = [
        ("1  exactly seven letters", lambda k: len(letters(k)) == 7),
        ("2  begins N-Z",            lambda k: k[0].upper() > "M"),
        ("3  ends in a consonant",   lambda k: letters(k)[-1] not in VOWELS),
        ("4  exactly two vowels",    lambda k: sum(c in VOWELS for c in letters(k)) == 2),
    ]

    # List clues take an INDEX in reading order and answer for that entry.
    LIST = [
        ("5  on an even-numbered page",
         lambda i, k: page_of_slot[i] % 2 == 0),
        ("6  name before it shares its first letter",
         lambda i, k: pred_of(i) is not None and pred_of(i)[0].upper() == k[0].upper()),
        ("7  name after it begins with a vowel",
         lambda i, k: succ_of(i) is not None and succ_of(i)[0].lower() in VOWELS),
    ]

    print(f"cast: {len(cast)} names over {npages} pages, {len(order)} entries\n")

    pool = list(cast)
    print("--- name clues (string facts, position-independent) ---")
    for label, f in NAME:
        before = len(pool)
        pool = [k for k in pool if f(k)]
        assert killer in pool, f"clue {label} killed the killer!"
        print(f"clue {label:42s} {before:5d} -> {len(pool):4d}")

    print(f"\nafter the name clues: {sorted(pool)}")

    print("\n--- list clues (where it sits) ---")
    for label, f in LIST:
        before = set(pool)
        pool = [k for k in pool if any(f(i, k) for i in at[k])]
        killed = sorted(before - set(pool))
        assert killer in pool, f"clue {label} killed the killer!"
        print(f"clue {label:42s} {len(before):4d} -> {len(pool):3d}   "
              f"killed: {', '.join(killed) if killed else '(nothing)'}")
        assert killed, (
            f"clue {label} eliminated nobody - it is doing no independent work. "
            "Re-seed so each list clue kills its own decoy."
        )
        assert len(killed) == 1, (
            f"clue {label} killed {len(killed)} names; each list clue must kill exactly "
            "its own decoy, or one clue is masking another."
        )

    print(f"\nsurvivors after 7 clues: {sorted(pool)}")
    assert pool == [killer], f"NOT UNIQUE: {sorted(pool)}"
    print(f"\nPASS - the generated list has exactly one solution: {killer.upper()}")


if __name__ == "__main__":
    main()
