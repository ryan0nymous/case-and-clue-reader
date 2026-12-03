# Module: action-history

**Status:** built (browser-verification pending a transient tool outage). Files:
`historyReducer.js`, `useActionHistory.js`, `UndoRedoBar.jsx`, `action-history.css`,
`index.js`.

## Responsibility

The **single source of truth for all solve state** (marks + exclusion regions) and the
undo/redo stack over it. Every mutation in the app flows through here, so undo works
uniformly across marking a name and excluding a chapter — one linear history.

## How it works

`present: { marks, regions }`, plus `past` and `future` arrays of entries.

Every mutating action is **domain-tagged** (`domain: 'marks' | 'regions'`) and fully
reversible on its own — mark actions carry `from`/`to`, region actions carry the whole
region. So the reducer never needs state snapshots: on `DO` it records the action's
precomputed `inverse`; `UNDO` applies the inverse, `REDO` re-applies the action.
`applyAction` routes to `marksReducer` / `regionsReducer` by domain.

- **A bulk action is ONE entry ⇒ one undo step.** `setManyAction` (mark-system) and
  each region add/remove are single entries. Excluding a whole chapter (thousands of
  names ruled out) undoes in one press.
- **No-op guard:** a `DO` that doesn't change state creates no undo entry.
- **New action truncates redo** (standard linear-history behaviour).

## Public interface

```js
const history = useActionHistory();
// { marks, regions, dispatch(action), undo(), redo(), clear(), hydrate(h),
//   canUndo, canRedo, undoCount, redoCount, serialize() }
```

`dispatch` is a STABLE reference (useReducer's dispatch). This is load-bearing: it's
what lets mark-system keep `applyTool` stable and `SuspectRun` memoised, so undo/redo
did NOT reintroduce the whole-page re-render we fixed earlier.

The two feature hooks are **controlled** by this store:

```js
const marks = useMarkSystem({ marks: history.marks, dispatch: history.dispatch });
const ex    = useExclusions(book, { regions: history.regions, dispatch: history.dispatch });
```

## UI

`UndoRedoBar` — a compact icon-only pair that rides INSIDE the mark toolbar's row, via
its `leading` slot. It was originally a full-width strip of its own; that cost ~50px of
reading area for two buttons, so it was merged (footer 107px → 46px, reading 78% → 88%).
Desktop keyboard is wired in App: Cmd/Ctrl+Z undo, Cmd/Ctrl+Shift+Z or Ctrl+Y redo.

> Don't re-add a dedicated undo bar or the always-on "N marked" counter to the tray —
> both were removed on purpose to reclaim reading space on a phone. The counts still
> appear where they actually matter: the reset confirmation ("Erase 3 marks and 1
> exclusion?").

`ResetControl` — "start over": wipes every mark, every exclusion, the undo history AND
the saved session, so a reader can restart a book instead of pressing undo hundreds of
times. Lives in the TOC panel's footer slot.

- **Two-step by design.** This is the one genuinely IRREVERSIBLE action in the app —
  undo cannot bring the session back, because it clears the undo stack too. A single
  stray tap must not destroy hours of solving, so it confirms and states exactly what
  will be lost ("Erase 3 marks and 1 exclusion?"). Disabled when there's nothing to clear.
- **App's `resetBook` must clear BOTH** `history.clear()` and persistence
  `clearSession()`. Clearing only the live state would let the session resurrect on the
  next reload. Verified by reset → reload → still empty.

## For persistence (step 8)

`serialize()` returns the whole `{ present, past, future }`; `hydrate(h)` restores it.
Everything on the stack is plain JSON (actions are data, inverses are data — no
closures), so it writes to IndexedDB and comes back intact, including undo history.

## iOS 16.7.16 notes

- Pure state + flat CSS; no browser-API concerns.
- Buttons are ≥40px tall (`touch-action: manipulation`).
