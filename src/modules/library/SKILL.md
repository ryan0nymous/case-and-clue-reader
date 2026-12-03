# Module: library

**Status:** built, but **currently BYPASSED (2026-07-20).** The app now ships as a
**standalone single book** that opens straight into the reader at its cover/title page
(`App.jsx` loads one `BOOK_PATH`, no shelf). The catalog UI is not routed to; only
`InstructionsScreen` is still used — rendered as a "How to Play" overlay from the
reader's contents (TOC) menu. Files are kept in the repo so a multi-book catalog can
be brought back by restoring the router in `App.jsx`.
Files: `loadCatalog.js`, `LibraryScreen.jsx`, `BookCard.jsx`, `InstructionsScreen.jsx`,
`library.css`, `index.js`.

## Responsibility

The app's front door: the **catalog / main menu** (shelf of titles), and the
**how-to-play** screen. Turns the app from a single hardcoded book into a switchable
library.

## Catalog manifest (`public/content/catalog.json`)

Lists every title with the DISPLAY metadata a card needs — title, author, `tier`
(`free` | `premium`), `blurb`, `accent` (cover tint), `stats`, and `path` to its
book.json. The library renders entirely from this; a book.json is fetched only when a
title is opened. Adding a title = a catalog entry + its book.json, no code.

## Screens & routing

Routing lives in `App.jsx` (three views): **library**, **reader**, **instructions**.

- `LibraryScreen` — free titles first (the funnel), then premium. Reads saved progress
  per book (`summarizeSession`, from persistence) so a card offers **Resume · N marked**
  instead of Start. Verified: mark two in the free book → Home → card shows Resume.
- `BookCard` — a typographic tile tinted with the book's `accent`; no cover art yet
  (add a `cover` image URL to the catalog entry + render it here when art exists).
- `InstructionsScreen` — authored how-to (app documentation, NOT fabricated puzzle
  content). Reuses reading typography.

## Per-book state isolation (important)

`App` mounts `<BookReader key={book.id} />`. The key means switching titles **remounts**
the reader, so every solve hook (history, marks, exclusions, clues) starts fresh — no
state can bleed between books. Persistence is keyed by book id, so each title keeps its
own saved session. Verified: free book has 2 marks, premium opens at 0.

~~Return to the library via the TOC's **‹ All books** item (`PageReader onHome`).~~
*(Superseded: in standalone mode the TOC's top item is **How to Play**
(`PageReader onOpenInstructions`) instead — there is no library to return to.)*

## Content note

The pilot (*The Killer Isn't Name*) is flagged **premium**. There is currently **no free
title** — a placeholder ("The Fairground Thief") was built to prove the catalog/switching
mechanics, then deliberately deleted by the author: it was too simple, and the author
wants to guide free-title creation directly (writing the clues themselves) rather than
have one generated as a stand-in. `LibraryScreen` already handles an empty free section
gracefully (guarded on `free.length > 0`), so the shelf just shows "Full cases" until a
real free title is added. Adding one is still just a catalog entry + its book.json.
