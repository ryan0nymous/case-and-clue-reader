import { useRef } from 'react';

/**
 * Minimal horizontal-swipe detector for page turns.
 *
 * Deliberately does NOT call preventDefault, and only fires when the gesture is
 * horizontal-dominant — so vertical scrolling of a tall grid page keeps working.
 * Uses plain touch events (fully supported on iOS 16.7.16).
 *
 * @returns {{ onTouchStart: Function, onTouchEnd: Function }} spread onto the scroll element.
 */
export function useSwipe({ onSwipeLeft, onSwipeRight, threshold = 45 }) {
  const start = useRef(null);

  const onTouchStart = (e) => {
    const t = e.changedTouches[0];
    start.current = { x: t.clientX, y: t.clientY, t: Date.now() };
  };

  const onTouchEnd = (e) => {
    if (!start.current) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.current.x;
    const dy = t.clientY - start.current.y;
    const dt = Date.now() - start.current.t;
    start.current = null;
    // Horizontal-dominant, far enough, quick enough — otherwise treat as scroll/tap.
    if (Math.abs(dx) > Math.abs(dy) * 1.5 && Math.abs(dx) > threshold && dt < 800) {
      if (dx < 0) onSwipeLeft && onSwipeLeft();
      else onSwipeRight && onSwipeRight();
    }
  };

  return { onTouchStart, onTouchEnd };
}
