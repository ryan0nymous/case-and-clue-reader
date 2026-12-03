/**
 * Word-search solve state: the rings a reader draws and the words they tick off.
 *
 * State: { [gridKey]: { rings: { [ringId]: ring }, ticks: { [WORD]: true },
 *                       circles: { ["r.c"]: true } } }
 *   gridKey = `p{pageNumber}-{blockId}`
 *   ring    = { id, r1, c1, r2, c2, color }   (0-indexed cells; a straight line in one of
 *                                              the 8 directions, endpoints inclusive)
 *   circles = single letters the reader has circled (a pen circle round one letter, as in
 *             the paperback; separate from rings, which cover whole words)
 *
 * The same line drawn either way round is ONE ring (the id sorts its endpoints), so ringing
 * a word twice is a no-op rather than a duplicate. Actions are plain, reversible data, the
 * same contract as mark-system and exclusion-regions, so action-history can undo/redo them
 * and persistence can save them unchanged.
 *
 * Design law: nothing here knows where the listed words are. A ring is just a line the
 * reader drew; a tick is just a word the reader ticked. The app never checks either.
 */

export const RING_COLORS = ['yellow', 'green', 'blue', 'pink'];

export function ringId(r1, c1, r2, c2) {
  const a = `${r1}.${c1}`;
  const b = `${r2}.${c2}`;
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

export function addRingAction(gridKey, ring) {
  return { type: 'ADD_RING', domain: 'rings', gridKey, ring };
}

export function removeRingAction(gridKey, ring) {
  return { type: 'REMOVE_RING', domain: 'rings', gridKey, ring };
}

export function setTickAction(gridKey, word, from, to) {
  return { type: 'SET_TICK', domain: 'rings', gridKey, word, from: !!from, to: !!to };
}

export function cellKey(r, c) {
  return `${r}.${c}`;
}

export function setCircleAction(gridKey, cell, from, to) {
  return { type: 'SET_CIRCLE', domain: 'rings', gridKey, cell, from: !!from, to: !!to };
}

// Entries saved before circles existed have no `circles`; treat that as none.
function entry(state, gridKey) {
  const e = state[gridKey] || { rings: {}, ticks: {} };
  return e.circles ? e : { ...e, circles: {} };
}

export function ringsReducer(state = {}, action) {
  const e = entry(state, action.gridKey);
  switch (action.type) {
    case 'ADD_RING': {
      if (e.rings[action.ring.id]) return state;
      return { ...state, [action.gridKey]: { ...e, rings: { ...e.rings, [action.ring.id]: action.ring } } };
    }
    case 'REMOVE_RING': {
      if (!e.rings[action.ring.id]) return state;
      const rings = { ...e.rings };
      delete rings[action.ring.id];
      return { ...state, [action.gridKey]: { ...e, rings } };
    }
    case 'SET_TICK': {
      if (!!e.ticks[action.word] === action.to) return state;
      const ticks = { ...e.ticks };
      if (action.to) ticks[action.word] = true;
      else delete ticks[action.word];
      return { ...state, [action.gridKey]: { ...e, ticks } };
    }
    case 'SET_CIRCLE': {
      if (!!e.circles[action.cell] === action.to) return state;
      const circles = { ...e.circles };
      if (action.to) circles[action.cell] = true;
      else delete circles[action.cell];
      return { ...state, [action.gridKey]: { ...e, circles } };
    }
    default:
      return state;
  }
}

export function invertRingAction(action) {
  switch (action.type) {
    case 'ADD_RING':
      return { ...action, type: 'REMOVE_RING' };
    case 'REMOVE_RING':
      return { ...action, type: 'ADD_RING' };
    case 'SET_TICK':
    case 'SET_CIRCLE':
      return { ...action, from: action.to, to: action.from };
    default:
      return action;
  }
}

/** Every cell a ring covers, endpoints included. */
export function ringCells(ring) {
  const dr = Math.sign(ring.r2 - ring.r1);
  const dc = Math.sign(ring.c2 - ring.c1);
  const len = Math.max(Math.abs(ring.r2 - ring.r1), Math.abs(ring.c2 - ring.c1));
  const out = [];
  for (let i = 0; i <= len; i++) out.push([ring.r1 + i * dr, ring.c1 + i * dc]);
  return out;
}

/**
 * Snap a drag from (r0,c0) towards (r,c) onto the nearest of the 8 directions, clamped to the
 * grid. A ruler, not a hint: it straightens the line and nothing else.
 */
export function snapLine(r0, c0, r, c, rows, cols) {
  const dr = r - r0;
  const dc = c - c0;
  if (!dr && !dc) return { r1: r0, c1: c0 };
  const oct = Math.round(Math.atan2(dr, dc) / (Math.PI / 4));
  const sdr = Math.round(Math.sin((oct * Math.PI) / 4));
  const sdc = Math.round(Math.cos((oct * Math.PI) / 4));
  let len;
  if (sdr === 0) len = Math.abs(dc);
  else if (sdc === 0) len = Math.abs(dr);
  else len = Math.round((Math.abs(dr) + Math.abs(dc)) / 2);
  const inside = (L) => {
    const rr = r0 + sdr * L;
    const cc = c0 + sdc * L;
    return rr >= 0 && rr < rows && cc >= 0 && cc < cols;
  };
  while (len > 0 && !inside(len)) len -= 1;
  return { r1: r0 + sdr * len, c1: c0 + sdc * len };
}
