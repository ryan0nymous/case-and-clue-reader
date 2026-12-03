import { useCallback, useRef } from 'react';
import { markForTool, sameMark, setManyAction } from './marksReducer.js';

/**
 * Swipe-to-mark: drag a finger (or mouse) horizontally across suspect names to
 * mark them, like drawing a line through words on paper. A whole stroke commits
 * as ONE undo step (SET_MANY), matching the "bulk action = one entry" rule.
 *
 * Axis handling is delegated to the browser via `touch-action: pan-y` on the
 * surface (set in CSS): VERTICAL drags scroll natively; HORIZONTAL drags are
 * delivered here as pointer events and never scroll. We still confirm horizontal
 * dominance before claiming the gesture, and bail (reverting any preview) if the
 * browser cancels the pointer because it decided the gesture was a scroll.
 *
 * Live feedback is applied by toggling the same mark--* classes directly on the
 * crossed word during the drag — so the ~440 memoised words are NOT re-rendered
 * on every move. The single SET_MANY on release then makes React the source of
 * truth again; it reconciles className on the (few) painted words.
 *
 * Tap-to-mark (SuspectRun) is untouched: a still touch never moves, so no stroke
 * is claimed and its own tap handler fires as before.
 *
 * @param {{ marksRef, toolRef, highlightColorRef, markColorRef, shapeRef, dispatch }} refs  live refs from useMarkSystem
 * @returns {(node: HTMLElement|null) => void} a callback ref for the scroll surface
 */
const AXIS_THRESHOLD = 8; // px before we decide horizontal-vs-vertical
const SAMPLE_STEP = 10; // px between hit-tests, so a fast drag skips no words

function previewClasses(to) {
  if (!to) return [];
  const cls = [`mark--${to.type}`];
  if (to.color) cls.push(`mark-color--${to.color}`);
  return cls;
}

function wordAt(x, y) {
  const el = document.elementFromPoint(x, y);
  return el && el.closest ? el.closest('.mark-target') : null;
}

export function usePaintStroke({
  marksRef,
  toolRef,
  highlightColorRef,
  markColorRef,
  shapeRef,
  dispatch,
}) {
  const surfaceRef = useRef(null);
  const stroke = useRef(null);

  // Try to mark the word under a single point, recording the change + a live
  // class preview. No-ops (already this mark, or clearing an empty cell) are skipped.
  const paintWord = useCallback((el, s) => {
    const occurrenceId = el.getAttribute('data-occurrence-id');
    if (!occurrenceId || s.changes.has(occurrenceId)) return;
    const from = marksRef.current[occurrenceId] || null;
    const t = toolRef.current;
    const color = t === 'highlight' ? highlightColorRef.current : markColorRef.current;
    const to = markForTool(t, color, shapeRef.current);
    if (sameMark(from, to)) return; // already this exact mark — don't toggle off mid-stroke
    if (!from && !to) return; // erasing an unmarked word — nothing to do

    s.changes.set(occurrenceId, { occurrenceId, from, to });

    // Live preview: mutate classList directly (reverted on cancel; reconciled by
    // React's re-render on commit).
    const added = [];
    const removed = [];
    if (to == null) {
      for (const c of Array.from(el.classList)) {
        if (c.startsWith('mark--') || c.startsWith('mark-color--')) {
          el.classList.remove(c);
          removed.push(c);
        }
      }
    } else {
      for (const c of previewClasses(to)) {
        if (!el.classList.contains(c)) {
          el.classList.add(c);
          added.push(c);
        }
      }
    }
    s.preview.push({ el, added, removed });
  }, [marksRef, toolRef, highlightColorRef, markColorRef, shapeRef]);

  const revertPreview = useCallback((s) => {
    for (const { el, added, removed } of s.preview) {
      for (const c of added) el.classList.remove(c);
      for (const c of removed) el.classList.add(c);
    }
  }, []);

  const onPointerDown = useCallback((e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    stroke.current = {
      x0: e.clientX,
      y0: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      axis: null,
      pointerId: e.pointerId,
      changes: new Map(),
      preview: [],
    };
  }, []);

  const onPointerMove = useCallback((e) => {
    const s = stroke.current;
    if (!s || e.pointerId !== s.pointerId) return;

    // Before a stroke commits to painting, a button-less move is just hover (or a
    // stray post-release move) — never start a paint from it. (e.buttons is the
    // reliable pressed-button bitmask on move events; e.button is -1 on every move by
    // spec. Touch keeps buttons=1 for the whole drag, so this only filters mouse hover.)
    if (s.axis === null && e.buttons === 0) {
      stroke.current = null;
      return;
    }

    if (s.axis === null) {
      const dx = e.clientX - s.x0;
      const dy = e.clientY - s.y0;
      if (Math.abs(dx) < AXIS_THRESHOLD && Math.abs(dy) < AXIS_THRESHOLD) return;
      if (Math.abs(dx) <= Math.abs(dy)) {
        // vertical — let it scroll; stop tracking this gesture
        stroke.current = null;
        return;
      }
      s.axis = 'h';
      // Keep receiving moves even if the finger drifts off the surface.
      const node = surfaceRef.current;
      if (node && node.setPointerCapture) {
        try {
          node.setPointerCapture(e.pointerId);
        } catch {
          /* capture is best-effort */
        }
      }
    }

    // Interpolate between the last sample and this one so a fast flick marks
    // every word it crossed, not just where pointermove happened to fire.
    const fromX = s.lastX;
    const fromY = s.lastY;
    const dist = Math.hypot(e.clientX - fromX, e.clientY - fromY);
    const steps = Math.max(1, Math.ceil(dist / SAMPLE_STEP));
    for (let i = 1; i <= steps; i++) {
      const x = fromX + ((e.clientX - fromX) * i) / steps;
      const y = fromY + ((e.clientY - fromY) * i) / steps;
      const word = wordAt(x, y);
      if (word) paintWord(word, s);
    }
    s.lastX = e.clientX;
    s.lastY = e.clientY;
  }, [paintWord]);

  const onPointerUp = useCallback((e) => {
    const s = stroke.current;
    if (!s || e.pointerId !== s.pointerId) return;
    stroke.current = null;
    if (s.changes.size > 0) {
      dispatch(setManyAction(Array.from(s.changes.values())));
    }
  }, [dispatch]);

  const onPointerCancel = useCallback((e) => {
    const s = stroke.current;
    if (!s || e.pointerId !== s.pointerId) return;
    stroke.current = null;
    revertPreview(s); // gesture became a scroll — undo the visual preview
  }, [revertPreview]);

  // Callback ref: (de)register native listeners as the surface node mounts/unmounts.
  // Pointer events (not touch) so the same path serves mouse + touch; passive is
  // fine because axis handling is delegated to CSS touch-action, not preventDefault.
  return useCallback(
    (node) => {
      const prev = surfaceRef.current;
      if (prev) {
        prev.removeEventListener('pointerdown', onPointerDown);
        prev.removeEventListener('pointermove', onPointerMove);
        prev.removeEventListener('pointerup', onPointerUp);
        prev.removeEventListener('pointercancel', onPointerCancel);
      }
      surfaceRef.current = node;
      if (node) {
        node.addEventListener('pointerdown', onPointerDown);
        node.addEventListener('pointermove', onPointerMove);
        node.addEventListener('pointerup', onPointerUp);
        node.addEventListener('pointercancel', onPointerCancel);
      }
    },
    [onPointerDown, onPointerMove, onPointerUp, onPointerCancel]
  );
}
