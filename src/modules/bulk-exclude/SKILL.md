# Module: bulk-exclude

**Status: SUPERSEDED by `exclusion-regions`.** The author chose a lightweight **region
layer** (one record per excluded page/chapter/range, rendered as a translucent wash)
over this module's original plan of expanding an exclusion into a per-occurrence
cross-out on every name. See `src/modules/exclusion-regions/SKILL.md`. This module was
not built; the doc below is kept only as the record of the rejected approach.

---

_Original plan (not built):_

## Responsibility

A tool to select a chapter or page range and mass-apply cross-out to every suspect
within it, recorded as a **single** undoable action in `action-history`.

## Public interface (proposed)

```js
const { excludeRange } = useBulkExclude();
excludeRange({ chapterId });                 // or
excludeRange({ pageRange: { start, end } }); // one dispatch -> one undo entry
```

## Design

- Resolve the range to the set of affected suspect keys (via page blocks /
  suspect-list-items / suspect-ref runs, honoring the chosen mark granularity).
- Build ONE composite action whose `do`/`undo` capture the prior state of every
  affected key, then `history.dispatch()` it once. Undo restores all in a step.

## iOS 16.7.16 notes

- Range-select UI must use large, finger-friendly controls (≥44px). Avoid tiny
  native multi-selects; prefer explicit chapter buttons / a range picker.
- No browser-API concerns beyond standard DOM.
