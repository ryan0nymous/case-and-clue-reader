import { memo, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { WordSearchContext } from './WordSearchContext.js';
import {
  RING_COLORS,
  addRingAction,
  cellKey,
  removeRingAction,
  ringCells,
  ringId,
  setCircleAction,
  setTickAction,
  snapLine,
} from './ringsReducer.js';

const EMPTY = { rings: {}, ticks: {}, circles: {} };
// How long a finger must rest on a letter before a drag rings a word instead of scrolling.
const HOLD_MS = 220;
// A finger that moves further than this before the hold is a scroll, not a tap or a ring.
const SLOP_PX = 8;

/**
 * A word-search page (block type "letter-grid"): the letter grid, the reader's marks drawn
 * under the letters, and the word list to tick off.
 *
 * Three gestures, so the page still scrolls on a phone (touch-action stays scrollable):
 *   - swipe: scrolls the page as usual, even when it starts on the grid;
 *   - tap a letter: circles it (tap again to remove the circle);
 *   - press and hold, then drag: rings a word. The ring snaps to the nearest of the 8
 *     directions and is committed on release. Once the hold has engaged, touchmove is
 *     cancelled so the page can't scroll mid-ring (iOS honours a non-passive touchmove
 *     preventDefault before scrolling starts).
 * A mouse needs no hold: drag rings, click circles. With Erase on, a tap removes the circle on
 * that letter, or else the newest ring through it. Everything goes through action-history,
 * so it undoes and persists like marks.
 *
 * `block.sample` renders a static worked example for the rules page (show-and-demonstrate):
 * fixed `demoRings` and `demoCircles`, no interaction, no state.
 */
export const LetterGrid = memo(function LetterGrid({ block, page }) {
  const ctx = useContext(WordSearchContext);
  const rows = block.grid.length;
  const cols = block.grid[0].length;
  const gridKey = `p${page.pageNumber}-${block.id}`;
  const interactive = !!ctx && !block.sample;
  const state = (interactive && ctx.rings[gridKey]) || EMPTY;
  const circles = block.sample
    ? Object.fromEntries((block.demoCircles || []).map(([r, c]) => [cellKey(r, c), true]))
    : state.circles || {};

  const rings = block.sample
    ? (block.demoRings || []).map(([r1, c1, r2, c2], i) => ({
        id: `demo${i}`, r1, c1, r2, c2, color: RING_COLORS[i % RING_COLORS.length],
      }))
    : Object.values(state.rings);

  const [drag, setDrag] = useState(null);
  const [erase, setErase] = useState(false);
  const boxRef = useRef(null);
  const live = useRef({});
  live.current = { rings, circles, erase, ctx, gridKey };

  const cellAt = useCallback(
    (x, y) => {
      const rect = boxRef.current.getBoundingClientRect();
      const c = Math.floor(((x - rect.left) / rect.width) * cols);
      const r = Math.floor(((y - rect.top) / rect.height) * rows);
      return [Math.min(rows - 1, Math.max(0, r)), Math.min(cols - 1, Math.max(0, c))];
    },
    [rows, cols]
  );

  useEffect(() => {
    const node = boxRef.current;
    if (!interactive || !node) return undefined;
    // g = the gesture in progress: { pointerId, r0, c0, x0, y0, ringing, timer }
    let g = null;

    const reset = () => {
      if (g && g.timer) clearTimeout(g.timer);
      g = null;
      setDrag(null);
    };

    const startRinging = () => {
      if (!g) return;
      g.ringing = true;
      try {
        node.setPointerCapture(g.pointerId);
      } catch {
        /* best-effort */
      }
      setDrag({ r1: g.r0, c1: g.c0, r2: g.r0, c2: g.c0 });
    };

    const tapAt = (r, c) => {
      const { rings: current, circles: circ, erase: erasing, ctx: c2, gridKey: key } = live.current;
      const k = cellKey(r, c);
      if (erasing) {
        if (circ[k]) {
          c2.dispatch(setCircleAction(key, k, true, false));
          return;
        }
        const hit = [...current].reverse().find((rg) => ringCells(rg).some(([rr, cc]) => rr === r && cc === c));
        if (hit) c2.dispatch(removeRingAction(key, hit));
        return;
      }
      c2.dispatch(setCircleAction(key, k, !!circ[k], !circ[k]));
    };

    const down = (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (g) reset();
      e.stopPropagation();
      const [r, c] = cellAt(e.clientX, e.clientY);
      g = { pointerId: e.pointerId, r0: r, c0: c, x0: e.clientX, y0: e.clientY, ringing: false, timer: null };
      if (e.pointerType === 'mouse') startRinging();
      else g.timer = setTimeout(startRinging, HOLD_MS);
    };

    const move = (e) => {
      if (!g || e.pointerId !== g.pointerId) return;
      if (!g.ringing) {
        // Moving before the hold engaged means the reader is scrolling: step aside.
        if (Math.hypot(e.clientX - g.x0, e.clientY - g.y0) > SLOP_PX) reset();
        return;
      }
      e.stopPropagation();
      const [r, c] = cellAt(e.clientX, e.clientY);
      const end = snapLine(g.r0, g.c0, r, c, rows, cols);
      setDrag({ r1: g.r0, c1: g.c0, r2: end.r1, c2: end.c1 });
    };

    const up = (e) => {
      if (!g || e.pointerId !== g.pointerId) return;
      e.stopPropagation();
      const [r, c] = cellAt(e.clientX, e.clientY);
      const end = snapLine(g.r0, g.c0, r, c, rows, cols);
      const stayed = end.r1 === g.r0 && end.c1 === g.c0;
      if (stayed) {
        tapAt(g.r0, g.c0);
      } else if (g.ringing && !live.current.erase) {
        const { rings: current, ctx: c2, gridKey: key } = live.current;
        const id = ringId(g.r0, g.c0, end.r1, end.c1);
        const color = RING_COLORS[current.length % RING_COLORS.length];
        c2.dispatch(addRingAction(key, { id, r1: g.r0, c1: g.c0, r2: end.r1, c2: end.c1, color }));
      }
      reset();
    };

    // The browser took the gesture (it started scrolling): drop it without marking.
    const cancel = () => reset();

    // Once ringing, stop the page scrolling under the finger. Must be non-passive.
    const touchMove = (e) => {
      if (g && g.ringing && e.cancelable) e.preventDefault();
    };

    node.addEventListener('pointerdown', down);
    node.addEventListener('pointermove', move);
    node.addEventListener('pointerup', up);
    node.addEventListener('pointercancel', cancel);
    node.addEventListener('touchmove', touchMove, { passive: false });
    return () => {
      reset();
      node.removeEventListener('pointerdown', down);
      node.removeEventListener('pointermove', move);
      node.removeEventListener('pointerup', up);
      node.removeEventListener('pointercancel', cancel);
      node.removeEventListener('touchmove', touchMove);
    };
  }, [interactive, cellAt, rows, cols]);

  const toggleTick = (word) => {
    if (!interactive) return;
    const on = !!state.ticks[word];
    ctx.dispatch(setTickAction(gridKey, word, on, !on));
  };

  const line = (rg, cls) => (
    <line
      key={rg.id}
      className={cls}
      x1={rg.c1 + 0.5}
      y1={rg.r1 + 0.5}
      x2={rg.c2 + 0.5}
      y2={rg.r2 + 0.5}
    />
  );
  const circleKeys = Object.keys(circles);

  return (
    <figure className={`ws${block.sample ? ' ws--sample' : ''}${erase ? ' ws--erase' : ''}`}>
      <div
        ref={boxRef}
        className="ws-box"
        style={{ '--ws-cols': cols, '--ws-rows': rows }}
        role="img"
        aria-label={`Word search, ${cols} letters across and ${rows} down`}
      >
        <svg className="ws-rings" viewBox={`0 0 ${cols} ${rows}`} preserveAspectRatio="none" aria-hidden="true">
          {rings.map((rg) => line(rg, `ws-ring ws-ring--${rg.color}`))}
          {drag && line({ ...drag, id: 'drag' }, 'ws-ring ws-ring--drag')}
          {circleKeys.map((k) => {
            const [r, c] = k.split('.').map(Number);
            return <circle key={`c${k}`} className="ws-circle" cx={c + 0.5} cy={r + 0.5} r={0.42} />;
          })}
        </svg>
        <div className="ws-letters" aria-hidden="true">
          {block.grid.map((row, r) =>
            row.split('').map((ch, c) => (
              <span key={`${r}-${c}`} className="ws-cell">
                {ch}
              </span>
            ))
          )}
        </div>
      </div>
      {block.label && <figcaption className="ws-caption">{block.label}</figcaption>}
      {interactive && (
        <div className="ws-tools">
          <button
            type="button"
            className={`ws-erase${erase ? ' is-on' : ''}`}
            aria-pressed={erase}
            onClick={() => setErase((v) => !v)}
          >
            {erase ? 'Erase: on' : 'Erase'}
          </button>
          <span className="ws-count">
            {Object.keys(state.rings).length} ringed · {circleKeys.length} circled
          </span>
        </div>
      )}
      <ul className="ws-list">
        {(block.wordList || []).map((w) => (
          <li key={w}>
            <button
              type="button"
              className={`ws-word${state.ticks[w] ? ' is-ticked' : ''}`}
              onClick={() => toggleTick(w)}
              disabled={!interactive}
              aria-pressed={!!state.ticks[w]}
            >
              {w}
            </button>
          </li>
        ))}
      </ul>
    </figure>
  );
});
