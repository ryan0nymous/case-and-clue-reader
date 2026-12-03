# Module: content-schema

**Status:** built (validator + loader complete; awaiting real pilot chapter 1 to
produce the first `the-killer-isnt-name.book.json`).

## Responsibility

Own the canonical JSON format for one book and the code that loads and validates
it. Nothing else in the app defines what a book "is" — every other module consumes
the validated document this module produces.

Runtime/derived state (mark states, undo history, current page) is explicitly **not**
part of this schema. That belongs to `mark-system`, `action-history`, and
`persistence`. Source content is immutable at runtime.

## Files

- `book.schema.json` — JSON Schema (draft-07) describing the format. Reference /
  documentation of record.
- `validateBook.js` — `validateBook(book) → { valid, errors[] }`. Dependency-free.
  Checks structure **and** cross-references (pages↔chapters, runs↔suspects,
  clues↔suspects/chapters, answerKey↔suspects, id uniqueness, occurrence uniqueness).
- `loadBook.js` — `loadBook(url) → Promise<book>`. Fetches, parses, validates;
  throws readable errors so the UI never renders malformed content.
- `index.js` — public surface.

## Public interface

```js
import { loadBook, validateBook } from 'modules/content-schema';

const book = await loadBook('/content/the-killer-isnt-name.book.json'); // validated or throws
const { valid, errors } = validateBook(someObject);
```

## Data model (v1.0) — key decisions

- **Inline runs, not character offsets.** A block's text is an ordered `runs[]`
  array. A suspect mention is a `suspect-ref` run carrying `suspectId` +
  `occurrenceId`. This makes every mention individually tappable and addressable
  without brittle string-offset math, and renders directly to React elements.
- **`occurrenceId` is globally unique.** One suspect can be named many times; each
  mention is separately addressable. This lets `mark-system` support either
  per-occurrence or per-suspect (global) marking without a schema change — the
  granularity is a runtime decision, not baked into content. **(Open product
  question: which granularity is the default? See CLAUDE.md → Open questions.)**
- **`suspect-list-item` blocks** carry a `suspectId` so the print-style suspect
  list renders and marks as rows.
- **Clues target flexibly:** `affects.suspectIds`, `affects.chapterIds`, and/or
  `affects.pageRange` — supporting both "this clue eliminates suspects X, Y" and
  "applies across chapter 3." Feeds `clue-overlay` and future `bulk-exclude` /
  answer-checking.
- **`answerKey`** carries the real solution now (killer + explanation + reveal
  page) even though the pilot UI won't surface it, per spec.

See `book.schema.json` for the authoritative field list.

## iOS 16.7.16 notes

- Pure data + `fetch`/`JSON.parse`; no browser-API concerns here.
- Kept dependency-free specifically to avoid pulling transitive JS that might use
  post-ES2021 syntax.
