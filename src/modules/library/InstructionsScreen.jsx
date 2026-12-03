/**
 * How to play — a full-screen overlay shell.
 *
 * It holds NO copy of its own. The content is the book's own "How to Play" front-matter
 * page, passed in as children and rendered with the normal page renderer, so there is a
 * single source of truth: `pipelines/_shared/front-matter/how-to-play.json`. It used to
 * duplicate that text as hardcoded JSX, and the two silently drifted apart.
 *
 * Why an overlay and not just navigating to the page: a reader checking "how do I clear
 * a mark?" mid-solve would otherwise lose their place and have to find their way back —
 * and this book has no jump-to-page by design.
 *
 * NOTE for whoever restores the dormant library/catalog router: LibraryScreen's
 * `onOpenInstructions` predates this and passes no children, which would render an empty
 * panel. From a shelf there is no single book to source the page from, so that path needs
 * its own content decision.
 */
export function InstructionsScreen({ onBack, children }) {
  return (
    <main className="instructions">
      <header className="instructions__header">
        <button type="button" className="instructions__back" onClick={onBack} aria-label="Back">
          ‹ Back
        </button>
        <span className="instructions__title">How to Play</span>
      </header>

      <div className="instructions__scroll">
        <div className="instructions__body">{children}</div>
      </div>
    </main>
  );
}
