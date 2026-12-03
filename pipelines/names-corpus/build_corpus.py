"""
Builds the shared first-names corpus used to seed future (non-pilot) books.

Source: OpenGenderTracking/globalnamedata (MIT code / CC-BY 3.0 data), a
GitHub-hosted compilation of US Social Security Administration (public domain)
and UK ONS + NISRA + Scotland GRO (Open Government License) birth-name
records, already deduplicated to one row per unique spelling.
https://github.com/OpenGenderTracking/globalnamedata

Output: data/names-corpus.json — a flat, sorted, deduplicated JSON array of
plain name strings. No gender/frequency/origin metadata by design; each
future book's own generator picks a random sample via pick_names.py.

Names can be reused freely across books (no cross-book uniqueness ledger) —
only within a single book does a caller need to avoid picking the same name
twice, which pick_names.py handles via its own `count` sampling.

Usage: python build_corpus.py
"""
import csv
import io
import json
import os
import re
import urllib.request

SOURCES = {
    "us": "https://raw.githubusercontent.com/OpenGenderTracking/globalnamedata/master/assets/usprocessed.csv",
    "uk": "https://raw.githubusercontent.com/OpenGenderTracking/globalnamedata/master/assets/ukprocessed.csv",
}

OUT_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "data")
OUT_FILE = os.path.join(OUT_DIR, "names-corpus.json")

# Reject anything that isn't a plausible name spelling: letters (incl. accented),
# optional internal hyphen/apostrophe/space, length >= 2. Drops artifacts like
# single letters ("A"), initials ("A.j."), and encoding noise.
NAME_RE = re.compile(r"^[A-Za-z][A-Za-z' -]{1,}[A-Za-z]$")


def fetch_csv(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=60) as resp:
        return resp.read().decode("utf-8")


def extract_names(csv_text):
    reader = csv.DictReader(io.StringIO(csv_text))
    names = set()
    for row in reader:
        name = row.get("Name", "").strip()
        if NAME_RE.match(name):
            names.add(name)
    return names


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    all_names = set()

    for label, url in SOURCES.items():
        print(f"Fetching {label} names from {url} ...")
        csv_text = fetch_csv(url)
        names = extract_names(csv_text)
        print(f"  {len(names)} unique valid names")
        all_names |= names

    # Case-insensitive dedupe: keep the first-seen casing per lowercase key,
    # preferring Title Case if both a Title Case and other-case variant exist.
    by_lower = {}
    for name in all_names:
        key = name.lower()
        existing = by_lower.get(key)
        if existing is None or (name.istitle() and not existing.istitle()):
            by_lower[key] = name

    final_names = sorted(by_lower.values())

    with open(OUT_FILE, "w", encoding="utf-8") as f:
        json.dump(final_names, f, ensure_ascii=False, indent=None)

    print(f"Wrote {len(final_names)} unique names to {OUT_FILE}")


if __name__ == "__main__":
    main()
