#!/usr/bin/env python3
"""THE SEAM: corpus.json + front-matter/*.json + back-matter/*.json + clues.json -> app book.json.

Mirrors pipelines/the-killer-isnt-the-koala-3/export_book_json.py — see Book One's
docstring for the shared mechanics (manifest-driven page assembly, compact grid encoding,
image inlining). THREE things differ here, all deliberate:

1. NAMES ARE NOT TITLECASED, same as Book Three. data/names-corpus-common-10000.json is
   already correctly capitalised, and Book Two's titlecase() would corrupt anything
   irregular. First names are emitted verbatim.

2. ALL SEVEN CLUES FIT ON ONE PAGE, so clue_pages() returns a single page with two
   subheadings rather than Book Three's two-page split.

3. THE ART IS OPTIONAL AT BUILD TIME. The cover and reveal are supplied by the author and
   may not be in the tree yet; a missing one warns and is skipped rather than crashing, so
   the pipeline can be exercised end to end before the art lands. Check the warnings
   before deploying — a demo shipped without its cover looks broken.
"""
import base64
import io
import json
import os
import re
import sys
import unicodedata

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
CORPUS = os.path.join(ROOT, "data", "the-case-and-the-clue", "corpus.json")
MANIFEST = os.path.join(HERE, "front-matter.manifest.json")
FM_DIR = os.path.join(HERE, "front-matter")
BM_DIR = os.path.join(HERE, "back-matter")
SHARED_DIR = os.path.join(ROOT, "pipelines", "_shared", "front-matter")
CLUES = os.path.join(HERE, "clues.json")
SOLVE_SCREEN = os.path.join(BM_DIR, "solve-screen.json")
ASSETS_DIR = os.path.join(HERE, "assets")
# Neutral filename ON PURPOSE. Book Two shipped a cover file named after its answer, which leaks its
# answer in the image URL to anyone who looks. Never name these after the killer.
REVEAL = os.path.join(ASSETS_DIR, "demo-reveal.png")
# The sign-off logo under the afterword's signature line. Optional and independent of
# the signature text: if it never arrives, the line still renders on its own.
SIGNATURE = os.path.join(ASSETS_DIR, "demo-signature.png")
OUT = os.path.join(ROOT, "public", "content", "the-case-and-the-clue.book.json")

BOOK_ID = "the-case-and-the-clue"
BOOK_TITLE = "The Case and The Clue"
SHOP_URL = "https://www.etsy.com/shop/CaseAndClue"

ROMAN = ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x"]
BACK_ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"]

MAX_INLINE_BYTES = 1_500_000
MAX_SIGNATURE_BYTES = 120_000   # the sign-off logo renders at 7rem; it needs no more

WARNINGS = []


def warn(msg):
    WARNINGS.append(msg)
    print(f"  WARNING: {msg}")


def load(path):
    return json.load(io.open(path, encoding="utf-8"))


def image_data_uri(path, mime="image/jpeg"):
    raw = io.open(path, "rb").read()
    return f"data:{mime};base64,{base64.b64encode(raw).decode('ascii')}"


def make_id(name, used):
    ascii_ = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode().lower()
    base = "s-" + re.sub(r"[^a-z0-9]+", "-", ascii_).strip("-")
    cand, n = base, 2
    while cand in used:
        cand = f"{base}-{n}"
        n += 1
    used.add(cand)
    return cand


def clue_pages(clues_doc):
    """Build the clue page from clues.json. Returns page dicts WITHOUT pageNumber/label —
    assemble_pages() assigns those from manifest order.

    Seven clues fit on one page. The two subheadings mark where the set itself divides:
    1-4 are facts about the killer's NAME, 5-7 are facts about where the name sits in the
    guestbook."""
    clues = clues_doc["clues"]

    def render(items):
        blocks = []
        for c in items:
            blocks.append({"id": f"clue-{c['n']}", "type": "clue-callout",
                           "text": f"{c['n']}.  {c['text']}"})
            if c.get("note"):
                blocks.append({"id": f"clue-{c['n']}-note", "type": "paragraph",
                               "runs": [{"type": "emphasis", "text": c["note"]}]})
        return blocks

    page = {"tocTitle": "The Clues", "blocks":
            [{"id": "clues-h", "type": "heading", "text": "THE CLUES"},
             {"id": "clues-lead", "type": "paragraph",
              "text": "Seven things we have worked out. Not one of them asks for your "
                      "trust — every single one can be checked against the guestbook "
                      "yourself, and nothing here needs looking up elsewhere. Apply them "
                      "in any order you like; the answer comes out the same."},
             {"id": "clues-sub-a", "type": "heading", "text": "THE NAME ITSELF"}]
            + render([c for c in clues if c["n"] <= 4])
            + [{"id": "clues-sub-b", "type": "heading", "text": "WHERE IT SITS IN THE BOOK"}]
            + render([c for c in clues if c["n"] >= 5])
            + [{"id": "clues-div", "type": "divider"},
               {"id": "clues-close", "type": "epigraph",
                "text": "Seven clues, and a thousand names. One of them did it."}]}
    return [page]


def solution_page(explanation):
    return {"tocTitle": "The Solution", "blocks": [
        {"id": "sol-h", "type": "heading", "text": "THE SOLUTION"},
        {"id": "sol-warn", "type": "epigraph", "text": "Spoiler. Do not read until you have an answer."},
        {"id": "sol-body", "type": "paragraph", "text": explanation},
        {"id": "sol-orn", "type": "ornament"}]}


def qr_svg_markup(url):
    try:
        import qrcode
        import qrcode.image.svg
    except ImportError:
        raise SystemExit(
            "qr_svg_markup: the 'qrcode' package is required to build this title's shop "
            "page. Install it with: pip install qrcode"
        )
    qr = qrcode.QRCode(border=2, box_size=10)
    qr.add_data(url)
    qr.make(fit=True)
    img = qr.make_image(image_factory=qrcode.image.svg.SvgPathImage)
    buf = io.BytesIO()
    img.save(buf)
    svg = buf.getvalue().decode("utf-8")
    svg = re.sub(r'\swidth="[\d.]+mm"', "", svg)
    svg = re.sub(r'\sheight="[\d.]+mm"', "", svg)
    svg = svg.replace("<path", '<rect x="0" y="0" width="100%" height="100%" fill="#ffffff"/><path', 1)
    return svg


def shop_page(shop_url):
    """The reason this title exists. Rendered as a QR code AND a real clickable link —
    PageView renders `link` blocks as <a target="_blank" rel="noopener noreferrer">, so a
    reader on a phone taps through and a reader with a printout scans."""
    return {"tocTitle": "More Titles From Case & Clue", "blocks": [
        {"id": "shop-h", "type": "heading", "text": "MORE TITLES FROM CASE & CLUE"},
        {"id": "shop-1", "type": "paragraph",
         "text": "That was the short version. The full-length cases run to hundreds of "
                 "suspects and eighteen clues apiece, with a story running underneath "
                 "them. Scan the code below or tap the link to see them all."},
        {"id": "shop-qr", "type": "svg", "markup": qr_svg_markup(shop_url)},
        {"id": "shop-link", "type": "link", "href": shop_url, "text": shop_url},
        {"id": "shop-orn", "type": "ornament"}]}


def resolve_entries(entries, page_dir, clues_doc, ctx):
    out = []
    for entry in entries:
        if "file" in entry:
            out.append(load(os.path.join(page_dir, entry["file"])))
        elif "shared" in entry:
            out.append(load(os.path.join(SHARED_DIR, entry["shared"])))
        elif entry.get("generated") == "clues":
            out.extend(clue_pages(clues_doc))
        elif entry.get("generated") == "solution":
            out.append(solution_page(ctx["explanation"]))
        elif entry.get("generated") == "shop":
            out.append(shop_page(ctx["shop_url"]))
        else:
            raise ValueError(f"unknown manifest entry: {entry}")
    return out


def inline_images(pages):
    public = os.path.join(ROOT, "public")
    mime_map = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
                ".webp": "image/webp", ".gif": "image/gif"}
    for page in pages:
        for block in page.get("blocks", []):
            src = block.get("src", "")
            if src.startswith("/") and not src.startswith("data:"):
                path = os.path.join(public, src.lstrip("/"))
                ext = os.path.splitext(path)[1].lower()
                mime = mime_map.get(ext, "image/png")
                if not os.path.exists(path):
                    warn(f"cover image not found, left as a URL: {src} — the author "
                         f"supplies this; drop it at public{src} and re-export")
                    continue
                size = os.path.getsize(path)
                if size > MAX_INLINE_BYTES:
                    warn(f"{src} is {size/1e6:.1f}MB inlined as base64 — over the "
                         f"{MAX_INLINE_BYTES/1e6:.1f}MB safe limit. Large data URIs fail "
                         f"to render on memory-constrained Android/iOS. Downscale and "
                         f"re-encode it (1600px wide JPEG is plenty).")
                block["src"] = image_data_uri(path, mime)


def assemble_pages(clues_doc, ctx):
    manifest = load(MANIFEST)

    front_raw = resolve_entries(manifest.get("pages", []), FM_DIR, clues_doc, ctx)
    n = len(front_raw)
    front = []
    for i, pg in enumerate(front_raw):
        page = {"pageNumber": -(n - i), "label": ROMAN[i]}
        for key in ("layout", "tocTitle"):
            if key in pg:
                page[key] = pg[key]
        page["blocks"] = pg["blocks"]
        front.append(page)

    back_raw = resolve_entries(manifest.get("back", []), BM_DIR, clues_doc, ctx)
    back = []
    for i, pg in enumerate(back_raw):
        page = {"pageNumber": 9000 + i, "label": BACK_ROMAN[i]}
        for key in ("layout", "tocTitle"):
            if key in pg:
                page[key] = pg[key]
        page["blocks"] = pg["blocks"]
        back.append(page)

    return front, back


def main():
    corpus = load(CORPUS)
    clues_doc = load(CLUES)
    answer_key_text = load(SOLVE_SCREEN)["answerKey"]

    words = corpus["words"]
    killer_name = corpus["killer"]
    kp = corpus["killer_location"]["page"]
    assert killer_name == clues_doc["killer"], "corpus and clues.json disagree on the killer"

    # --- suspects: every distinct name, deterministic order ---
    # Names are used VERBATIM. Do NOT titlecase — see the module docstring.
    distinct = sorted({w["kind"] for w in words}, key=str.lower)
    used, suspects, index_of = set(), [], {}
    for name in distinct:
        sid = make_id(name, used)
        index_of[name] = len(suspects)
        suspects.append({"id": sid, "name": name})
    id_of = {name: suspects[index_of[name]]["id"] for name in distinct}

    # --- chapters straight from the corpus definition ---
    chapters = [{"id": c["id"], "title": c["title"], "startPage": c["startPage"],
                 "endPage": c["endPage"], "order": i}
                for i, c in enumerate(corpus["chapters"])]
    chapter_of_page = {p: c["id"] for c in corpus["chapters"]
                       for p in range(c["startPage"], c["endPage"] + 1)}
    opener = {c["startPage"]: c["title"] for c in corpus["chapters"]}

    # --- pages: front matter + body grid + back matter (all from manifest order) ---
    front_pages, back_pages = assemble_pages(
        clues_doc, {"explanation": answer_key_text["explanation"], "shop_url": SHOP_URL}
    )
    pages = list(front_pages)

    by_page = {}
    for w in words:
        by_page.setdefault(w["page"], []).append(w)
    for pg in by_page.values():
        pg.sort(key=lambda w: w["word_idx"])
    for pno in sorted(by_page):
        blocks = []
        if pno in opener:
            blocks.append({"id": f"p{pno}-heading", "type": "heading",
                           "text": opener[pno].upper()})
        blocks.append({"id": f"p{pno}-grid", "type": "suspect-grid",
                       "words": [index_of[w["kind"]] for w in by_page[pno]]})
        pages.append({"pageNumber": pno, "chapterId": chapter_of_page[pno], "blocks": blocks})

    pages.extend(back_pages)
    pages.sort(key=lambda p: p["pageNumber"])
    inline_images(pages)

    # --- clues array (drives the floating clue drawer + exclusion-region UI) ---
    #
    # NO CLUE GETS `affects` POPULATED, same as Book Three.
    #
    # Clue 5 (even-numbered page) is the one clue here that maps to real regions, and it
    # is tempting to publish them so the exclusion UI can wash out the five odd pages on a
    # tap. It is left empty anyway: applying that clue by hand takes one action per page
    # and IS the demonstration of the exclusion layer. Handing the reader a pre-wired
    # region would show off the feature by removing the only reason to use it. The other
    # six clues are per-name facts (spelling, immediate neighbours) and are not regions at
    # all.
    clues = []
    for c in clues_doc["clues"]:
        clues.append({"id": f"c{c['n']}", "order": c["n"] - 1, "type": "deduction",
                      "text": c["text"], "eliminates": True,
                      "affects": {"suspectIds": [], "chapterIds": [], "pageRange": None}})

    killer_id = id_of[killer_name]
    answer_key = dict(answer_key_text)
    answer_key.update({
        "killerSuspectId": killer_id,
        "revealPage": kp,
    })
    # Either extension: make_reveal_asset.py keeps whichever of palette-PNG / JPEG came
    # out smaller for the supplied art, and deletes the loser.
    reveal = next((p for p in (REVEAL, os.path.splitext(REVEAL)[0] + ".jpg")
                   if os.path.exists(p)), None)
    if reveal:
        size = os.path.getsize(reveal)
        if size > MAX_INLINE_BYTES:
            warn(f"{os.path.basename(reveal)} is {size/1e6:.1f}MB — over the "
                 f"{MAX_INLINE_BYTES/1e6:.1f}MB safe limit for a base64-inlined image. "
                 f"Run make_reveal_asset.py to downscale it.")
        mime = "image/png" if reveal.lower().endswith(".png") else "image/jpeg"
        answer_key["revealImage"] = image_data_uri(reveal, mime)
    else:
        warn(f"reveal image not found at {REVEAL} (or .jpg) — the solve screen will have "
             f"no picture. The author supplies this; drop it there and re-export.")

    # The sign-off logo. PNG by default so a transparent mark sits on the panel
    # background instead of a white box; a JPEG is accepted too, for a logo that has no
    # transparency to preserve. Guarded far tighter than the reveal because it renders at
    # 7rem — anything bigger than MAX_SIGNATURE_BYTES is wasted bytes in every download.
    sig = next((p for p in (SIGNATURE, os.path.splitext(SIGNATURE)[0] + ".jpg")
                if os.path.exists(p)), None)
    if sig:
        size = os.path.getsize(sig)
        if size > MAX_SIGNATURE_BYTES:
            warn(f"{os.path.basename(sig)} is {size/1024:.0f} KB — over the "
                 f"{MAX_SIGNATURE_BYTES/1024:.0f} KB budget for a mark rendered at 7rem. "
                 f"Run make_signature_asset.py to downscale it.")
        mime = "image/png" if sig.lower().endswith(".png") else "image/jpeg"
        answer_key["signatureImage"] = image_data_uri(sig, mime)
    else:
        warn(f"sign-off logo not found at {SIGNATURE} (or .jpg) — the signature line "
             f"will render on its own, without the logo. The author supplies this.")

    book = {
        "schemaVersion": "1.0",
        "id": BOOK_ID,
        "title": BOOK_TITLE,
        "meta": {
            "series": "Case & Clue",
            "author": "Case & Clue",
            "subtitle": "A free sample of a Case & Clue interactive detective puzzle book",
            "suspects": len(suspects),
            "clueCount": len(clues),
            "totalOccurrences": len(words),
            "generatedFrom": f"{BOOK_ID} corpus.json (deterministic, seed {corpus['seed']})",
        },
        # All four features on. The whole point of this title is to show the app off.
        "features": {"pageJump": False, "exclusions": True, "notes": True, "solveCheck": True},
        "chapters": chapters,
        "pages": pages,
        "suspects": suspects,
        "clues": clues,
        "answerKey": answer_key,
    }

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    io.open(OUT, "w", encoding="utf-8").write(
        json.dumps(book, ensure_ascii=False, separators=(",", ":")))

    front_count = sum(1 for p in pages if p["pageNumber"] <= 0)
    back_count = sum(1 for p in pages if p["pageNumber"] >= 9000)
    size = os.path.getsize(OUT)
    print(f"Wrote {OUT}")
    print(f"  suspects:     {len(suspects):,}")
    print(f"  chapters:     {len(chapters)}")
    print(f"  front matter: {front_count} pages")
    print(f"  body pages:   {len(pages) - front_count - back_count}")
    print(f"  back matter:  {back_count} pages")
    print(f"  clues:        {len(clues)}")
    print(f"  entries:      {len(words):,}")
    print(f"  killer:       {killer_name} -> {killer_id}, page {kp}")
    print(f"  size:         {size / 1e6:.2f} MB")

    assert killer_id in {s["id"] for s in suspects}
    # The answer must never be leaked by the front matter.
    prose = json.dumps([p for p in pages if p["pageNumber"] <= 0], ensure_ascii=False)
    assert killer_name.lower() not in prose.lower(), \
        f"'{killer_name}' appears in the FRONT MATTER — that spoils the puzzle"
    print(f"  spoiler check: '{killer_name}' absent from all front matter")

    if WARNINGS:
        print(f"\n  {len(WARNINGS)} WARNING(S) above — resolve before deploying.")


if __name__ == "__main__":
    main()
