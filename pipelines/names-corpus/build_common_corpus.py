"""
Builds a smaller "common names" sub-corpus, chunked off the same US+UK source
data as build_corpus.py, for books that want a plain/everyday-English feel
instead of drawing from the full 105k-name pool.

Selection method: rank names by total recorded birth count (US + UK combined)
and keep the top N. This surfaces classic, everyday English/Anglo-American
names because that's what dominates the volume of US/UK birth records --
it's a frequency filter, not a hand-classification of names by origin, and
the output (like the full corpus) is a bare array of strings with no
metadata attached.

Usage: python build_common_corpus.py [--top N]
Default --top is 10000 -> data/names-corpus-common-10000.json
"""
import argparse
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

NAME_RE = re.compile(r"^[A-Za-z][A-Za-z' -]{1,}[A-Za-z]$")


def fetch_csv(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=60) as resp:
        return resp.read().decode("utf-8")


def extract_counts(csv_text):
    reader = csv.DictReader(io.StringIO(csv_text))
    counts = {}
    for row in reader:
        name = row.get("Name", "").strip()
        if not NAME_RE.match(name):
            continue
        try:
            total = int(row.get("count.male", 0) or 0) + int(row.get("count.female", 0) or 0)
        except ValueError:
            total = 0
        counts[name] = counts.get(name, 0) + total
    return counts


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--top", type=int, default=10000)
    args = parser.parse_args()

    os.makedirs(OUT_DIR, exist_ok=True)
    combined = {}

    for label, url in SOURCES.items():
        print(f"Fetching {label} names from {url} ...")
        csv_text = fetch_csv(url)
        counts = extract_counts(csv_text)
        print(f"  {len(counts)} unique valid names")
        for name, total in counts.items():
            key = name.lower()
            existing_name, existing_total = combined.get(key, (name, 0))
            preferred_name = name if (name.istitle() and not existing_name.istitle()) else existing_name
            combined[key] = (preferred_name, existing_total + total)

    ranked = sorted(combined.values(), key=lambda pair: pair[1], reverse=True)
    top_names = sorted(name for name, _ in ranked[: args.top])

    out_file = os.path.join(OUT_DIR, f"names-corpus-common-{args.top}.json")
    with open(out_file, "w", encoding="utf-8") as f:
        json.dump(top_names, f, ensure_ascii=False, indent=None)

    print(f"Wrote {len(top_names)} common names to {out_file}")


if __name__ == "__main__":
    main()
