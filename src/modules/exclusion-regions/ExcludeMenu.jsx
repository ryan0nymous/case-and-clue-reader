import { useState } from 'react';
import { regionLabel } from './regionsReducer.js';

/**
 * Header control for excluding the current page, the current chapter, or a manual
 * page range — and for managing (restoring) existing exclusions.
 *
 * The range input is MANUAL on purpose: for a clue like "not within 5 pages of 42"
 * the reader works out 37–47 themselves and types it. The app never does that
 * arithmetic — that would be doing the deduction for them (see CLAUDE.md "Design
 * law: don't engineer away the puzzle").
 *
 * Plain positioned menu + class toggle — NOT the popover API (Safari 17+).
 */
export function ExcludeMenu({
  book,
  currentPage,
  currentChapter,
  list,
  isPageExcluded,
  isChapterExcluded,
  onExcludePage,
  onExcludeChapter,
  onExcludeRange,
  onRemove,
  hideExcluded = false,
  onToggleHideExcluded = null,
}) {
  const [open, setOpen] = useState(false);
  const [rangeStart, setRangeStart] = useState('');
  const [rangeEnd, setRangeEnd] = useState('');

  const lastPage = book.pages.length
    ? Math.max(...book.pages.map((p) => p.pageNumber))
    : 1;

  const submitRange = () => {
    const s = parseInt(rangeStart, 10);
    const e = parseInt(rangeEnd, 10);
    if (Number.isNaN(s) || Number.isNaN(e)) return;
    onExcludeRange(s, e);
    setRangeStart('');
    setRangeEnd('');
  };

  return (
    <div className="exclude-menu">
      <button
        type="button"
        className={`exclude-button ${open ? 'is-open' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Exclude pages"
      >
        Exclude
        {list.length > 0 && <span className="exclude-button__badge">{list.length}</span>}
      </button>

      {open && (
        <>
          <div className="exclude-backdrop" onClick={() => setOpen(false)} aria-hidden="true" />
          <div className="exclude-panel" role="menu">
            <button
              type="button"
              className="exclude-panel__row"
              onClick={() => onExcludePage(currentPage)}
              disabled={isPageExcluded(currentPage)}
              role="menuitem"
            >
              Exclude this page <span className="exclude-panel__meta">p.{currentPage}</span>
            </button>

            {currentChapter && (
              <button
                type="button"
                className="exclude-panel__row"
                onClick={() => onExcludeChapter(currentChapter.id)}
                disabled={isChapterExcluded(currentChapter.id)}
                role="menuitem"
              >
                Exclude this chapter{' '}
                <span className="exclude-panel__meta">{currentChapter.title}</span>
              </button>
            )}

            <div className="exclude-panel__range">
              <span className="exclude-panel__range-label">Exclude page range</span>
              <div className="exclude-panel__range-inputs">
                <input
                  type="number"
                  inputMode="numeric"
                  className="exclude-input"
                  placeholder="from"
                  min="1"
                  max={lastPage}
                  value={rangeStart}
                  onChange={(e) => setRangeStart(e.target.value)}
                  aria-label="Range start page"
                />
                <span className="exclude-panel__range-dash">–</span>
                <input
                  type="number"
                  inputMode="numeric"
                  className="exclude-input"
                  placeholder="to"
                  min="1"
                  max={lastPage}
                  value={rangeEnd}
                  onChange={(e) => setRangeEnd(e.target.value)}
                  aria-label="Range end page"
                />
                <button
                  type="button"
                  className="exclude-add"
                  onClick={submitRange}
                  disabled={rangeStart === '' || rangeEnd === ''}
                >
                  Add
                </button>
              </div>
            </div>

            {list.length > 0 && onToggleHideExcluded && (
              <button
                type="button"
                className={`exclude-panel__row exclude-panel__hide ${hideExcluded ? 'is-active' : ''}`}
                onClick={onToggleHideExcluded}
                role="menuitemcheckbox"
                aria-checked={hideExcluded}
              >
                <span>Show only remaining pages</span>
                <span className="exclude-panel__meta">{hideExcluded ? 'On' : 'Off'}</span>
              </button>
            )}

            {list.length > 0 && (
              <div className="exclude-panel__active">
                <span className="exclude-panel__active-title">Excluded</span>
                <ul className="exclude-chips">
                  {list.map((r) => (
                    <li key={r.id}>
                      <button
                        type="button"
                        className="exclude-chip"
                        onClick={() => onRemove(r)}
                        aria-label={`Restore ${regionLabel(r, book)}`}
                      >
                        {regionLabel(r, book)} <span aria-hidden="true">✕</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
