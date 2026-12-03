# Module: word-search — BUILT (prototype, first used by The Arthur's Seat Coffins)

**Status:** built 2026-10-30 for the three-puzzle prototype (Checkpoint 7). Browser-tested in
the dev reader:
- drag-to-ring with snapping (synthetic and real pointer drags);
- tick and untick;
- undo and redo across rings and ticks;
- erase, and undo of an erase;
- all six P15 rings drawing the digit;
- full restore after a reload.

`npm run test:history` covers the reducer and snapping. **On-device iOS test still pending.**

## Responsibility

Render a word-search page and record the reader's own work on it:

1. a fixed letter grid (`grid`: one string per row);
2. rings the reader draws: press a letter, drag, release. The ring snaps to the nearest of
   the 8 directions (a ruler, not a hint);
3. a word list the reader ticks off themselves;
4. Erase: with it on, tapping a ringed letter removes the newest ring through it.

**Design law:** the shipped block carries the letters and the word list only, never where the
words are. The app cannot check a ring, a tick or an extraction, and must never be given the
data to do so. The pipeline keeps the placements (`pipelines/<id>/puzzles/*.json`).

## Interface

- Block `letter-grid`: `{ id, grid: ["ROW1", ...], wordList: ["WORD", ...] }`.
  (`wordList`, not `words`: `words` is the suspect-grid compact encoding and the validator
  checks it as such.)
- Rules-page worked example (show-and-demonstrate): `{ ..., sample: true, demoRings:
  [[r1,c1,r2,c2], ...], label }`. Static, no state.
- Gated by `features.wordSearch`. BookReader provides `WordSearchContext` with
  `{ rings, dispatch }`. Without a provider a grid renders read-only. On word-search titles the
  mark tools and the swipe-to-mark surface are withheld (there are no suspect words to mark).

## State

action-history domain `rings`: `{ [gridKey]: { rings: {id: ring}, ticks: {WORD: true} } }`,
where `gridKey = p{page}-{blockId}`.
- Actions: `ADD_RING` / `REMOVE_RING` (inverses of each other) and `SET_TICK` (from/to).
- A ring's id sorts its endpoints, so the same line drawn either way is one ring.
- Sessions saved before `rings` existed hydrate as empty.

## Floor notes (Safari 16.6)

- Pointer Events (13+) via native listeners that stop propagation.
- `touch-action: none` on the grid only, so the page still scrolls from anywhere outside it.
- `aspect-ratio` (15), `inset` (14.1), `min()` (11.1). Flat CSS. Colours from theme tokens
  (`--hl-*`).

## Open

- **Device test:** scrolling past a full-width grid on a phone (the grid takes touches for
  ringing).
- **Grid size:** a 15×15 grid gives about 22px cells; check ringing accuracy with a thumb.
