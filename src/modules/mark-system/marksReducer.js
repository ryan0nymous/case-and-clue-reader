/**
 * Mark state core.
 *
 * State shape: { [occurrenceId]: { type, color? } }  — absent key = neutral.
 * Marks are PER-OCCURRENCE (see SKILL.md): marking one mention never touches
 * other mentions of the same suspect.
 *
 * Actions are plain, reversible data (they carry both `from` and `to`, no
 * closures) specifically so action-history (step 5) can push them onto an undo
 * stack and persistence (step 8) can serialize them to IndexedDB unchanged.
 */

/** Highlight's OWN palette — soft pastels, used as a fill behind the word. */
export const HIGHLIGHT_COLORS = [
  { id: 'yellow', label: 'Yellow', value: '#f2d675' },
  { id: 'green', label: 'Green', value: '#93d59a' },
  { id: 'blue', label: 'Blue', value: '#8fbdf0' },
  { id: 'pink', label: 'Pink', value: '#f0a3c4' },
];

/** Palette for the LINE/RING tools — cross-out, underline, shape. Saturated so a line
 *  or ring reads clearly. Shared with the notes module's bookmark tabs (same colours,
 *  same swatches) — notes re-exports this as BOOKMARK_COLORS. Ids are disjoint from
 *  HIGHLIGHT_COLORS so both palettes' `mark-color--*` classes coexist. */
export const MARK_COLORS = [
  { id: 'red', label: 'Red', value: '#E5484D' },
  { id: 'orange', label: 'Orange', value: '#E8833A' },
  { id: 'teal', label: 'Teal', value: '#17B0A6' },
  { id: 'indigo', label: 'Indigo', value: '#4C6EF5' },
  { id: 'violet', label: 'Violet', value: '#9256E8' },
  { id: 'magenta', label: 'Magenta', value: '#D6409F' },
];

export const TOOLS = [
  { id: 'crossout', label: 'Cross out' },
  { id: 'delete', label: 'Delete' },
  { id: 'underline', label: 'Underline' },
  { id: 'highlight', label: 'Highlight' },
  { id: 'shape', label: 'Shape' },
];

/** The Shape tool draws one of these AROUND a word. Each maps to a mark `type`. */
export const SHAPES = [
  { id: 'box', label: 'Box' },
  { id: 'circle', label: 'Circle' },
];

/** Tools that carry a colour (show the colour row). */
export const COLOR_TOOLS = new Set(['crossout', 'underline', 'highlight', 'shape']);

/**
 * The mark to apply for the active tool/colour/shape. Single source of truth shared by
 * tap (useMarkSystem) and swipe (usePaintStroke) so they never drift. There is no erase
 * tool — tapping a word that already carries the active mark toggles it off (see the
 * `sameMark` check in useMarkSystem), which is the clear affordance.
 */
export function markForTool(tool, color, shape) {
  if (tool === 'delete') return { type: 'delete' };
  if (tool === 'shape') return { type: shape, color }; // shape is 'box' | 'circle'
  if (COLOR_TOOLS.has(tool)) return { type: tool, color };
  return { type: tool };
}

/** Two marks are the same if type and colour match. */
export function sameMark(a, b) {
  if (!a || !b) return false;
  return a.type === b.type && (a.color || null) === (b.color || null);
}

/** Reversible single-occurrence change. `domain` routes it in the unified history. */
export function setMarkAction(occurrenceId, from, to) {
  return { type: 'SET_MARK', domain: 'marks', occurrenceId, from: from || null, to: to || null };
}

/** Reversible many-occurrence change — one entry (one undo step). */
export function setManyAction(changes) {
  return { type: 'SET_MANY', domain: 'marks', changes };
}

export function marksReducer(state, action) {
  switch (action.type) {
    case 'SET_MARK': {
      const cur = state[action.occurrenceId];
      if (action.to == null) {
        if (cur === undefined) return state; // nothing to clear — preserve ref (no-op)
        const next = { ...state };
        delete next[action.occurrenceId];
        return next;
      }
      if (sameMark(cur, action.to)) return state; // already this mark — no-op
      return { ...state, [action.occurrenceId]: action.to };
    }
    case 'SET_MANY': {
      const next = { ...state };
      for (const change of action.changes) {
        if (change.to == null) delete next[change.occurrenceId];
        else next[change.occurrenceId] = change.to;
      }
      return next;
    }
    case 'RESET':
      return action.marks || {};
    default:
      return state;
  }
}

/** Invert an action — action-history (step 5) will use this for undo. */
export function invertAction(action) {
  switch (action.type) {
    case 'SET_MARK':
      return setMarkAction(action.occurrenceId, action.to, action.from);
    case 'SET_MANY':
      return setManyAction(
        action.changes.map((c) => ({ occurrenceId: c.occurrenceId, to: c.from, from: c.to }))
      );
    default:
      return action;
  }
}
