/**
 * Default run renderer — the seam page-reader exposes so mark-system can later
 * inject its own decorator for `suspect-ref` runs (adding state class + tap).
 *
 * This default is display-only: no interactivity yet (build-sequence step 3).
 * It stamps `data-occurrence-id` / `data-suspect-id` so the DOM already carries
 * the identifiers mark-system will need.
 *
 * @param {object} run  a content-schema run
 * @param {string|number} key  React key
 * @returns {import('react').ReactNode}
 */
export function renderRun(run, key) {
  switch (run.type) {
    case 'suspect-ref':
      return (
        <span
          key={key}
          className="reader-suspect"
          data-occurrence-id={run.occurrenceId}
          data-suspect-id={run.suspectId}
        >
          {run.text}
        </span>
      );
    case 'emphasis':
      return (
        <em key={key} className="reader-emphasis">
          {run.text}
        </em>
      );
    case 'strong':
      return (
        <strong key={key} className="reader-strong">
          {run.text}
        </strong>
      );
    case 'smallcaps':
      // A word set in small capitals, as printed in a dictionary cross-reference.
      return (
        <span key={key} className="reader-smallcaps">
          {run.text.toLowerCase()}
        </span>
      );
    case 'text':
    default:
      // Plain text runs render as raw strings (spaces between grid words).
      return run.text;
  }
}
