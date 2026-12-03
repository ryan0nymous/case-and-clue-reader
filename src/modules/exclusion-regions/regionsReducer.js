/**
 * Exclusion-region state core.
 *
 * A region rules out CANDIDATE POSITIONS, not suspects. (The killer is a specific
 * occurrence — one name on one page — so "the killer isn't in a chapter with X" removes
 * a swath of the book, it doesn't eliminate a named suspect.) This is why exclusions
 * are their own layer rather than per-occurrence marks: one page/chapter can hold
 * thousands of names, and the reader's intent is "nothing here", stored as ONE record.
 *
 * State: { [regionId]: region }. A region is one of:
 *   { id, kind:'page',    page }
 *   { id, kind:'chapter', chapterId }
 *   { id, kind:'range',   start, end, label? }
 *
 * Actions are plain, reversible data (add carries the region; remove carries the whole
 * region so it can be re-added) so action-history (step 5) can wrap them and
 * persistence (step 8) can serialize them unchanged — same contract as mark-system.
 */

export function regionId(region) {
  switch (region.kind) {
    case 'page':
      return `pg:${region.page}`;
    case 'chapter':
      return `ch:${region.chapterId}`;
    case 'range':
      return `rg:${region.start}-${region.end}`;
    default:
      return `x:${JSON.stringify(region)}`;
  }
}

export function makeRegion(region) {
  return { ...region, id: regionId(region) };
}

export function addRegionAction(region) {
  return { type: 'ADD_REGION', domain: 'regions', region: makeRegion(region) };
}

export function removeRegionAction(region) {
  // Keep the full region so the action can be inverted (re-added) losslessly.
  return { type: 'REMOVE_REGION', domain: 'regions', region: makeRegion(region) };
}

export function regionsReducer(state, action) {
  switch (action.type) {
    case 'ADD_REGION':
      // Idempotent: excluding the same region twice is a no-op (preserve ref).
      if (state[action.region.id]) return state;
      return { ...state, [action.region.id]: action.region };
    case 'REMOVE_REGION': {
      if (!state[action.region.id]) return state; // not present — no-op
      const next = { ...state };
      delete next[action.region.id];
      return next;
    }
    case 'RESET':
      return action.regions || {};
    default:
      return state;
  }
}

export function invertRegionAction(action) {
  switch (action.type) {
    case 'ADD_REGION':
      return { type: 'REMOVE_REGION', domain: 'regions', region: action.region };
    case 'REMOVE_REGION':
      return { type: 'ADD_REGION', domain: 'regions', region: action.region };
    default:
      return action;
  }
}

/** [startPage, endPage] a region covers, resolving chapterId against the book. */
export function resolveRegionRange(region, book) {
  if (region.kind === 'page') return [region.page, region.page];
  if (region.kind === 'range') return [region.start, region.end];
  if (region.kind === 'chapter') {
    const ch = book.chapters.find((c) => c.id === region.chapterId);
    return ch ? [ch.startPage, ch.endPage] : [0, -1];
  }
  return [0, -1];
}

/** Regions (array) that cover a given page number. */
export function coveringRegions(regionsMap, page, book) {
  return Object.values(regionsMap).filter((r) => {
    const [start, end] = resolveRegionRange(r, book);
    return page >= start && page <= end;
  });
}

export function isPageExcluded(regionsMap, page, book) {
  return coveringRegions(regionsMap, page, book).length > 0;
}

/** Human label for a region, e.g. "Chapter I", "page 3", "pages 37–47". */
export function regionLabel(region, book) {
  if (region.kind === 'page') return `page ${region.page}`;
  if (region.kind === 'range') {
    return region.label || `pages ${region.start}–${region.end}`;
  }
  if (region.kind === 'chapter') {
    const ch = book.chapters.find((c) => c.id === region.chapterId);
    return ch ? ch.title : region.chapterId;
  }
  return 'region';
}
