#!/usr/bin/env python3
"""Generator for the free DEMO title, 'The Case and The Clue'.

Small on purpose: 1,000 first names over 10 pages, every one written EXACTLY ONCE,
solved by 7 clues. The paid titles run 56-80 pages with 17-18 clues; this exists to
be tried in ten minutes and to funnel people to the shop.

Seeding follows the standing workflow (clues first against an empty grid, then seed
only what makes them resolve, then fill). It differs from Book Three in ONE way that
matters: there, the cast was the whole 10,000-place corpus and the name clues had to
be chosen to land on the decoy set. Here the cast is a 1,000-name SAMPLE of a 10,000-
name pool, so the clues were fixed first and the SAMPLE is what gets seeded:

  1. The four NAME clues are pure string facts. 167 of the 9,993 usable names in the
     pool satisfy all four, so a plain random 1,000 sample would leave ~17 survivors —
     far too many for three list clues to resolve. Every one of those 167 except the
     four FINALISTS is therefore withheld from the filler pool, which fixes the
     survivor set at exactly {killer + 3 decoys} by construction.
  2. Each decoy is then placed so it fails EXACTLY ONE list clue and passes the other
     two. One decoy per clue, so 02_solve.py's kill log shows each of clues 5-7 doing
     its own distinct work and no clue masking another.

Writes data/the-case-and-the-clue/corpus.json; 02_solve.py re-verifies from scratch.
"""
import io
import json
import os
import random

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
CORPUS_SRC = os.path.join(ROOT, "data", "names-corpus-common-10000.json")
CLUES = os.path.join(HERE, "clues.json")
OUT = os.path.join(ROOT, "data", "the-case-and-the-clue", "corpus.json")

SEED = 42
NPAGES, PER_PAGE = 10, 100          # 1,000 names, every one written once
KILLER = "Tristan"

# Which list clue each decoy is built to FAIL. Every decoy passes the other two, so
# exactly one clue kills it and the kill log proves the three do independent work.
DECOY_FAILS = {
    "Scarlet": "even_page",      # clue 5 - written on an odd-numbered page
    "Sheldon": "pred_initial",   # clue 6 - the name before it starts with another letter
    "Winston": "succ_vowel",     # clue 7 - the name after it starts with a consonant
}
FINALISTS = [KILLER] + list(DECOY_FAILS)

# Page for each finalist. Scarlet is the only one on an odd page, so clue 5
# demonstrably kills Scarlet alone.
FINALIST_PAGE = {
    KILLER:    6,
    "Scarlet": 3,   # odd
    "Sheldon": 8,
    "Winston": 4,
}
# Where on its page each finalist sits, drawn from the seeded RNG rather than a shared
# constant, because putting all four finalists at the same slot is a pattern in the
# data. Kept well inside the page so a finalist's predecessor and successor are always
# on the SAME page as it — a decisive clue should never make the reader turn back.
SLOT_RANGE = (10, 88)

# Pure flavour: no clue depends on a chapter title. Two rules held while writing them —
# nothing may hint at the answer, and no title may contain a name from the cast, or a
# reader may wonder whether it counts as an entry. main() asserts the second.
CHAPTERS = [
    ("ch1", "Everyone Who Was There"),
    ("ch2", "The Guest Book"),
    ("ch3", "A Room Full of Strangers"),
    ("ch4", "Down to the Last Few"),
    ("ch5", "The End of the List"),
]
CH_PAGES = {c[0]: list(range(1 + 2 * i, 1 + 2 * (i + 1))) for i, c in enumerate(CHAPTERS)}

VOWELS = set("aeiou")

# "Unknown" is a real entry in the names corpus (it is how the source registries record
# a missing name). In a cast of suspects it reads as a bug, not a person. Excluded.
BANNED = {"Unknown"}


def letters(s):
    return "".join(ch for ch in s.lower() if ch.isalpha())


# --- the four name clues, exactly as clues.json states them -----------------
NAME_CLUES = [
    ("1 exactly seven letters", lambda s: len(letters(s)) == 7),
    ("2 begins N-Z",           lambda s: s[0].upper() > "M"),
    ("3 ends in a consonant",  lambda s: letters(s)[-1] not in VOWELS),
    ("4 exactly two vowels",   lambda s: sum(ch in VOWELS for ch in letters(s)) == 2),
]


def pick(pool, used, **req):
    """Take a name from `pool` matching the stated constraints, and consume it."""
    for n in pool:
        if n in used:
            continue
        if req.get("initial") is not None and n[0].upper() != req["initial"]:
            continue
        if req.get("not_initial") is not None and n[0].upper() == req["not_initial"]:
            continue
        if req.get("vowel_start") is not None and (n[0].lower() in VOWELS) != req["vowel_start"]:
            continue
        used.add(n)
        return n
    raise RuntimeError(f"no name in the pool satisfying {req}")


def main():
    rng = random.Random(SEED)
    spec = json.load(io.open(CLUES, encoding="utf-8"))
    assert spec["killer"] == KILLER, "clues.json and the generator disagree on the killer"

    pool = json.load(io.open(CORPUS_SRC, encoding="utf-8"))
    # The corpus holds 7 hyphenated entries ("Demi-leigh", "Ellie-mae"...), all with a
    # lowercase second element. Dropped: they look like typos in a grid, and they would
    # make "count every letter" need a ruling about the hyphen.
    pool = [n for n in pool if n.isalpha() and n not in BANNED]

    passers = [n for n in pool if all(f(n) for _, f in NAME_CLUES)]
    for name in FINALISTS:
        assert name in passers, f"{name} does not satisfy all four name clues"

    # THE SEED: withhold every other name that survives the four name clues, so the
    # name clues land on exactly the four finalists and nothing else.
    withheld = set(passers) - set(FINALISTS)
    filler_pool = [n for n in pool if n not in passers]
    rng.shuffle(filler_pool)

    used = set()
    neighbours = {}

    def neighbours_for(name, fails):
        """Predecessor and successor that make `name` pass every list clue except the
        one it is built to fail."""
        init = name[0].upper()
        pred_req = {"initial": init}                    # clue 6
        succ_req = {"vowel_start": True}                # clue 7
        if fails == "pred_initial":
            pred_req = {"not_initial": init}
        elif fails == "succ_vowel":
            succ_req = {"vowel_start": False}
        return pick(filler_pool, used, **pred_req), pick(filler_pool, used, **succ_req)

    for name in FINALISTS:
        neighbours[name] = neighbours_for(name, DECOY_FAILS.get(name))

    # ---- lay out the pages ------------------------------------------------
    pages = {p: [None] * PER_PAGE for p in range(1, NPAGES + 1)}

    def place(page, idx, name):
        assert pages[page][idx] is None, f"slot {page}:{idx} already taken"
        pages[page][idx] = name

    slots = {}
    for name in FINALISTS:
        p = FINALIST_PAGE[name]
        pred, succ = neighbours[name]
        slot = rng.randint(*SLOT_RANGE)
        slots[name] = slot
        place(p, slot - 1, pred)
        place(p, slot, name)
        place(p, slot + 1, succ)

    # ---- fill the rest ----------------------------------------------------
    need = NPAGES * PER_PAGE - sum(1 for p in pages.values() for v in p if v is not None)
    rest = [n for n in filler_pool if n not in used]
    assert len(rest) >= need, f"only {len(rest)} filler names for {need} slots"
    chosen = rest[:need]
    it = iter(chosen)
    for p in range(1, NPAGES + 1):
        for i in range(PER_PAGE):
            if pages[p][i] is None:
                pages[p][i] = next(it)

    page_to_chapter = {p: c for c, ps in CH_PAGES.items() for p in ps}
    words = []
    for p in range(1, NPAGES + 1):
        for idx, w in enumerate(pages[p]):
            words.append({"page": p, "word_idx": idx, "kind": w,
                          "chapter": page_to_chapter[p]})

    counts = {}
    for w in words:
        counts[w["kind"]] = counts.get(w["kind"], 0) + 1
    dupes = {k: v for k, v in counts.items() if v > 1}
    assert not dupes, f"every name must be written exactly once, got {dupes}"
    assert len(counts) == NPAGES * PER_PAGE, f"cast is {len(counts)}, expected 1000"
    assert not (set(counts) & withheld), "a withheld name reached the cast"

    # No chapter title may contain a name from the cast (see CHAPTERS).
    cast_lower = {k.lower() for k in counts}
    for _, title in CHAPTERS:
        clash = [w for w in title.split() if w.lower() in cast_lower]
        assert not clash, f"chapter title {title!r} contains cast name(s) {clash}"

    corpus = {
        "title": "The Case and The Clue",
        "seed": SEED, "n_pages": NPAGES, "per_page_target": PER_PAGE,
        "chapters": [{"id": c, "title": t,
                      "startPage": CH_PAGES[c][0], "endPage": CH_PAGES[c][-1]}
                     for c, t in CHAPTERS],
        "killer": KILLER,
        "killer_location": {"kind": KILLER, "page": FINALIST_PAGE[KILLER],
                            "word_idx": slots[KILLER]},
        "decoys": dict(DECOY_FAILS),
        "words": words,
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    io.open(OUT, "w", encoding="utf-8").write(json.dumps(corpus, ensure_ascii=False))

    print(f"Wrote {OUT}")
    print(f"  cast:     {len(counts)} names over {NPAGES} pages "
          f"({len(words)} entries, {PER_PAGE}/page)")
    print(f"  pool:     {len(pool)} usable names, {len(passers)} pass the 4 name clues, "
          f"{len(withheld)} withheld")
    print(f"  killer:   {KILLER} on page {FINALIST_PAGE[KILLER]} "
          f"(before {neighbours[KILLER][0]!r}, after {neighbours[KILLER][1]!r})")
    for d, f in DECOY_FAILS.items():
        print(f"  decoy:    {d:8s} page {FINALIST_PAGE[d]:2d}  "
              f"before {neighbours[d][0]:10s} after {neighbours[d][1]:10s}  fails {f}")


if __name__ == "__main__":
    main()
