#!/usr/bin/env python3
"""Derive the web cover asset (public/demo-cover.jpg) from the full-resolution art
(public/demo-cover-src.*). Mirrors pipelines/the-killer-isnt-the-koala-3/make_cover_asset.py
— see Book One's version for the full sizing/format reasoning (605 CSS px max reading-column
width, 1600px covers every real device with headroom, JPEG q90 is visually-lossless for
photographic art and safe at the project's Safari 16.6 floor).

The original is kept as -src.* so this script never overwrites the art it is reading from.

Unlike the paid titles this accepts either a PNG or a JPEG source, because the demo art is
supplied ad hoc rather than through a settled hand-off; whichever of the two is present is
used, and it is an error for both to exist.

NAMING: deliberately "demo-", never the killer's name. Book Two's cover shipped as
a cover file named after its answer, which leaks that title's answer to anyone who reads the image URL on
the live site. The filename reaches the browser — keep it neutral.
"""
import os

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
SRC_CANDIDATES = [os.path.join(ROOT, "public", f"demo-cover-src{ext}")
                  for ext in (".png", ".jpg", ".jpeg", ".webp")]
OUT_PNG = os.path.join(ROOT, "public", "demo-cover.png")
OUT_JPG = os.path.join(ROOT, "public", "demo-cover.jpg")

TARGET_W = 1600
QUALITY = 90
PALETTE_COLORS = 128   # measured: rms 1.35 on this flat art, and smaller than JPEG


def resolve_src():
    found = [p for p in SRC_CANDIDATES if os.path.exists(p)]
    if not found:
        raise SystemExit(
            "No cover art found. Drop the full-resolution cover at one of:\n  "
            + "\n  ".join(SRC_CANDIDATES)
        )
    if len(found) > 1:
        raise SystemExit(
            "Ambiguous cover source — more than one of these exists, so it is not clear "
            "which is current:\n  " + "\n  ".join(found) + "\nRemove all but one."
        )
    return found[0]


def main():
    src = resolve_src()
    im = Image.open(src)
    src_size, src_bytes = im.size, os.path.getsize(src)

    if im.mode in ("RGBA", "LA", "P"):
        im = im.convert("RGBA")
        flat = Image.new("RGB", im.size, (255, 255, 255))
        flat.paste(im, mask=im.split()[-1])
        im = flat
    else:
        im = im.convert("RGB")

    if im.width > TARGET_W:
        im = im.resize((TARGET_W, round(im.height * TARGET_W / im.width)), Image.LANCZOS)

    # Try both and keep whichever is smaller — see the module docstring.
    im.quantize(colors=PALETTE_COLORS, method=Image.MEDIANCUT).save(
        OUT_PNG, "PNG", optimize=True)
    im.save(OUT_JPG, "JPEG", quality=QUALITY, optimize=True, progressive=True)
    png_bytes, jpg_bytes = os.path.getsize(OUT_PNG), os.path.getsize(OUT_JPG)
    out = OUT_PNG if png_bytes <= jpg_bytes else OUT_JPG
    print(f"palette PNG {png_bytes:,} vs JPEG {jpg_bytes:,} -> keeping {os.path.basename(out)}")

    # Exactly one output may exist: front-matter/title.json names the cover by extension,
    # so a stale sibling left behind would be a second, wrong candidate for a reader to hit.
    for stale in (OUT_PNG, OUT_JPG):
        if stale != out and os.path.exists(stale):
            os.remove(stale)

    out_bytes = os.path.getsize(out)
    print(f"src {os.path.basename(src)}  {src_size[0]}x{src_size[1]}  {src_bytes:,} bytes")
    print(f"out {os.path.basename(out)}  {im.width}x{im.height}  {out_bytes:,} bytes "
          f"({out_bytes / 1024:.0f} KB)")
    print(f"reduction: {src_bytes / out_bytes:.1f}x")
    print(f"\nfront-matter/title.json must point at /{os.path.basename(out)}")


if __name__ == "__main__":
    main()
