# Module: exclusion-regions

**Status:** built (browser-verified). **On-device iOS 16.7.16 test pending.** Files:
`regionsReducer.js`, `useExclusions.js`, `ExcludeMenu.jsx`, `PageExcludedOverlay.jsx`,
`exclusion-regions.css`, `index.js`.

This supersedes the original **bulk-exclude** (step 7) plan. The author chose a
**region layer** over expanding an exclusion into per-occurrence cross-outs.

## Gated per book — `features.exclusions`

The whole mechanism (header **Exclude** button + page washes) only renders when the
book opts in via `features.exclusions: true`. **Absent/false = hidden** — most titles
have positional clues and never rule out regions, so they omit the flag and never see
the UI. App reads `book.features?.exclusions`; when off, `ExcludeMenu` isn't rendered
and `renderPageOverlay` is null. Verified both ways (button present with true, absent
with false; marking unaffected either way). The pilot keeps it ON for now as the sole
test title, though its own clues are positional and wouldn't strictly need it.

## Responsibility

Rule out whole **pages / chapters / page-ranges** as candidate positions, the way a
reader crosses out a page or chapter in the paperback. Clues like "the killer isn't in
a chapter with X" or "not within 5 pages of Y" eliminate *regions of the book*, not
named suspects.

## Why a region layer (not per-occurrence marks)

The killer is a specific **occurrence** (one name on one page), not a suspect — so
excluding a region rules out candidate *positions*. Storing that as marks would mean
writing a cross-out onto every name inside (Chapter I alone = 4,358; full book ≈
87,000). Instead each exclusion is **ONE record**:

```
{ id, kind:'page',    page }          // id "pg:3"
{ id, kind:'chapter', chapterId }     // id "ch:ch3"
{ id, kind:'range',   start, end, label? }  // id "rg:37-47"
```

A page is excluded if any region covers it (`coveringRegions` / `isPageExcluded`,
resolving chapters to `[startPage,endPage]`). Regions may overlap (a page can be in
both an excluded chapter and an excluded range); each is listed and restored
independently (verified: remove the chapter, the range still covers the page).

## Manual range only — no proximity arithmetic

For "not within 5 pages of 42" the reader computes 37–47 and types it. **The app never
does that math.** Doing it would be doing the deduction (see CLAUDE.md "Design law:
don't engineer away the puzzle"). `ExcludeMenu` offers: exclude this page, exclude this
chapter, or a manual `from`–`to` range.

## UI

- **`ExcludeMenu`** (header): a plain positioned panel (NOT the popover API) to exclude
  the current page/chapter or a manual range, plus chips listing active exclusions,
  each removable.
- **"Show only remaining pages"** (toggle in `ExcludeMenu`, added 2026-09): when on,
  excluded pages are **dropped from the page sequence** entirely — paging and scrolling
  skip them — so a reader jumps straight between the pages they haven't ruled out (the
  "don't make me scroll past excluded pages" ask). Driven by a `hiddenPages` Set passed to
  `PageReader`, which filters its `pages` list and snaps off a now-hidden current page.
  Front/back matter are never excludable, so the book can't empty. Distinct from the wash
  (below), which stays for the default (not-hidden) view.
- **`PageExcludedOverlay`** (page-reader's `renderPageOverlay` seam): a **translucent
  wash** (62% opaque + faint red hatch) over an excluded page. Names show THROUGH it as
  ruled-out, and the wash captures taps (z-index 15, pointer-events auto) so you can't
  accidentally mark a name on an excluded page (verified: a tap over a grid word hits
  the wash, not the word). A sticky badge names each covering region with a one-tap
  restore.

## Public interface

```js
const ex = useExclusions(book);
// { regions, list, count, excludePage(p), excludeChapter(id), excludeRange(a,b,label?),
//   removeRegion(region), covering(page), isExcluded(page), dispatch }

<ExcludeMenu book currentPage currentChapter list isPageExcluded isChapterExcluded
             onExcludePage onExcludeChapter onExcludeRange onRemove />
<PageReader renderPageOverlay={(page) =>
  <PageExcludedOverlay regions={ex.covering(page.pageNumber)} book={book}
                       onRestore={ex.removeRegion} />} />
```

## Design notes

- Reducer over **plain reversible actions** (`addRegionAction` / `removeRegionAction`
  carry the whole region; `invertRegionAction` flips them) — so action-history (step 5)
  wraps exclusions with the same machinery as marks, and persistence (step 8)
  serializes them unchanged.
- `regionId` is derived from content (`pg:3`, `ch:ch3`, `rg:37-47`), so excluding the
  same thing twice is idempotent.

## iOS 16.7.16 notes

- Menu is a plain positioned element + class toggle (no `<dialog>`/popover, Safari 17+).
- Range `<input>`s use `font-size: 1rem` (≥16px) so iOS doesn't zoom on focus, and
  `inputmode="numeric"`.
- Flat CSS only.

## Coupling

- Relies on page-reader's `renderPageOverlay` seam + its `.reader-page-wrap`
  (`position: relative`) so an `inset:0` wash covers exactly the page.
