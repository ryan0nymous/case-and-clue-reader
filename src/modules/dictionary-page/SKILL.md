# Module: dictionary-page

**Status:** built 2026-10-29 for *Lost for Words* (Dictionary Detective, Book 1).

## Responsibility

Render dictionary-style pages: guide words over a double rule, two fixed columns of entries
(bold headword with syllable dots, italic part of speech, origin tag, numbered senses), and a
thumb-index tab with the region letter. Also renders each letter region's opener page.

## Interface

`PageContent` dispatches two block types here:

- `dictionary`: `{ region, guideLeft, guideRight, entries: [{ s, display, pos, origin, senses[] }] }`
  where `s` is an index into `book.suspects`. Each headword becomes a normal `suspect-ref`
  run with occurrenceId `p{page}-e{i}`, so mark-system / action-history / persistence are
  untouched.
- `dictionary-opener`: `{ letter, title, motto? }`.

## Rules

- Columns are fixed by the data (first half left, second half right), never reflowed by
  screen width, so column position stays objective for clues.
- ALL-CAPS words inside a definition are the book's planted clues and render as small caps.
  The pipeline (`pipelines/lost-for-words/03_verify.py`) guarantees no other all-caps words.
- Colours come only from theme tokens (Night / Paper); fonts from the title's theme.
- Flat CSS, Safari 16.6 floor. Uses one basic `:has()` (fade a crossed-out entry), 15.4+.

## Worked examples (`dictionary-sample` block)

`DictionarySample` draws a few real entries exactly as a page sets them, for the rules pages:
`{ type: "dictionary-sample", label, guideLeft, guideRight, guideHit: "left"|"right",
entries: [entry | {more: true} | {gap: "..."} | {note: "..."}] }`. `{{...}}` in a sense
highlights the trace; `gap` is a dashed marker where the missing word would be. Headwords are
plain text, never markable. Prose can also set a word in small capitals with a `smallcaps` run
(rendered by both run renderers as `.reader-smallcaps`).
