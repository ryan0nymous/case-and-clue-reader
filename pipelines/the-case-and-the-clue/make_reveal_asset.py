#!/usr/bin/env python3
"""Derive the web reveal-image asset (assets/demo-reveal.jpg) from the full-resolution art
(assets/demo-reveal-src.*).

Mirrors pipelines/the-killer-isnt-the-koala-3/make_reveal_asset.py. The reveal image is
inlined into book.json as a base64 data URI (answerKey.revealImage), so its file size lands
directly in the single-file .html a reader downloads, and oversized images have been
observed to silently fail to decode on memory-limited Android devices. Book Two's supplied
source was 5460x3072, 15.5MB — about 20.7MB as base64, over 10x the 1.5MB MAX_INLINE_BYTES
guard in export_book_json.py. Compressing first is not optional.

This matters MORE for the demo than for the paid titles: it is a link people are asked to
open on a phone, off a social post, with no reason to be patient. Keep the whole download
small.

SIZING — AND BOOKS ONE TO THREE GET THIS WRONG. Their versions of this script use
TARGET_W = 1600, justified by "the reading column caps at 605 CSS px". That is the wrong
element: the reveal is not in the reading column, it is `.solve__reveal-image`, which is
capped at `max-width: 16rem` = 256 CSS px. 1600px is therefore SIX TIMES oversized in every
one of those titles, and every wasted byte is base64-inlined into the download. 800px here
is a comfortable 3x for the densest displays. (Worth fixing in the paid titles too, but not
from this pipeline — they would each need re-exporting and redeploying.)

PALETTE PNG, NOT JPEG, and that is measured rather than assumed — same finding as
make_signature_asset.py. The supplied reveal is black line art on white, which is the
worst case for JPEG: ringing artefacts smear along every one of those hard black
contours. At 800px a 32-colour palette PNG came out at 51 KB against JPEG q90's 74 KB,
with an RMS error of 0.52/255 — visually identical to the full-colour resize. The script
still tries both and keeps whichever is smaller, so a future photographic reveal would
correctly land on JPEG; export_book_json.py resolves either extension.

Keep the -src file: it is the untouched original and is never shipped.

NAMING: deliberately "demo-", never the killer's name — see make_cover_asset.py.
"""
import os

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SRC_CANDIDATES = [os.path.join(HERE, "assets", f"demo-reveal-src{ext}")
                  for ext in (".png", ".jpg", ".jpeg", ".webp")]
OUT_PNG = os.path.join(HERE, "assets", "demo-reveal.png")
OUT_JPG = os.path.join(HERE, "assets", "demo-reveal.jpg")

TARGET_W = 800                # 3x the 16rem (256 CSS px) the solve screen renders it at
QUALITY = 90
PALETTE_COLORS = 32           # measured: rms 0.52 on this line art, ~51 KB at 800px
MAX_INLINE_BYTES = 1_500_000  # the guard export_book_json.py enforces


def resolve_src():
    found = [p for p in SRC_CANDIDATES if os.path.exists(p)]
    if not found:
        raise SystemExit(
            "No reveal art found. Drop the full-resolution reveal image at one of:\n  "
            + "\n  ".join(SRC_CANDIDATES)
        )
    if len(found) > 1:
        raise SystemExit(
            "Ambiguous reveal source — more than one of these exists, so it is not clear "
            "which is current:\n  " + "\n  ".join(found) + "\nRemove all but one."
        )
    return found[0]


def main():
    src = resolve_src()
    os.makedirs(os.path.dirname(OUT_PNG), exist_ok=True)

    im = Image.open(src)
    src_size, src_bytes = im.size, os.path.getsize(src)

    # Flattened onto white rather than kept transparent: the solve panel is light in one
    # theme and dark in the other, and line art drawn in black would vanish on the dark
    # one. A white card with a rounded corner reads deliberately in both.
    if im.mode in ("RGBA", "LA", "P"):
        im = im.convert("RGBA")
        flat = Image.new("RGB", im.size, (255, 255, 255))
        flat.paste(im, mask=im.split()[-1])
        im = flat
    else:
        im = im.convert("RGB")

    if im.width > TARGET_W:
        im = im.resize((TARGET_W, round(im.height * TARGET_W / im.width)), Image.LANCZOS)

    # Try both and keep whichever is smaller — see the module docstring for the
    # measurements behind this.
    im.quantize(colors=PALETTE_COLORS, method=Image.MEDIANCUT).save(
        OUT_PNG, "PNG", optimize=True)
    im.save(OUT_JPG, "JPEG", quality=QUALITY, optimize=True, progressive=True)
    png_bytes, jpg_bytes = os.path.getsize(OUT_PNG), os.path.getsize(OUT_JPG)
    out = OUT_PNG if png_bytes <= jpg_bytes else OUT_JPG
    print(f"palette PNG {png_bytes:,} vs JPEG {jpg_bytes:,} -> keeping {os.path.basename(out)}")

    # Exactly one output may exist, or the exporter's PNG-first lookup could silently
    # prefer a stale file over the one just written.
    for stale in (OUT_PNG, OUT_JPG):
        if stale != out and os.path.exists(stale):
            os.remove(stale)

    out_bytes = os.path.getsize(out)
    b64 = out_bytes * 4 / 3
    print(f"src {os.path.basename(src)}  {src_size[0]}x{src_size[1]}  {src_bytes:,} bytes")
    print(f"out {os.path.basename(out)}  {im.width}x{im.height}  {out_bytes:,} bytes "
          f"({out_bytes / 1024:.0f} KB, ~{b64 / 1024:.0f} KB as base64)")
    print(f"reduction: {src_bytes / out_bytes:.1f}x")
    if b64 > MAX_INLINE_BYTES:
        print(f"WARNING: {b64/1024:.0f} KB as base64 exceeds the "
              f"{MAX_INLINE_BYTES/1024:.0f} KB inline guard — lower QUALITY or TARGET_W.")
    else:
        print(f"within the {MAX_INLINE_BYTES/1024:.0f} KB inline guard")


if __name__ == "__main__":
    main()
