/**
 * Tap-to-reveal cover for a "reveal" page — a prose page that states the answer or
 * payoff of a task the reader is meant to solve first (e.g. the Chapter 3 opener
 * that names the culprit). On this reader pages flow into one another by scroll, so
 * without a cover a reader who simply scrolls past the grid they're solving would
 * land straight on the answer.
 *
 * This is an ACCIDENTAL-spoiler guard, not a lock: design law forbids auto-checking
 * whether a task was actually solved, so the cover just makes reading on a
 * deliberate choice. Once revealed it stays revealed (persisted via the notebook),
 * so it never re-covers a page the reader has already read; "Start over" wipes it.
 *
 * Copy is a plain conditional spoiler warning — "reading past this point may reveal
 * story spoilers if you haven't finished {task}" — rather than announcing "this
 * reveals the answer" (some reveal pages only elaborate on the story). Data-driven
 * from the page's `spoiler.task`, so no title-specific text lives in this component.
 */
export function SpoilerCover({ spoiler, onReveal }) {
  const task = spoiler.task;
  return (
    <div className="reader-spoiler" role="group" aria-label="Spoiler warning">
      <div className="reader-spoiler__card">
        <div className="reader-spoiler__icon" aria-hidden="true">
          {/* A closed eye — "don't look yet". Inline so it survives the single-file
              build and theme-inverts via currentColor. */}
          <svg viewBox="0 0 48 48" width="44" height="44" focusable="false">
            <path
              d="M6 20c5 7 11 10 18 10s13-3 18-10"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path d="M10 26l-3 4M24 30v5M38 26l3 4M17 29l-1.6 4.5M31 29l1.6 4.5"
              fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        </div>
        <p className="reader-spoiler__title">Before you read on</p>
        <p className="reader-spoiler__body">
          Reading past this point may reveal story spoilers
          {task ? (
            <>
              {' '}if you haven&rsquo;t finished <strong>{task}</strong> yet
            </>
          ) : null}
          .
        </p>
        <button type="button" className="reader-spoiler__btn" onClick={onReveal}>
          Read this page
        </button>
      </div>
    </div>
  );
}
