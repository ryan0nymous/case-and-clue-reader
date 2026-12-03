import { useState } from 'react';

/**
 * "Start over" — wipes the whole solve session (every mark, every exclusion, the undo
 * history, and the saved copy) so a reader can restart a book from scratch instead of
 * pressing undo hundreds of times.
 *
 * Two-step by design: this is the one genuinely IRREVERSIBLE action in the app (undo
 * can't bring the session back — it clears the undo stack too), so a single stray tap
 * must not be able to destroy hours of solving. It also reports what's about to be lost,
 * and disables itself when there's nothing to clear.
 */
export function ResetControl({ markedCount, excludedCount, notesCount = 0, onReset }) {
  const [confirming, setConfirming] = useState(false);
  const nothingToClear = markedCount === 0 && excludedCount === 0 && notesCount === 0;

  // Build a natural list of what's about to be lost ("5 marks, 2 exclusions and your notes").
  const parts = [];
  if (markedCount > 0) parts.push(`${markedCount} mark${markedCount === 1 ? '' : 's'}`);
  if (excludedCount > 0)
    parts.push(`${excludedCount} exclusion${excludedCount === 1 ? '' : 's'}`);
  if (notesCount > 0) parts.push('your notes');
  const lost =
    parts.length <= 1
      ? parts[0] || 'everything'
      : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;

  if (confirming) {
    return (
      <div className="reset" role="alertdialog" aria-label="Confirm start over">
        <p className="reset__warn">Erase {lost}? This can&rsquo;t be undone.</p>
        <div className="reset__actions">
          <button type="button" className="reset__cancel" onClick={() => setConfirming(false)}>
            Cancel
          </button>
          <button
            type="button"
            className="reset__confirm"
            onClick={() => {
              onReset();
              setConfirming(false);
            }}
          >
            Erase everything
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="reset">
      <button
        type="button"
        className="reset__start"
        onClick={() => setConfirming(true)}
        disabled={nothingToClear}
      >
        Start over
        <span className="reset__hint">
          {nothingToClear ? 'nothing to clear yet' : 'clear all your work on this book'}
        </span>
      </button>
    </div>
  );
}
