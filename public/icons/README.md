# App icons — real assets required before device install test

These PNGs are referenced by `index.html` (apple-touch-icon) and
`manifest.webmanifest`. They are **not yet generated** — produce them from the
chosen pilot title's existing cover artwork before the iOS "Add to Home Screen"
test (build sequence step 1 / step 9).

Required files (drop them in this folder):

| File                        | Size    | Used by                                  |
| --------------------------- | ------- | ---------------------------------------- |
| `apple-touch-icon-180.png`  | 180×180 | iOS home-screen icon (`<link>` in HTML)  |
| `icon-192.png`              | 192×192 | manifest (any)                           |
| `icon-512.png`              | 512×512 | manifest (any)                           |
| `icon-maskable-512.png`     | 512×512 | manifest (maskable, keep safe padding)   |

Notes for iOS 16.7.16:
- iOS uses the **`apple-touch-icon` `<link>`**, not the manifest `icons`, for the
  home-screen glyph. If `apple-touch-icon-180.png` is missing, iOS falls back to a
  screenshot of the page — so this file specifically must exist for a clean install.
- `apple-touch-icon` must be an opaque PNG with **no transparency** and **no rounded
  corners** (iOS rounds it for you).
- `favicon.svg` here is a temporary working placeholder only.
