# Module: clue-overlay

**Status:** built (browser-verified). Pulled forward ahead of action-history at the
product owner's request. **On-device iOS 16.7.16 test pending.** Files:
`useClueOverlay.js`, `ClueDrawer.jsx`, `PinnedClues.jsx`, `ClueButton.jsx`,
`clue-overlay.css`, `index.js`.

## Responsibility

Let the reader consult clues without leaving the page, and **keep chosen clues on
screen while solving**.

## Behaviour (as built)

- **`ClueButton`** — sits in page-reader's `headerAccessory` slot; shows a badge with
  the number of pinned clues. Opens the drawer.
- **`ClueDrawer`** — bottom sheet listing all clues (18 for the pilot), each with a
  ☆/★ pin toggle. Backdrop tap or ✕ closes it.
- **`PinnedClues`** — the point of the module: pinned clues render in a persistent
  card, so they **stay visible across page turns** (verified: pin clues 9 & 10 → turn
  to page 2 → still there). Multiple pins allowed — useful here, since clues 8–18 all
  describe the killer's neighbours and you want several visible at once while marking.
- **It FLOATS, translucently, over the page — it does not dock.** It's absolutely
  positioned against page-reader's `.reader__footer` (`bottom: 100%`), so it hovers
  above the toolbar over the grid and **steals no reading height** (verified: reading
  area is 706px whether or not anything is pinned; ~20 grid words sit behind the card).
  Background is `rgba(28,26,19,0.72)` so the names show through, with a 2px backdrop
  blur to keep the clue text legible against a busy word grid, and rounded corners so
  it doesn't read as a slab. `.reader-page` carries 5rem bottom padding as scroll
  slack so the card never permanently hides the last lines.
- The card is **collapsible** (collapses to a slim pill) and renders **nothing at all**
  when no clue is pinned, so it costs zero space until asked for.

> Coupling note: this positioning relies on page-reader's `.reader__footer` slot
> container being `position: relative`. That's the slot contract.

## Public interface

```js
const clues = useClueOverlay();
// { open, setOpen, pinnedIds, togglePin(id), unpin(id) }

<ClueButton onClick={() => clues.setOpen(true)} pinnedCount={clues.pinnedIds.length} />
<PinnedClues clues={book.clues} pinnedIds={...} onUnpin={...} />
<ClueDrawer clues={book.clues} open={...} onClose={...} pinnedIds={...} onTogglePin={...} />
```

## iOS 16.7.16 notes

- **NOT `<dialog>` and NOT the popover API** (both Safari 17+). The drawer is a plain
  positioned `<div>` whose visibility is a state-driven class, animated with
  `transform`/`opacity` only.
- Drawer height uses `dvh` with a `vh` fallback; padded for `safe-area-inset-bottom`.
- Scrollable regions use `-webkit-overflow-scrolling: touch` + `overscroll-behavior:
  contain` so the drawer doesn't rubber-band the page behind it.
- Flat CSS only (no native nesting).

## Possible follow-ups

- Pinned rail is **docked** above the toolbar rather than a free-floating draggable
  card. Docking never obscures grid names; say the word if a true floating/movable
  overlay is wanted instead.
- ~~Tapping a clue could auto-highlight the suspects it `affects`~~ — **do not build
  this without the author's sign-off.** The schema carries `affects.suspectIds`
  (clue 1 → `s-name`), so it's easy, which is exactly the trap: auto-marking every
  "Name" on the page does the reader's *deduction* for them. See "Design law: don't
  engineer away the puzzle" in CLAUDE.md.
