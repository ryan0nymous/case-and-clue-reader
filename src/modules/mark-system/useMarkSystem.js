import { useCallback, useEffect, useRef, useState } from 'react';
import {
  HIGHLIGHT_COLORS,
  MARK_COLORS,
  SHAPES,
  markForTool,
  sameMark,
  setMarkAction,
} from './marksReducer.js';
import { usePaintStroke } from './usePaintStroke.js';
import { soundEngine } from '../sound/soundEngine.js';

/**
 * Marking behaviour, CONTROLLED by action-history.
 *
 * Mark STATE and its `dispatch` come from `useActionHistory` (the single source of
 * truth for undo/redo). This hook owns only the ephemeral, non-undoable UI bits:
 * which tool/colour/shape is selected, and the tap-vs-swipe gesture ref.
 *
 * TWO colour states, because the palettes are disjoint: Highlight uses its own soft
 * pastels (`highlightColor`); the line/ring tools — cross-out, underline, shape — use
 * the saturated palette (`markColor`) shared with bookmark tabs. The active tool picks
 * which one applies.
 *
 * `applyTool` stays referentially STABLE (reads everything via refs; `dispatch` is
 * stable) so `SuspectRun` remains memoised — a tap re-renders only the tapped word.
 *
 * @param {{ marks: object, dispatch: Function }} store  from useActionHistory
 */
export function useMarkSystem({ marks, dispatch }) {
  const [tool, setTool] = useState('crossout');
  const [highlightColor, setHighlightColor] = useState(HIGHLIGHT_COLORS[0].id);
  const [markColor, setMarkColor] = useState(MARK_COLORS[0].id);
  const [shape, setShape] = useState(SHAPES[0].id);
  const gestureRef = useRef(null);

  const marksRef = useRef(marks);
  const toolRef = useRef(tool);
  const highlightColorRef = useRef(highlightColor);
  const markColorRef = useRef(markColor);
  const shapeRef = useRef(shape);
  useEffect(() => {
    marksRef.current = marks;
  }, [marks]);
  useEffect(() => {
    toolRef.current = tool;
  }, [tool]);
  useEffect(() => {
    highlightColorRef.current = highlightColor;
  }, [highlightColor]);
  useEffect(() => {
    markColorRef.current = markColor;
  }, [markColor]);
  useEffect(() => {
    shapeRef.current = shape;
  }, [shape]);

  const applyTool = useCallback(
    (occurrenceId) => {
      const t = toolRef.current;
      const color = t === 'highlight' ? highlightColorRef.current : markColorRef.current;
      const from = marksRef.current[occurrenceId] || null;
      let to = markForTool(t, color, shapeRef.current);

      if (to && sameMark(from, to)) to = null; // toggle off
      if (!from && !to) return;

      dispatch(setMarkAction(occurrenceId, from, to));
      // Audio cue: a soft pluck when a mark lands, a neutral tick when one is cleared.
      // No-op unless the title opts into sound and the reader enabled it.
      soundEngine.play(to ? 'mark' : 'erase');
    },
    [dispatch]
  );

  // Swipe-to-mark: a callback ref for the reader's scroll surface. Reads the same
  // live refs so it stays consistent with tap-marking and keeps SuspectRun memoised.
  const paintSurfaceRef = usePaintStroke({
    marksRef,
    toolRef,
    highlightColorRef,
    markColorRef,
    shapeRef,
    dispatch,
  });

  return {
    marks,
    applyTool,
    tool,
    setTool,
    highlightColor,
    setHighlightColor,
    markColor,
    setMarkColor,
    shape,
    setShape,
    gestureRef,
    paintSurfaceRef,
    markedCount: Object.keys(marks).length,
  };
}
