# Module: notes  (working name "Notebook") — BUILT

**Status:** built and browser-verified (2026-07-21): flag/recolor/toggle-off a page,
return-to-bookmark navigation, on-page tab, scratchpad, full save/restore across reload,
in-panel undo of a deleted bookmark, and "Start over" wiping notes with explicit confirm
copy. Gated by `features.notes` (on for the pilot). **On-device iOS test still pending.**
Files: `bookmarkColors.js`, `useNotebook.js`, `NotebookButton.jsx`, `NotebookPanel.jsx`,
`PageBookmarkTab.jsx`, `notes.css`, `index.js`.

Mirrors **clue-overlay** (header button + positioned panel + a `use*` hook); its own
`BOOKMARK_COLORS`; persists inside the **persistence** session payload (`notebook` field,
PAYLOAD_VERSION 2).

## Responsibility

The digital version of how a reader solves the paperback with paper + sticky tabs. Two
complementary, reader-authored tools under one "Notebook" button:

1. **Page bookmarks** — coloured tabs on pages. Flag the page you're on a colour (a
   colour the reader gives their own meaning, like real sticky tabs — "blue = clue 3"),
   with an optional short label. A Bookmarks list shows every flagged page and lets you
   **return** to one. A small coloured tab shows on a bookmarked page while reading.
2. **Scratchpad** — one global free-text pad for general notes/ideas (the back-of-book
   scribble). Not tied to any page.
3. **Per-page notes** (added 2026-09) — free text **attached to a specific page**
   (`pageNotes` map, pageNumber→text, persisted like bookmarks). Edited in the panel's
   "Note for <page>" box; bookmarked pages that also carry a note show a 📝 marker, and
   noted-but-unbookmarked pages get a small jump list so they're still reachable. This is
   distinct from the global scratchpad — it's the "write a note on THIS page" ask.

Both gated per title by `features.notes` (default **off**), like `features.exclusions`
gates EXCLUDE. See `docs/PUBLISHING-TITLES.md`.

## Design-law: why bookmarks are allowed (read `CLAUDE.md` "Design law") — AUTHOR-APPROVED 2026-07-21

The law rejects **go-to-page / search** because the clue chain (28→118→123→93→88) must
be *found*, not skipped to. Bookmarks are different, and here's the precise line:

- You can only bookmark **the page you're currently on** — you had to navigate/find it
  yourself first. Returning to your own tab later doesn't hand you any deduction; it
  just saves re-finding a page you already found. This is the same reasoning that made
  the **chapter TOC** allowed (thumbing to a spot you could already reach is not a
  shortcut). A go-to-page box that finds a page *for* you stays rejected.
- Colours carry whatever meaning the **reader** assigns. The app never auto-flags pages
  and never auto-counts (e.g. no "these 4 pages contain X") — the sweep/counting is the
  puzzle. Bookmarks are bookkeeping (like the author-approved bulk-exclude), not
  deduction.

Author approved (2026-07-21) return-to-bookmarked-page on exactly this reasoning: a
bookmark only returns you to a page you already found yourself. A go-to-page/search box
stays rejected.

## Colours — DECIDED (freeform, own palette, 6 tabs)

Freeform palette: the reader assigns each colour its own meaning (like sticky tabs).
**Distinct from the highlight swatches** (author's call) — bookmark tabs are their own,
bolder colour language, and a couple more of them than highlighting's four. Six
saturated tab colours (highlights are soft pastel text-washes; these are solid flags,
so they read as clearly different even where a hue is nearby):

```
BOOKMARK_COLORS = [
  { id: 'red',     label: 'Red',     value: '#E5484D' },
  { id: 'orange',  label: 'Orange',  value: '#E8833A' },
  { id: 'teal',    label: 'Teal',    value: '#17B0A6' },
  { id: 'indigo',  label: 'Indigo',  value: '#4C6EF5' },
  { id: 'violet',  label: 'Violet',  value: '#9256E8' },
  { id: 'magenta', label: 'Magenta', value: '#D6409F' },
]
```

Lives in the notes module (its own constant), NOT shared with `HIGHLIGHT_COLORS`.

## Data models (both live in the session payload)

```
Bookmark  { id, pageNumber, pageLabel, color, label?, createdAt }
Scratchpad{ text }                       // one per book
```

Scope is global to the book (the reasoning is cross-page). Bookmarks are keyed by
`pageNumber`; toggling on an already-bookmarked page removes it (or re-colours it).

## Undo behaviour — DECIDED

Notes/bookmarks do **NOT** go through `action-history` (the marks/regions Ctrl+Z
stack). That stack stays "undo my marks", predictable. Text uses native field undo;
deleting a bookmark or clearing the scratchpad shows an **Undo affordance inside the
Notebook panel**, self-contained.

## "Start over" — DECIDED

`resetBook` wipes bookmarks + scratchpad along with marks/regions. The confirm copy
must say so explicitly ("This also clears your bookmarks and notes").

## UI (iOS 16.6-safe — same toolkit as TocMenu / ClueDrawer)

- **NotebookButton** — header control near Clues; badge = bookmark count.
- **NotebookPanel** — positioned element + `is-open` class toggle (NOT `<dialog>`/
  popover — Safari 17+), pinned to viewport, `max-height` in `dvh`. Two sections:
  - **Bookmarks**: a "flag this page" control with the bookmark colour swatch row
    (`BOOKMARK_COLORS`, this module's own — visually like the highlight swatch row but
    its own colours); below it, the list of flagged pages — each shows its colour + page
    label + optional label, tap to **return** to that page (reuses `onNavigate`, the
    same path the chapter TOC uses), with delete/undo.
  - **Scratchpad**: a plain `<textarea>`.
- **On-page tab**: when the current page is bookmarked, a small coloured corner tab in
  the page frame (flat CSS, no nesting). Tapping it opens the Notebook.

## Public interface (mirrors `useClueOverlay`)

```
// src/modules/notes/index.js
export { useNotebook } from './useNotebook.js';   // { open, setOpen, bookmarks, toggleBookmark, recolorBookmark, removeBookmark, scratch, setScratch }
export { NotebookButton } from './NotebookButton.jsx';
export { NotebookPanel } from './NotebookPanel.jsx';
```

`bookmarks` + `scratch` are controlled state owned by `BookReader` (fed to
`usePersistence`); `useNotebook` manages panel state + pure transforms, like the
marks/exclusions controlled hooks.

## Build order (each independently testable)

1. Data models + `useNotebook` (toggle/recolor/remove bookmark, scratch text) in memory.
2. `NotebookButton` + `NotebookPanel` + on-page tab, gated behind `features.notes`;
   verify hidden when the flag is off.
3. Persistence: add `bookmarks` + `scratch` to the session payload, bump
   `PAYLOAD_VERSION`, wire save/restore; verify reload restores both.
4. Wire `resetBook` to clear them, with the updated confirm copy.
5. iOS 16.7.16 device pass: flag a page, return to it, type in scratchpad, reload to
   restore, panel sizing vs the dynamic address bar.

## Decisions — all resolved (2026-07-21)

1. Two-part Notebook: page bookmarks + global scratchpad. ✓
2. Return-to-bookmarked-page: **approved** (you can only bookmark a page you found). ✓
3. Colours: **freeform, own 6-colour saturated palette**, distinct from highlights. ✓
4. Undo: **separate** from the marks/regions action-history stack. ✓
5. "Start over" wipes bookmarks + scratchpad too, with explicit confirm copy. ✓

Ready to build in the order above.
