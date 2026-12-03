#!/usr/bin/env python3
"""Derive the sign-off logo asset (assets/demo-signature.png) from the supplied art
(assets/demo-signature-src.*).

This is the brand mark closing the afterword, not artwork. The solve screen renders it at
10rem wide (~160 CSS px), so 480px covers a 3x display and anything larger is pure waste —
and it is base64-inlined into book.json like the reveal, so every byte lands in the file a
reader downloads.

PNG OUT, NOT JPEG, and that is measured rather than assumed. The supplied mark is flat
vector-style art — solid fills, hard letterform edges, a few soft drop shadows. JPEG puts
visible ringing along exactly those hard edges, and at 480px it is not even smaller: a
128-colour palette PNG came out at 33.6 KB against JPEG q90's 37.4 KB, with an RMS error of
1.56/255 against the full-colour resize (i.e. no visible banding in the shadows). So:

  * source has an alpha channel -> RGBA PNG, so a transparent mark sits on the panel
    background instead of in a white box;
  * otherwise -> palette PNG, falling back to JPEG only if the palette version is
    actually bigger, which is what would happen for a photographic mark.

export_book_json.py accepts either extension and picks the right MIME type.

Keep the -src file: it is the untouched original and is never shipped.
"""
import os

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SRC_CANDIDATES = [os.path.join(HERE, "assets", f"demo-signature-src{ext}")
                  for ext in (".png", ".jpg", ".jpeg", ".webp")]
OUT_PNG = os.path.join(HERE, "assets", "demo-signature.png")
OUT_JPG = os.path.join(HERE, "assets", "demo-signature.jpg")

TARGET_W = 480
QUALITY = 90
PALETTE_COLORS = 128            # measured: no visible banding, ~34 KB at 480px
MAX_SIGNATURE_BYTES = 120_000   # the budget export_book_json.py enforces


def resolve_src():
    found = [p for p in SRC_CANDIDATES if os.path.exists(p)]
    if not found:
        raise SystemExit(
            "No sign-off logo found. Drop the supplied logo at one of:\n  "
            + "\n  ".join(SRC_CANDIDATES)
        )
    if len(found) > 1:
        raise SystemExit(
            "Ambiguous logo source — more than one of these exists, so it is not clear "
            "which is current:\n  " + "\n  ".join(found) + "\nRemove all but one."
        )
    return found[0]


def main():
    src = resolve_src()
    im = Image.open(src)
    src_size, src_bytes = im.size, os.path.getsize(src)

    has_alpha = im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info)

    if has_alpha:
        im = im.convert("RGBA")
    else:
        im = im.convert("RGB")

    if im.width > TARGET_W:
        im = im.resize((TARGET_W, round(im.height * TARGET_W / im.width)), Image.LANCZOS)

    if has_alpha:
        out = OUT_PNG
        im.save(out, "PNG", optimize=True)
    else:
        # Try both and keep whichever is smaller. Flat vector-style marks win as a palette
        # PNG (crisper too — no JPEG ringing on the letterforms); a photographic mark
        # would win as JPEG. Measuring beats guessing from the file extension.
        im.quantize(colors=PALETTE_COLORS, method=Image.MEDIANCUT).save(
            OUT_PNG, "PNG", optimize=True)
        im.save(OUT_JPG, "JPEG", quality=QUALITY, optimize=True, progressive=True)
        png_bytes, jpg_bytes = os.path.getsize(OUT_PNG), os.path.getsize(OUT_JPG)
        out = OUT_PNG if png_bytes <= jpg_bytes else OUT_JPG
        print(f"palette PNG {png_bytes:,} vs JPEG {jpg_bytes:,} -> "
              f"keeping {os.path.basename(out)}")

    # Exactly one output may exist, or the exporter's PNG-first lookup could silently
    # prefer a stale file over the one just written.
    for stale in (OUT_PNG, OUT_JPG):
        if stale != out and os.path.exists(stale):
            os.remove(stale)

    out_bytes = os.path.getsize(out)
    print(f"src {os.path.basename(src)}  {src_size[0]}x{src_size[1]}  {src_bytes:,} bytes"
          f"  (alpha: {'yes' if has_alpha else 'no'})")
    print(f"out {os.path.basename(out)}  {im.width}x{im.height}  {out_bytes:,} bytes "
          f"({out_bytes / 1024:.0f} KB)")
    if out_bytes > MAX_SIGNATURE_BYTES:
        print(f"WARNING: over the {MAX_SIGNATURE_BYTES/1024:.0f} KB budget — lower "
              f"TARGET_W, or flatten the logo to fewer colours.")
    else:
        print(f"within the {MAX_SIGNATURE_BYTES/1024:.0f} KB budget")


if __name__ == "__main__":
    main()
