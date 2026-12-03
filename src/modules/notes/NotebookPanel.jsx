import { BOOKMARK_COLORS } from './bookmarkColors.js';

/**
 * The notebook: page bookmarks + a scratchpad, as a bottom sheet.
 *
 * iOS 16.7.16: a plain positioned element + `is-open` class toggle (NOT <dialog> / the
 * popover API — both Safari 17+), animated with transform. Same shell as ClueDrawer.
 *
 * Tapping a bookmark returns to that page — allowed because you can only bookmark a page
 * you already found yourself (see notes/SKILL.md + CLAUDE.md "Design law").
 */
export function NotebookPanel({
  open,
  onClose,
  currentPageLabel,
  currentColor, // colour id the current page is flagged, or null
  bookmarks,
  onToggleBookmark, // (colorId)
  onRemoveBookmark, // (pageNumber)
  onNavigate, // (pageNumber)
  pageNote, // text of the current page's note ('' if none)
  onPageNoteChange, // (text)
  notedPages, // map pageNumber -> note text (for the jump list + bookmark markers)
  scratch,
  onScratchChange, // (text)
  lastDeleted,
  onUndoDelete,
}) {
  const colorValue = (id) => BOOKMARK_COLORS.find((c) => c.id === id)?.value;
  const noted = notedPages || {};
  // Pages that carry a note but aren't in the bookmark list — so a noted page is still
  // reachable without also bookmarking it. Sorted by page number.
  const bookmarkedPages = new Set(bookmarks.map((b) => b.pageNumber));
  const noteOnlyPages = Object.keys(noted)
    .map(Number)
    .filter((p) => !bookmarkedPages.has(p))
    .sort((a, b) => a - b);

  return (
    <div className={`notebook-layer ${open ? 'is-open' : ''}`}>
      <div className="notebook-backdrop" onClick={onClose} role="presentation" aria-hidden="true" />
      <section className="notebook-drawer" role="region" aria-label="Notes" aria-hidden={!open}>
        <header className="notebook-drawer__head">
          <h2 className="notebook-drawer__title">Notes</h2>
          <button
            type="button"
            className="notebook-drawer__close"
            onClick={onClose}
            aria-label="Close notes"
          >
            ✕
          </button>
        </header>

        <div className="notebook-scroll">
          {/* --- Page bookmarks --- */}
          <h3 className="notebook-section__title">Page bookmarks</h3>
          <p className="notebook-hint">
            Flag {currentPageLabel} with a colour to jump back to it later.
          </p>
          <div className="notebook-swatches" role="group" aria-label="Bookmark this page">
            {BOOKMARK_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`notebook-swatch ${currentColor === c.id ? 'is-active' : ''}`}
                style={{ backgroundColor: c.value }}
                onClick={() => onToggleBookmark(c.id)}
                aria-pressed={currentColor === c.id}
                aria-label={`Flag ${currentPageLabel} ${c.label}`}
              />
            ))}
          </div>

          {bookmarks.length === 0 ? (
            <p className="notebook-empty">No bookmarks yet.</p>
          ) : (
            <ul className="notebook-bookmarks">
              {bookmarks.map((b) => (
                <li key={b.id} className="notebook-bookmark">
                  <button
                    type="button"
                    className="notebook-bookmark__go"
                    onClick={() => onNavigate(b.pageNumber)}
                  >
                    <span
                      className="notebook-bookmark__dot"
                      style={{ backgroundColor: colorValue(b.color) }}
                      aria-hidden="true"
                    />
                    <span className="notebook-bookmark__label">{b.pageLabel}</span>
                    {noted[b.pageNumber] && (
                      <span className="notebook-bookmark__note" aria-label="has a note">📝</span>
                    )}
                  </button>
                  <button
                    type="button"
                    className="notebook-bookmark__remove"
                    onClick={() => onRemoveBookmark(b.pageNumber)}
                    aria-label={`Remove bookmark: ${b.pageLabel}`}
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          )}

          {lastDeleted && (
            <div className="notebook-undo" role="status">
              <span>Removed {lastDeleted.pageLabel}.</span>
              <button type="button" className="notebook-undo__btn" onClick={onUndoDelete}>
                Undo
              </button>
            </div>
          )}

          {/* --- Note for this page --- */}
          <h3 className="notebook-section__title">Note for {currentPageLabel}</h3>
          <p className="notebook-hint">A note attached to this page — find it again here or on its bookmark.</p>
          <textarea
            className="notebook-scratch"
            value={pageNote || ''}
            onChange={(e) => onPageNoteChange(e.target.value)}
            placeholder={`Jot a note about ${currentPageLabel}…`}
            aria-label={`Note for ${currentPageLabel}`}
            rows={3}
          />
          {noteOnlyPages.length > 0 && (
            <ul className="notebook-bookmarks notebook-noted">
              {noteOnlyPages.map((p) => (
                <li key={p} className="notebook-bookmark">
                  <button
                    type="button"
                    className="notebook-bookmark__go"
                    onClick={() => onNavigate(p)}
                  >
                    <span className="notebook-bookmark__note" aria-hidden="true">📝</span>
                    <span className="notebook-bookmark__label">Page {p}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {/* --- Scratchpad --- */}
          <h3 className="notebook-section__title">Scratchpad</h3>
          <textarea
            className="notebook-scratch"
            value={scratch}
            onChange={(e) => onScratchChange(e.target.value)}
            placeholder="Jot your deductions, theories, counts…"
            aria-label="Scratchpad"
            rows={6}
          />
        </div>
      </section>
    </div>
  );
}
