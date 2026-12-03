/** Opens the notebook. Lives in page-reader's header accessory slot, beside Clues. */
export function NotebookButton({ onClick, bookmarkCount }) {
  return (
    <button
      type="button"
      className="notebook-button"
      onClick={onClick}
      aria-label="Open notes"
    >
      Notes
      {bookmarkCount > 0 && <span className="notebook-button__badge">{bookmarkCount}</span>}
    </button>
  );
}
