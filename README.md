# Case & Clue Reader

An ebook-style reader for **find-the-killer logic puzzle books**. It reads like the paperback (page by page, same chapters, same suspect lists) and adds a solving layer on top: cross out, underline and highlight suspect names, pin clues so they float over every page, rule out whole chapters, keep notes, and undo or redo anything.

Each title ships as **one self-contained `.html` file**. A buyer opens it in whatever browser they already have, with no install, account or server. It works offline and back to Safari 16 on iOS.

### ▶ [Try the free demo](https://ryan0nymous.github.io/case-and-clue-reader/)

The demo is *The Case and The Clue*: 1,000 suspects over 10 pages and 7 clues. Find the one name that fits them all, then press **Solve** to check.

<p>
  <img src="docs/screenshots/cover.png" width="280" alt="Demo title page">
  <img src="docs/screenshots/reader.png" width="280" alt="A page of suspects with the reader toolbar">
</p>

The reader powers the paid titles in the [Case & Clue shop on Etsy](https://www.etsy.com/shop/CaseAndClue). Those books are not in this repo; only the free demo is.

## Features

- **Mark tools:** cross out, delete, underline, four highlight colours and erase, per occurrence, with drag-to-paint across many names.
- **Unified undo/redo:** one history stack covers marks, exclusions and word-search rings. A bulk action is one undo step.
- **Clue drawer and pinned clues** that stay on screen as you turn pages.
- **Exclusion regions:** wash out a page, a chapter or a range you've ruled out.
- **Notebook and coloured bookmarks** for pages you've found yourself.
- **Solve check** with a reveal screen and confetti, entirely client-side.
- **Resume where you left off:** marks, page and the full undo history are saved to IndexedDB.
- **Night and Paper themes**, optional sound effects and a music bed.
- **Word-search pages** with drag-to-ring in 8 directions (newer titles).

### Design rule: don't engineer away the puzzle

The reader's effort is the product, so some "obvious" conveniences are left out on purpose: there is no go-to-page box, no name search and no auto-counting. Chapter jumps and bookmarks on pages you already found are allowed, because they save bookkeeping without doing any deduction for you.

## How it's built

- **React 18 + Vite 5**, frontend only. No backend, accounts or sync.
- **Compatibility floor of Safari 16.6 / iOS 16.7**, checked on a real device. The Vite build target is pinned to `safari16`, and the CSS avoids nesting, popovers and View Transitions.
- **Modular:** each feature is its own module in [`src/modules/`](src/modules) with a `SKILL.md` spec describing its job and interface (mark-system, action-history, clue-overlay, exclusion-regions, persistence, page-reader, solve-check and more).
- **Data-driven titles:** a book is one JSON file that follows [`book.schema.json`](src/modules/content-schema/book.schema.json). Per-title behaviour comes from the book's `features` block, so no title needs its own app code.
- **Compact page encoding:** grid pages store indices into the suspect list instead of spelled-out runs, which shrinks a 200-page, 87,000-name book from about 24 MB to 0.3 MB.
- **Single-file build:** [`scripts/build-single-file.mjs`](scripts/build-single-file.mjs) inlines the JS, CSS and book JSON into one HTML file.

### Generating a title

Books are generated, not typed in. [`pipelines/the-case-and-the-clue/`](pipelines/the-case-and-the-clue) is the demo's pipeline:

1. `01_generate_corpus.py` places names from a corpus of 105,000 real first names built from US and UK birth records ([`pipelines/names-corpus/`](pipelines/names-corpus)) across the pages with a seeded RNG.
2. `02_solve.py` re-solves the clue chain from scratch and checks there is **exactly one** answer.
3. `export_book_json.py` turns the corpus, clues and front matter into `public/content/the-case-and-the-clue.book.json`.

## Run it locally

Requires Node 18+.

```bash
npm install
npm run dev                                   # dev server at http://localhost:5173
npm run validate:book                         # check the demo book against the schema
npm run test:history                          # undo/redo reducer tests
npm run build:single -- the-case-and-the-clue # -> "dist/The Case and The Clue.html"
```

The demo on GitHub Pages is built and deployed by [`.github/workflows/pages.yml`](.github/workflows/pages.yml) on every push to `main`.

## License

© 2026 Ryan Onymous. All rights reserved. The code is public so you can read it and try the demo, but it is not open source. See [LICENSE](LICENSE).
