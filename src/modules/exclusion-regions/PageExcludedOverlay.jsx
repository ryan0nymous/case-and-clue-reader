import { regionLabel } from './regionsReducer.js';

/**
 * The wash that renders over an excluded page. Translucent, so the name grid still
 * shows through as ruled-out (consistent with the app's see-through overlays), and
 * it captures taps so you can't accidentally mark names on a page you've excluded.
 *
 * Shows WHY the page is excluded (it may be covered by several regions — e.g. an
 * excluded chapter and an excluded range overlapping) and a one-tap Restore for each.
 * Returns null when the page isn't excluded, so page-reader renders nothing.
 */
export function PageExcludedOverlay({ regions, book, onRestore }) {
  if (!regions || regions.length === 0) return null;

  return (
    <div className="exclusion-wash" role="note" aria-label="Excluded page">
      <div className="exclusion-badge">
        <span className="exclusion-badge__mark">EXCLUDED</span>
        <div className="exclusion-badge__reasons">
          {regions.map((r) => (
            <button
              key={r.id}
              type="button"
              className="exclusion-restore"
              onClick={() => onRestore(r)}
              aria-label={`Restore ${regionLabel(r, book)}`}
            >
              {regionLabel(r, book)}
              <span className="exclusion-restore__x" aria-hidden="true">↺</span>
            </button>
          ))}
        </div>
        <span className="exclusion-badge__hint">tap to un-exclude</span>
      </div>
    </div>
  );
}
