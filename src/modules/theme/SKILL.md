# Module: theme

**Status:** built (browser-verified: night↔paper round-trip is lossless; night is
byte-identical to the pre-theme app). **On-device iOS pass + taste iteration on the
paper palette still pending.** Files: `useTheme.js`, `ThemeToggle.jsx`, `theme.css`,
`index.js`.

## Responsibility

Two reading themes — **night** (the original dark look) and **paper** (warm cream +
soft dark ink, the "premium paperback" look) — plus the control to switch them and the
memory of that choice.

## How it works: tokens only, no theme-aware modules

A theme is nothing but a `data-theme` attribute on `<html>`. Every colour in the app
resolves from the tokens in `src/styles/global.css`; **no module CSS is theme-aware**, so
adding a third theme means adding one token block, not touching any module.

- `:root` = the **night** tokens (so no attribute == night; that's why the default look
  is unchanged).
- `:root[data-theme='paper']` = overrides.
- `color-scheme` is set per theme so native scrollbars / inputs / textareas follow.

### The two patterns that make this work

1. **Bare RGB triplets for translucency.** `--tint-rgb: 255, 255, 255` with callers
   writing `rgba(var(--tint-rgb), 0.08)`. Every one of the ~35 hairlines keeps its OWN
   alpha while the base colour flips — on paper `--tint-rgb: 0, 0, 0` turns all of them
   into correctly-weighted dark hairlines in one line. Same for `--shadow-rgb`,
   `--accent-rgb`, `--danger-rgb`, `--strike-rgb`, `--scrim-rgb`, `--surface-float-rgb`,
   `--surface-raised-rgb`, `--on-accent-rgb`.
2. **Separate "ink on X" tokens.** `--color-on-accent` / `--color-on-danger` /
   `--color-on-highlight` are distinct because they flip independently: on paper the
   accent and danger fills go DARK (so their ink goes light), while a highlight fill
   stays light (so its ink must stay dark). Collapsing these into one token produces
   unreadable light-on-yellow highlights — that bug was caught during the paper draft.

### Notable per-theme inversions

- **Highlight fills** are indirected through `--hl-yellow/green/blue/pink`: the pastels
  tuned for a dark ground wash out on cream, so paper uses deeper, more chromatic inks.
  The saturated line/ring + bookmark palette is NOT indirected — it reads on both.
- **`--scrim-rgb`** (the wash over an excluded page) goes near-white on paper: "ruled
  out" reads as *darkening* on a dark page but as *fading toward the page* on paper.
- **Toolbar swatches** paint from `--mark-color` via their own `mark-color--*` class
  rather than an inline colour, so they track the active theme's palette.

## Public interface

```js
const { theme, setTheme } = useTheme();   // 'night' | 'paper'
<ThemeToggle theme={theme} setTheme={setTheme} />   // rendered in the TOC footer slot
```

Choice persists in `localStorage` under `mystery-reader:theme` (a tiny scalar — the right
store per CLAUDE.md) and defaults to the device's `prefers-color-scheme` on first run.
`ThemeToggle` needs no plumbing through page-reader: it goes into `BookReader`'s existing
`tocFooter` slot.

## iOS 16.6 safety

`data-theme` attribute selectors, CSS custom properties, `rgba(var(--x), α)`, and
`color-scheme` are all long-supported (well below the Safari 16.6 floor). Nothing here
uses a modern colour function (`color-mix`, relative colours) — deliberately, those are
above the floor.
