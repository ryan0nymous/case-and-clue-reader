# Module: lists-overlay

**Status:** built + browser-verified (2026-09-07). On-device iOS 16.7.16 test pending.
Files: `useListsOverlay.js`, `ListsButton.jsx`, `ListsDrawer.jsx`, `PinnedLists.jsx`,
`lists-overlay.css`, `index.js`.

## Responsibility

Let the reader consult the book's **printed named lists** (Family G sets the clues
refer to by membership) without leaving the page, and **keep chosen lists on screen
while solving** — the list analogue of clue-overlay's pinned clues. Built for
**Cinecide**, whose clues constantly say "a Silent-list film…", "not on the Best
Picture list", so the reader must check candidates against the lists naturally.

## Behaviour

- **`ListsButton`** — page-reader `headerAccessory` slot (next to Clues), badge =
  number of pinned lists. Opens the drawer.
- **`ListsDrawer`** — bottom sheet listing each named list as a collapsible row
  (▸ label + count + ☆/★ pin). Expanding shows its films as **alphabetical chips**
  so the reader can scan for a title fast. Plain positioned div + state class (NOT
  `<dialog>`/popover — Safari 17+); floor-safe.
- **`PinnedLists`** — the point: pinned lists render in a persistent, translucent,
  **floating** card above the footer (same slot contract as PinnedClues:
  `.reader__footer` must be `position: relative`). Stays visible across page turns,
  collapsible, renders nothing until a list is pinned. Films shown as compact chips,
  scrollable (`max-height: 32vh`).
- **Strike a film** — every film chip (in the drawer AND the pinned card) is a
  tappable button that toggles a **struck** state (line-through + faded) so the
  reader can work through a list, marking films found/eliminated as they page.
  Struck state is shared between drawer and card (single source in the hook) and
  **persists per-book in localStorage** (`ccr:lists-struck:<bookId>`), surviving
  page turns and reloads. Pin state is session-only (not persisted).

## Data + gating

- Book carries top-level **`namedLists`**: `[{ id, label, films: [title, …] }]`
  (schema in `content-schema/book.schema.json`).
- Gated by **`features.lists`** AND `namedLists` non-empty (`listsEnabled` in
  `BookReader.jsx`). Other titles are untouched.

## Public interface

```js
const lists = useListsOverlay();  // { open, setOpen, pinnedIds, togglePin, unpin }
```
Wired in `src/BookReader.jsx`: header `<ListsButton>`, footer `<PinnedLists>`,
and `<ListsDrawer>` beside `<ClueDrawer>`.
