import { marksReducer, invertAction as invertMark } from '../mark-system/marksReducer.js';
import {
  regionsReducer,
  invertRegionAction,
} from '../exclusion-regions/regionsReducer.js';
import { ringsReducer, invertRingAction } from '../word-search/ringsReducer.js';

/**
 * Unified command history over ALL solve state (marks + exclusion regions).
 *
 * Every mutating action is domain-tagged (`domain: 'marks' | 'regions'`) and fully
 * reversible on its own (it carries from/to, or the whole region), so this layer
 * needs no state snapshots: it records each action's precomputed inverse and replays.
 *
 * Shape: { present: { marks, regions }, past: Entry[], future: Entry[] }
 *   Entry = { action, inverse, label }
 * A bulk action (e.g. exclude-chapter, or a future SET_MANY) is ONE entry ⇒ one undo.
 */

// `rings` = word-search rings + ticks (word-search titles). Sessions saved before it existed
// have no `rings` key; applyAction treats that as empty.
export const initialSolveState = { marks: {}, regions: {}, rings: {} };
export const initialHistory = { present: initialSolveState, past: [], future: [] };

/** Apply a domain-tagged action to the combined solve state. */
export function applyAction(state, action) {
  switch (action.domain) {
    case 'marks': {
      const marks = marksReducer(state.marks, action);
      // Preserve the top-level ref on a no-op so the history no-op guard can fire.
      return marks === state.marks ? state : { ...state, marks };
    }
    case 'regions': {
      const regions = regionsReducer(state.regions, action);
      return regions === state.regions ? state : { ...state, regions };
    }
    case 'rings': {
      const prev = state.rings || {};
      const rings = ringsReducer(prev, action);
      return rings === prev ? state : { ...state, rings };
    }
    default:
      return state;
  }
}

/** Precompute the inverse of a domain-tagged action. */
export function invert(action) {
  switch (action.domain) {
    case 'marks':
      return invertMark(action);
    case 'regions':
      return invertRegionAction(action);
    case 'rings':
      return invertRingAction(action);
    default:
      return action;
  }
}

export function historyReducer(hist, cmd) {
  switch (cmd.type) {
    case 'DO': {
      const present = applyAction(hist.present, cmd.action);
      // No-op guard: if nothing changed, don't create an empty undo step.
      if (present === hist.present) return hist;
      const entry = { action: cmd.action, inverse: invert(cmd.action), label: cmd.label };
      return { present, past: [...hist.past, entry], future: [] };
    }
    case 'UNDO': {
      if (hist.past.length === 0) return hist;
      const entry = hist.past[hist.past.length - 1];
      return {
        present: applyAction(hist.present, entry.inverse),
        past: hist.past.slice(0, -1),
        future: [entry, ...hist.future],
      };
    }
    case 'REDO': {
      if (hist.future.length === 0) return hist;
      const entry = hist.future[0];
      return {
        present: applyAction(hist.present, entry.action),
        past: [...hist.past, entry],
        future: hist.future.slice(1),
      };
    }
    case 'HYDRATE':
      // persistence (step 8) restores a saved history here.
      return cmd.history || hist;
    case 'CLEAR':
      return initialHistory;
    default:
      return hist;
  }
}
