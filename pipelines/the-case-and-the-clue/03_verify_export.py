#!/usr/bin/env python3
"""Re-run the seven clues against the EXPORTED book.json, not the corpus.

02_solve.py proves the corpus resolves. This proves the thing a reader actually opens
does. The two are not the same artefact: the export re-sorts the cast, re-keys it to
indices, and expands nothing — so a reordering bug there would produce a book whose
neighbour clues point at different names than the solver checked, and 02_solve.py would
never notice. Book Three did this check by hand; it lives in a file here so it runs every
time.

Reads the COMPACT grid encoding (page.blocks[].words holds indices into suspects[]) the
same way the app's PageView does, rebuilds reading order, and asserts the survivors
collapse to exactly {Tristan} — and, separately, that the killer sits where answerKey
says it does.
"""
import io
import json
import os
import sys

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
BOOK = os.path.join(ROOT, "public", "content", "the-case-and-the-clue.book.json")
CLUES = os.path.join(HERE, "clues.json")

VOWELS = set("aeiou")


def letters(s):
    return "".join(ch for ch in s.lower() if ch.isalpha())


def main():
    book = json.load(io.open(BOOK, encoding="utf-8"))
    spec = json.load(io.open(CLUES, encoding="utf-8"))
    killer = spec["killer"]

    names = [s["name"] for s in book["suspects"]]

    # Body pages only: front matter is <= 0 and back matter is >= 9000.
    body = sorted((p for p in book["pages"] if 0 < p["pageNumber"] < 9000),
                  key=lambda p: p["pageNumber"])
    order, page_of_slot = [], []
    for p in body:
        for block in p["blocks"]:
            if block.get("type") == "suspect-grid":
                for idx in block["words"]:
                    order.append(names[idx])
                    page_of_slot.append(p["pageNumber"])

    at = {}
    for i, k in enumerate(order):
        at.setdefault(k, []).append(i)
    cast = sorted(at)
    assert all(len(v) == 1 for v in at.values()), "a name is written more than once"
    assert len(cast) == len(book["suspects"]), \
        "some suspects never appear in the grid, or the grid holds a name not in suspects[]"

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
    LIST = [
        ("5  on an even-numbered page",
         lambda i, k: page_of_slot[i] % 2 == 0),
        ("6  name before it shares its first letter",
         lambda i, k: pred_of(i) is not None and pred_of(i)[0].upper() == k[0].upper()),
        ("7  name after it begins with a vowel",
         lambda i, k: succ_of(i) is not None and succ_of(i)[0].lower() in VOWELS),
    ]

    print(f"exported book: {len(cast)} names over {len(body)} body pages, "
          f"{len(order)} entries\n")

    pool = list(cast)
    for label, f in NAME:
        before = len(pool)
        pool = [k for k in pool if f(k)]
        print(f"clue {label:42s} {before:5d} -> {len(pool):4d}")
    for label, f in LIST:
        before = set(pool)
        pool = [k for k in pool if any(f(i, k) for i in at[k])]
        killed = sorted(before - set(pool))
        print(f"clue {label:42s} {len(before):4d} -> {len(pool):3d}   "
              f"killed: {', '.join(killed) if killed else '(nothing)'}")

    assert pool == [killer], f"NOT UNIQUE IN THE EXPORT: {sorted(pool)}"

    # answerKey must point at the same person, on the page the reveal claims.
    ak = book["answerKey"]
    by_id = {s["id"]: s["name"] for s in book["suspects"]}
    assert by_id[ak["killerSuspectId"]] == killer, \
        f"answerKey names {by_id[ak['killerSuspectId']]!r}, the clues resolve to {killer!r}"
    i = at[killer][0]
    assert page_of_slot[i] == ak["revealPage"], \
        f"{killer} is on page {page_of_slot[i]}, answerKey says {ak['revealPage']}"

    print(f"\nPASS - the exported book has exactly one solution: {killer.upper()} "
          f"on page {ak['revealPage']}, and answerKey agrees.")


if __name__ == "__main__":
    main()
