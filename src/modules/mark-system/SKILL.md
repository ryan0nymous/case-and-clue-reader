# Module: mark-system

**Status:** built (browser-verified). **On-device iOS 16.7.16 touch test pending** —
this is the module most sensitive to real touch behaviour, so test it on the phone
before moving on. Files: `marksReducer.js`, `useMarkSystem.js`, `SuspectRun.jsx`,
`createMarkRenderRun.jsx`, `MarkToolbar.jsx`, `mark-system.css`, `index.js`.

## Responsibility

Annotating suspect names inline on the page. Owns mark state, the active-tool
selection, the visual treatment of each mark, and the tap handling that turns a
touch into a mark.

## DECIDED — mark granularity: per-occurrence (keyed by `occurrenceId`)

**Every mark type applies to the individual occurrence only** — NOT to the suspect
globally. Marking one "Navn" leaves the other six "Navn"s on the page untouched,
exactly like marking up a paperback by hand. Intentionally more challenging and
true to print. (Verified: 7 "Navn" on page 1, all `s-navn`; marking one marked 1.)

`suspectId` stays on each run for lookups, but it is **not** the mark key, and marks
never auto-propagate across occurrences.

## DECIDED — tool selector, not tap-to-cycle

The original spec said tap cycles neutral → cross-out → underline → highlight. That
was replaced with a **tool selector**: pick a tool, then every tap applies *that*
tool. More predictable, and required once highlight gained a colour choice.

Tools: **Cross out** (strikethrough, word stays legible — the paperback pen stroke) ·
**Delete** (word fades to ~16% opacity, receding out of view — a digital-only
affordance that de-clutters a 440-word grid) · **Underline** · **Highlight** (fill) ·
**Shape** (draws a **box** or **circle** ring around the word — pick which via a
toggle in the colour row).

**No Erase tool** (removed 2026-07-24): clearing is toggle-off (below). Trade-off: a
mark only clears by tapping with the tool+colour that made it; a dedicated "clear
anything here" affordance no longer exists.

**Two colour palettes** (both `COLOR_TOOLS` in `marksReducer.js`):
- **Highlight** → `HIGHLIGHT_COLORS` — 4 soft **pastels** (its own; a fill behind the word).
- **Cross-out / underline / shape** → `MARK_COLORS` — 6 **saturated** colours, so a line
  or ring reads clearly. This is the SAME palette the notes module's bookmark tabs use
  (notes re-exports it as `BOOKMARK_COLORS`) — one source of truth, so they can't drift.

The two palettes have disjoint ids, so `useMarkSystem` keeps two colour states
(`highlightColor` / `markColor`) and the active tool picks which applies. Colour is
carried on the mark as `{ color }` and rendered via a CSS custom property
(`--mark-color`): each mark class consumes it in the right place — highlight = fill,
cross-out/underline = the line, box/circle = the ring (see `mark-system.css`).
Cross-out/underline fall back to their original red/accent for older marks with no colour.

`markForTool(tool, color, shape)` in `marksReducer.js` is the single source of truth for
which mark a tool applies; both tap (`useMarkSystem`) and swipe (`usePaintStroke`) call
it so they never drift.

**Toggle-off:** tapping an occurrence that already carries exactly the active mark
(same type AND colour) clears it back to neutral, so a mis-tap is fixable without undo.

## Public interface

```js
const marks = useMarkSystem();
// { marks, applyTool(occurrenceId), tool, setTool, highlightColor, setHighlightColor,
//   markColor, setMarkColor, shape, setShape, gestureRef, paintSurfaceRef, markedCount }

const renderRun = createMarkRenderRun({ marks: marks.marks, applyTool, gestureRef });
// -> pass into <PageReader renderRun={renderRun} /> (page-reader's injection seam)

<MarkToolbar tool={...} setTool={...} highlightColor={...} setHighlightColor={...}
  markColor={...} setMarkColor={...} shape={...} setShape={...} />
```

## Design notes

- **State is a reducer over plain, reversible actions** (`setMarkAction` carries both
  `from` and `to`; `invertAction` flips them; no closures). This is deliberate:
  action-history (step 5) can push them onto an undo stack and persistence (step 8)
  can serialize them to IndexedDB **unchanged**. `setManyAction` already exists for
  bulk-exclude (step 7) to record a mass cross-out as ONE entry.
- **`applyTool` is referentially stable** (empty deps; reads current marks/tool/colour
  via refs) so `SuspectRun` can be `memo`ised. Without this, every tap re-rendered all
  ~440 names on the page — unacceptable on the old iOS target device. Now a tap
  re-renders only the tapped word.
- **Tap vs. swipe:** touch events fire on the element where the touch *started*, for
  the whole gesture. `SuspectRun` tracks movement and only marks if the finger stayed
  put (<10px), so a page-turn swipe that begins on a word never marks it. The
  synthetic click trailing a touch is suppressed by a timestamp guard; a real mouse
  click (desktop, no prior touch) still applies.

## iOS 16.7.16 notes

- Tap targets: an inline element's clickable box is only its glyph height (~20px), not
  its line-height. `.mark-target::after` expands the hit area to ~44px (Apple HIG).
  page-reader's grid uses `line-height: 2.6` (~45px pitch) **specifically** so that
  44px target fits without overlapping the line above/below and stealing its taps.
- `touch-action: manipulation` kills the 300ms double-tap-zoom delay.
- Highlight uses `box-shadow`, not padding, so marking never reflows the grid.
- Flat CSS only (no native nesting).
