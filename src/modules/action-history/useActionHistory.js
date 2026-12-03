import { useCallback, useReducer } from 'react';
import { historyReducer, initialHistory } from './historyReducer.js';

const EMPTY_RINGS = {};

/**
 * The single source of truth for solve state + undo/redo.
 *
 * `dispatch` is a STABLE reference (useReducer's dispatch is stable), which is what
 * lets mark-system keep `applyTool` stable and `SuspectRun` memoised — so undo/redo
 * ride along without reintroducing the whole-page re-render we already fixed.
 *
 * `present.marks` / `present.regions` are the live state the controlled hooks read.
 */
export function useActionHistory() {
  const [hist, raw] = useReducer(historyReducer, initialHistory);

  const dispatch = useCallback((action) => raw({ type: 'DO', action }), []);
  const undo = useCallback(() => raw({ type: 'UNDO' }), []);
  const redo = useCallback(() => raw({ type: 'REDO' }), []);
  const clear = useCallback(() => raw({ type: 'CLEAR' }), []);
  const hydrate = useCallback((history) => raw({ type: 'HYDRATE', history }), []);

  return {
    marks: hist.present.marks,
    regions: hist.present.regions,
    rings: hist.present.rings || EMPTY_RINGS,
    dispatch,
    undo,
    redo,
    clear,
    hydrate,
    canUndo: hist.past.length > 0,
    canRedo: hist.future.length > 0,
    undoCount: hist.past.length,
    redoCount: hist.future.length,
    // The raw reducer state — a STABLE reference between dispatches, so persistence
    // can use it as an effect dependency and know exactly when to re-save.
    state: hist,
    serialize: () => hist,
  };
}
