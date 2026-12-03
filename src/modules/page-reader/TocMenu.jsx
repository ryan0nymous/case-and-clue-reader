import { useState } from 'react';

/**
 * Table of contents. Replaces the static chapter label in the header with a menu:
 * it still SHOWS the current chapter, but tapping it opens navigation.
 *
 * Destinations = front-matter pages that declare a `tocTitle` (Title Page, The Case,
 * The Delegate Registry — the colophon has none, so it stays out) plus every chapter,
 * jumping to its FIRST page.
 *
 * Chapter jumps are author-approved (see CLAUDE.md "Design law"): chapter-level
 * navigation hands the reader no deduction, and thumbing to a chapter is what a
 * paperback reader does. Exact-page jumping remains rejected — do not add it.
 *
 * Plain positioned panel + class toggle (NOT the popover API — Safari 17+), pinned to
 * the viewport so it can't clip off-screen on a narrow phone.
 */
export function TocMenu({
  book,
  pages,
  currentPage,
  currentChapter,
  onNavigate,
  onOpenInstructions,
  footer,
}) {
  const [open, setOpen] = useState(false);

  const frontMatter = pages.filter((p) => p.tocTitle);
  // Header label: the chapter on body pages; on a front-matter page, that page's
  // own tocTitle (e.g. "A Note", "The Lists"); otherwise the book title.
  const currentPageObj = pages.find((p) => p.pageNumber === currentPage);
  const label =
    (currentChapter && currentChapter.title) ||
    (currentPageObj && currentPageObj.tocTitle) ||
    book.title;

  const go = (pageNumber) => {
    onNavigate(pageNumber);
    setOpen(false);
  };

  return (
    <div className="toc">
      <button
        type="button"
        className={`toc__button ${open ? 'is-open' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Table of contents"
      >
        <span className="toc__label">{label}</span>
        <span className="toc__chevron" aria-hidden="true">
          ▾
        </span>
      </button>

      {open && (
        <>
          <div className="toc__backdrop" onClick={() => setOpen(false)} aria-hidden="true" />
          <div className="toc__panel" role="menu">
            <div className="toc__scroll">
              {onOpenInstructions && (
                <>
                  <button
                    type="button"
                    role="menuitem"
                    className="toc__item toc__item--home"
                    onClick={() => {
                      onOpenInstructions();
                      setOpen(false);
                    }}
                  >
                    <span className="toc__item-name">How to Play</span>
                  </button>
                  <div className="toc__divider" />
                </>
              )}
              {frontMatter.length > 0 && (
                <div className="toc__group">
                  {frontMatter.map((p) => (
                    <button
                      key={p.pageNumber}
                      type="button"
                      role="menuitem"
                      className={`toc__item ${p.pageNumber === currentPage ? 'is-current' : ''}`}
                      onClick={() => go(p.pageNumber)}
                    >
                      <span className="toc__item-name">{p.tocTitle}</span>
                      {p.label && <span className="toc__item-page">{p.label}</span>}
                    </button>
                  ))}
                </div>
              )}

              <div className="toc__divider" />

              <div className="toc__group">
                {book.chapters.map((c) => {
                  const isCurrent = currentChapter && c.id === currentChapter.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      role="menuitem"
                      className={`toc__item ${isCurrent ? 'is-current' : ''}`}
                      onClick={() => go(c.startPage)}
                    >
                      <span className="toc__item-name">{c.title}</span>
                      {/* Tapping jumps to the chapter's opener (startPage may be a
                          fractional opener like 44.3), but the number shown is the
                          chapter's first PRINTED grid page — 45, not 44.3. */}
                      <span className="toc__item-page">{Math.ceil(c.startPage)}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Slot for owner-supplied controls (e.g. "start over"). Kept out of
                page-reader's concerns and visually separated from navigation so a
                destructive action can't be hit while browsing chapters. */}
            {footer && <div className="toc__footer">{footer}</div>}
          </div>
        </>
      )}
    </div>
  );
}
