# Module: page-reader

**Status:** done — verified on the real iOS 16.7.16 device (2026-07-14, "looks good").
Files: `PageReader.jsx`, `PageContent.jsx` (the one-page renderer — deliberately NOT
named `PageView.jsx`; that filename is blocked by ad/privacy blockers in dev as an
analytics "pageview" beacon, blanking the app — see the note atop the file),
`useSwipe.js`, `renderRun.jsx`, `page-reader.css`, `index.js`.

## Continuous scroll + swipe (both, deliberately)

Pages flow into one another; the header page number updates as you cross each boundary.
Swipe / TOC still jump a whole page. **Page-break markers stay visible between pages** —
non-negotiable here, because the clues are arithmetic on page numbers, so the reader
must always know which page a word is on, even mid-scroll.

**Windowing:** only `MAX_WINDOW` (5) pages are mounted (~2,200 tappable spans). The
window grows toward whichever edge you approach and trims the far end.

Three traps this hit, all fixed — don't reintroduce them:

1. **Scroll anchoring doesn't exist in Safari.** Mounting a page ABOVE the viewport
   shifts everything down. And this matters on *both* platforms: once Capacitor-wrapped,
   iOS runs WKWebView (= WebKit; Apple mandates it), so Safari's engine is unavoidable.
   Fix: **pin a real anchor ELEMENT** — record the current page's `rect.top` before the
   window change, restore the delta in a layout effect after it.
   Do **not** compensate by `scrollHeight` delta: a change often prepends above AND
   trims below, and trimming below doesn't move content above, so the net delta is
   meaningless (measured: **3,642px jump**; anchor-pinning: **0.3px**).
2. **`:first-child` for hiding the page-break marker is unstable.** "First" changes as
   the window slides, so a prepend made the previously-first marker appear and shifted
   the view by exactly its height (**18.6px**). Key it to the book's real first page.
3. **rAF-throttling the scroll handler can latch.** A frame scheduled while the page
   isn't painting (backgrounded / app switched away mid-scroll) never fires, so an
   "already scheduled" guard blocks scrolling forever. Uses a **timestamp throttle +
   trailing call** instead — it cannot latch.

**Fill:** the window only grows on scroll, but a window shorter than the viewport can't
BE scrolled and so could never grow (the title page is deliberately < 1 screen). A
layout effect tops up downward until content overflows.

**Jump vs scroll:** a jump collapses the window to the target page and scrolls to top;
scroll-driven page changes must not (`scrollDriven` ref), or reading fights itself.
Animation only plays on jumps — pages appended while scrolling must not animate in.

> Testing note: the in-app preview pane does not dispatch real scroll events (its
> renderer isn't painting — same reason screenshots time out). Scroll logic was verified
> by dispatching `scroll` directly, which exercises the same handler. **Real momentum
> scrolling still wants an on-device check.**

## Implementation notes (as built)

- Controlled component: `pageNumber` + `onPageChange`.
- **The bottom nav bar (‹ n/N ›) was REMOVED** — it ate too much of the reading area
  on a phone (reading space went 81% → 87% of the viewport). Page turns are now by
  **horizontal swipe** (touch) or **← / → keys** (desktop).
- **The page number stays, in the header.** It is load-bearing for this puzzle —
  clues compute target page numbers ("multiply your start page by four", "the Killer
  is hiding on page 88") — so it must always be visible. The header already existed,
  so showing it there costs zero extra vertical space.
- **Tap-to-turn edge zones were intentionally dropped** (the original spec idea) so
  taps stay free for tap-to-mark (mark-system).

## Front matter — typeset live, not shipped as images

Front matter (title page, colophon, "The Case", Delegate Registry) is CONTENT the app
typesets with the series design system — **not** images of the Canva/print pages. A PDF
page rendered as an image on a phone reads as "a PDF in an app": pinch-to-zoom, no
reflow, no dark mode, not selectable. Typesetting live also means **every future title
inherits the same premium look for free** instead of being hand-laid per book. Canva
keeps covers and illustrations; it is not the pipeline for text.

- **Numbering convention:** front-matter pages use `pageNumber <= 0` (… -2, -1, 0) so
  they sort before printed page 1 in ONE continuous swipe sequence, without colliding
  with the printed numbers the clues do arithmetic on. They show `label` ("iii") instead
  of a number, and carry no `chapterId`. This kept PageReader/persistence unchanged —
  page keys stayed numeric.
- **Blocks:** `heading`, `subtitle`, `author`, `epigraph`, `ornament` (inline SVG — crisp,
  themeable, ~1KB), `paragraph` with optional `dropCap`, and `suspect-registry`.
- **`layout: "centered"`** vertically centres title/colophon pages.
- **Registry:** rendered from explicit `suspectIds` in PRINTED order. Each row is its own
  markable occurrence (`reg-{suspectId}`) — independent of that name's thousands of grid
  occurrences, exactly as per-occurrence marking should be.
  **The killer is deliberately excluded** (the printed registry lists 68 of 69 for that
  reason); `validateBook` hard-fails if a registry block ever lists `answerKey.killerSuspectId`.

## Table of contents (`TocMenu.jsx`)

The header's chapter label IS the TOC button — it still shows the current chapter, and
tapping it opens navigation. Destinations: front-matter pages declaring a `tocTitle`
(Title Page / The Case / The Delegate Registry — the colophon has none, so it stays
out), plus every chapter, jumping to its **start page**. Current entry is highlighted.

**Chapter jumps are author-approved** (2026-07-16) after being explicitly queried
against the design law below: chapter-level navigation hands the reader no deduction,
and thumbing to a chapter is what a paperback reader does anyway. **Exact-page jumping
stays rejected.** Panel is viewport-pinned (can't clip) and scrolls — 23 entries.

`tocFooter` is a slot the owner fills (App puts the "start over" control there), kept
visually separated so a destructive action can't be hit while browsing chapters.

## DECIDED — no "go to page" jump. Paging IS the puzzle.

Do **not** add a jump-to-page control. It was proposed (the clue chain computes pages
28 → 118 → 123 → 93 → 88, so jumping looked like a convenience) and the author
**rejected it**: the clues don't ask you to *skip to* a page, they ask you to **find
your way there** by solving your way through. Clue 2 ("count all the pages containing
'Chacha Suti' side by side") is literally a sweep of the book — a jump box would let a
reader bypass the work the puzzle is made of.

Swipe-through navigation is therefore the intended experience, not a limitation to be
engineered around. Same reasoning applies to any future "search for a name" feature —
check with the author first; it would likely gut the puzzle.
- A `suspect-grid` page renders as one justified word-flow (`.reader-grid`,
  `text-align: justify`); reading-order adjacency (what the puzzle depends on) is
  preserved. The print's per-line breaks are dropped as viewport-dependent artifacts.
- `renderRun(run, key)` is the injection seam; the default is display-only and
  stamps `data-occurrence-id` / `data-suspect-id` for mark-system to hook.
- Page is vertically scrollable; swipe only fires on horizontal-dominant gestures so
  scroll still works. Scroll resets to top on page change.

## Responsibility

Render the validated book as a paginated, paperback-feeling reader: one page at a
time, swipe/tap to turn, preserving the print chapter structure and suspect-list
layout. **No annotation interactivity here** — this module only displays content and
handles navigation. Marking is `mark-system`'s job, layered on top.

## Public interface (proposed)

```jsx
<PageReader
  book={book}                 // validated document from content-schema
  pageNumber={current}        // controlled current page
  onPageChange={setCurrent}   // fires on swipe/tap/arrow
  renderRun={renderRun}       // injected: lets mark-system decorate suspect-ref runs
/>
```

`renderRun` is the seam that keeps this module annotation-agnostic: page-reader
renders text runs; a caller (later, mark-system) supplies how a `suspect-ref` run
looks and behaves.

## Behavior

- Turn: horizontal swipe (touch), tap left/right edge zones, and keyboard ←/→.
- One page fills the viewport; content that overflows a print page is already
  paginated in the source data (page boundaries come from the book, not reflow).
- Block types map to layout: `heading`, `paragraph`, `suspect-list-item`,
  `clue-callout`, `divider`, `image` (image is text-fallback-only in the pilot).

## iOS 16.7.16 notes

- **Do not use the View Transitions API** for page turns (Safari 18+). Use CSS
  transforms/transitions or a translate on a track.
- Full-height page must use the `--vh`/`100dvh` approach, not bare `100vh`
  (address-bar sizing). See `src/styles/global.css`.
- Test touch swipe on the physical device — mobile Safari touch/gesture handling
  differs from desktop click simulation. Beware passive-listener scroll conflicts.
- No `requestIdleCallback` for prefetching adjacent pages — use `setTimeout` /
  `requestAnimationFrame`.
