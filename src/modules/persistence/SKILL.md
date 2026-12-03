# Module: persistence

**Status:** built + browser-verified (save → reload → full restore, incl. undo
history). **On-device iOS 16.7.16 test pending.** Files: `idbStore.js`,
`usePersistence.js`, `index.js`.

## Responsibility

Save and restore the whole solve session so the reader resumes exactly where they left
off on reopen — marks, exclusion regions, **the undo/redo history**, and current page.
Keyed by book id so titles don't collide.

## What's stored

One record per book: `{ version, bookId, page, history, savedAt }`, where `history` is
`useActionHistory().state` (`{ present:{marks,regions}, past, future }`). Because
action-history made everything plain reversible data (no closures), the entire undo
stack serializes and comes back intact — verified: after reload, Undo lifted the last
action and Redo replayed it.

## Storage: IndexedDB, best-effort

- **IndexedDB**, not localStorage — the history log can grow large. Fully supported on
  iOS 16.7.16.
- **Best-effort by design.** iOS can evict a PWA's storage under pressure or after ~7
  days idle. Every op swallows errors; `load()` returns null on any failure so the app
  starts fresh instead of crashing. Never assume durability.

## Behaviour

- **Load once** when the book id is known; if a session exists, `onRestore` rehydrates
  the history and jumps to the saved page.
- **Debounced auto-save** (400ms via `setTimeout` — NOT `requestIdleCallback`, absent
  in Safari) on every change, but **only after the initial load resolves**. This
  ordering is critical: otherwise the empty first-render state would race the load and
  clobber a real saved session.
- **Flush on hide** via `visibilitychange` (hidden) + `pagehide` — the reliable
  mobile-Safari signals (`beforeunload` is not). Uses a ref to the latest state so the
  flush always writes current data.

## Public interface

```js
const { ready, clearSession } = usePersistence({
  bookId, history: history.state, page: pageNumber, onRestore,
});
// onRestore({ history, page }) => { history.hydrate(history); setPageNumber(page); }
```

`createSessionStore(bookId)` → `{ load(), save({page,history}), clear() }` if a
non-hook consumer ever needs it.

## Notes / possible follow-ups

- Payload is **versioned** (`PAYLOAD_VERSION`); a future format change bumps it and old
  records are ignored (start-fresh) rather than mis-read.
- No history-depth cap yet; fine for the pilot. If the log gets huge on the full book,
  cap `past` length in action-history.
- `clearSession()` is exposed but not surfaced in UI. A "restart puzzle" control (with
  confirmation) would use it — add when wanted.
- Marks/regions are keyed by `occurrenceId` / content-derived region ids, which are
  stable across content re-conversion **only if** ids don't change. If a book's JSON is
  regenerated with different ids, bump `PAYLOAD_VERSION` to avoid orphaned marks.
