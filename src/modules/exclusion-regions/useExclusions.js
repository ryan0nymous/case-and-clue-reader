import { useCallback, useMemo } from 'react';
import {
  addRegionAction,
  coveringRegions,
  isPageExcluded,
  removeRegionAction,
} from './regionsReducer.js';

/**
 * Exclusion operations, CONTROLLED by action-history.
 *
 * Region STATE and `dispatch` come from `useActionHistory`, so exclusions land on the
 * SAME undo/redo stack as marks. This hook is just the typed operations + queries.
 *
 * @param {object} book  needed to resolve chapter regions to page ranges
 * @param {{ regions: object, dispatch: Function }} store  from useActionHistory
 */
export function useExclusions(book, { regions, dispatch }) {
  const excludePage = useCallback(
    (page) => dispatch(addRegionAction({ kind: 'page', page })),
    [dispatch]
  );

  const excludeChapter = useCallback(
    (chapterId) => dispatch(addRegionAction({ kind: 'chapter', chapterId })),
    [dispatch]
  );

  const excludeRange = useCallback(
    (start, end, label) => {
      const lo = Math.min(start, end);
      const hi = Math.max(start, end);
      dispatch(addRegionAction({ kind: 'range', start: lo, end: hi, ...(label ? { label } : {}) }));
    },
    [dispatch]
  );

  const removeRegion = useCallback(
    (region) => dispatch(removeRegionAction(region)),
    [dispatch]
  );

  const covering = useCallback(
    (page) => coveringRegions(regions, page, book),
    [regions, book]
  );

  const isExcluded = useCallback(
    (page) => isPageExcluded(regions, page, book),
    [regions, book]
  );

  const list = useMemo(() => Object.values(regions), [regions]);

  return {
    regions,
    list,
    count: list.length,
    excludePage,
    excludeChapter,
    excludeRange,
    removeRegion,
    covering,
    isExcluded,
  };
}
