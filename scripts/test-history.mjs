/* Pure-logic test of the unified undo/redo stack (no React, no browser).
 * Exercises a MIXED stream of mark + region actions on one history. */
import assert from 'node:assert';
import { historyReducer, initialHistory } from '../src/modules/action-history/historyReducer.js';
import { setMarkAction, setManyAction } from '../src/modules/mark-system/marksReducer.js';
import { addRegionAction } from '../src/modules/exclusion-regions/regionsReducer.js';
import {
  addRingAction,
  removeRingAction,
  setTickAction,
  setCircleAction,
  cellKey,
  ringId,
  ringCells,
  snapLine,
} from '../src/modules/word-search/ringsReducer.js';

const DO = (h, action) => historyReducer(h, { type: 'DO', action });
const UNDO = (h) => historyReducer(h, { type: 'UNDO' });
const REDO = (h) => historyReducer(h, { type: 'REDO' });

let h = initialHistory;
let pass = 0;
const check = (label, cond) => {
  assert.ok(cond, 'FAILED: ' + label);
  pass++;
};

// 1) Mixed stream: mark, exclude chapter, highlight
h = DO(h, setMarkAction('occ1', null, { type: 'crossout' }));
h = DO(h, addRegionAction({ kind: 'chapter', chapterId: 'ch3' }));
h = DO(h, setMarkAction('occ2', null, { type: 'highlight', color: 'green' }));
check('3 actions recorded', h.past.length === 3);
check('occ1 crossout', h.present.marks.occ1.type === 'crossout');
check('occ2 highlight green', h.present.marks.occ2.color === 'green');
check('chapter excluded', !!h.present.regions['ch:ch3']);

// 2) Undo peels back in order across BOTH domains
h = UNDO(h); check('undo removes highlight (region stays)', !h.present.marks.occ2 && !!h.present.regions['ch:ch3']);
h = UNDO(h); check('undo removes region (mark stays)', !h.present.regions['ch:ch3'] && !!h.present.marks.occ1);
h = UNDO(h); check('undo removes first mark -> empty', !h.present.marks.occ1);
check('nothing left in present', Object.keys(h.present.marks).length === 0 && Object.keys(h.present.regions).length === 0);
check('future has 3 to redo', h.future.length === 3);

// 3) Redo restores everything
h = REDO(h); h = REDO(h); h = REDO(h);
check('redo restores marks', h.present.marks.occ1 && h.present.marks.occ2);
check('redo restores region', !!h.present.regions['ch:ch3']);
check('future empty after full redo', h.future.length === 0);

// 4) New action after undo truncates redo
h = UNDO(h); check('one in future', h.future.length === 1);
h = DO(h, setMarkAction('occ3', null, { type: 'underline' }));
check('redo truncated by new action', h.future.length === 0);

// 5) Bulk = ONE undo entry
let hb = initialHistory;
hb = DO(hb, setManyAction([
  { occurrenceId: 'a', from: null, to: { type: 'crossout' } },
  { occurrenceId: 'b', from: null, to: { type: 'crossout' } },
  { occurrenceId: 'c', from: null, to: { type: 'crossout' } },
]));
check('bulk set 3 marks', Object.keys(hb.present.marks).length === 3);
check('bulk = one entry', hb.past.length === 1);
hb = UNDO(hb);
check('one undo clears all 3', Object.keys(hb.present.marks).length === 0);

// 6) No-op guard: same mark re-applied then a real toggle-off round-trips
let hn = initialHistory;
hn = DO(hn, setMarkAction('x', null, null)); // null->null, no change
check('no-op created no entry', hn.past.length === 0);

// 7) Toggle a mark on then off, undo both
let ht = initialHistory;
ht = DO(ht, setMarkAction('y', null, { type: 'crossout' }));
ht = DO(ht, setMarkAction('y', { type: 'crossout' }, null)); // toggle off
check('toggled off', !ht.present.marks.y);
ht = UNDO(ht); check('undo restores the mark', ht.present.marks.y.type === 'crossout');
ht = UNDO(ht); check('undo removes it again', !ht.present.marks.y);

// 8) Word-search rings + ticks ride the same stack
const G = 'p15-P15-grid';
const ring = { id: ringId(2, 3, 2, 7), r1: 2, c1: 3, r2: 2, c2: 7, color: 'yellow' };
let hr = initialHistory;
hr = DO(hr, addRingAction(G, ring));
check('ring added', !!hr.present.rings[G].rings[ring.id]);
hr = DO(hr, addRingAction(G, { ...ring, r1: 2, c1: 7, r2: 2, c2: 3 }));
check('same line drawn backwards is a no-op', hr.past.length === 1);
check('ring id ignores direction', ringId(2, 7, 2, 3) === ring.id);
hr = DO(hr, setTickAction(G, 'PINK', false, true));
check('tick set', hr.present.rings[G].ticks.PINK === true);
hr = DO(hr, setMarkAction('occ9', null, { type: 'crossout' }));
hr = UNDO(hr); hr = UNDO(hr);
check('undo crosses domains: tick gone, ring stays', !hr.present.rings[G].ticks.PINK && !!hr.present.rings[G].rings[ring.id]);
hr = UNDO(hr);
check('undo removes the ring', !hr.present.rings[G].rings[ring.id]);
hr = REDO(hr); hr = REDO(hr);
check('redo restores ring and tick', !!hr.present.rings[G].rings[ring.id] && hr.present.rings[G].ticks.PINK);
hr = DO(hr, removeRingAction(G, ring));
hr = UNDO(hr);
check('erasing a ring undoes', !!hr.present.rings[G].rings[ring.id]);
// A session saved before rings existed hydrates and still accepts rings
let old = historyReducer(initialHistory, { type: 'HYDRATE', history: { present: { marks: {}, regions: {} }, past: [], future: [] } });
old = DO(old, addRingAction(G, ring));
check('old session without rings accepts a ring', !!old.present.rings[G].rings[ring.id]);

// 8b) Single-letter circles: toggle, undo, and old entries without `circles`
let hc = initialHistory;
hc = DO(hc, setCircleAction(G, cellKey(1, 3), false, true));
check('circle set', hc.present.rings[G].circles['1.3'] === true);
hc = DO(hc, setCircleAction(G, cellKey(1, 3), false, true));
check('circling an already circled letter is a no-op', hc.past.length === 1);
hc = DO(hc, setCircleAction(G, cellKey(1, 3), true, false));
check('circle removed', !hc.present.rings[G].circles['1.3']);
hc = UNDO(hc);
check('undo brings the circle back', hc.present.rings[G].circles['1.3'] === true);
let hOld = historyReducer(initialHistory, { type: 'HYDRATE', history: { present: { marks: {}, regions: {}, rings: { [G]: { rings: {}, ticks: {} } } }, past: [], future: [] } });
hOld = DO(hOld, setCircleAction(G, cellKey(0, 0), false, true));
check('a saved grid from before circles accepts a circle', hOld.present.rings[G].circles['0.0'] === true);

// 9) Snapping: a drag lands on one of the 8 directions, inside the grid
const s1 = snapLine(5, 5, 6, 9, 11, 11); // 14 degrees: nearer horizontal than diagonal
check('shallow drag snaps horizontal', s1.r1 === 5 && s1.c1 === 9);
const s2 = snapLine(5, 5, 8, 9, 11, 11);
check('near-diagonal drag snaps diagonal', s2.r1 - 5 === s2.c1 - 5 && s2.r1 > 5);
const s3 = snapLine(9, 9, 15, 15, 11, 11);
check('diagonal clamps to the grid', s3.r1 === 10 && s3.c1 === 10);
check('ringCells covers endpoints', ringCells({ r1: 0, c1: 0, r2: 2, c2: 2 }).length === 3);

console.log(`✓ all ${pass} history assertions passed`);
