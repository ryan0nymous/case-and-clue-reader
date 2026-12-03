import { BOOKMARK_COLORS } from './bookmarkColors.js';

/**
 * A coloured tab in the corner of a bookmarked page, like a sticky tab on a paperback.
 * Rendered by page-reader's per-page overlay slot; tapping it opens the notebook.
 * `variant="ribbon"` (a title's features.bookmarkStyle) draws it as a satin ribbon hanging
 * from the top edge instead of a corner tab: same feature, same colour, different look.
 */
export function PageBookmarkTab({ bookmark, onOpen, variant }) {
  if (!bookmark) return null;
  const value = BOOKMARK_COLORS.find((c) => c.id === bookmark.color)?.value;
  return (
    <button
      type="button"
      className={`page-bookmark-tab${variant === 'ribbon' ? ' page-bookmark-tab--ribbon' : ''}`}
      style={{ backgroundColor: value }}
      onClick={onOpen}
      aria-label={`This page is bookmarked (${bookmark.color}). Open notes.`}
    />
  );
}
