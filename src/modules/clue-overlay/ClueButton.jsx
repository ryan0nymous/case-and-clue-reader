/** Opens the clue drawer. Lives in page-reader's header accessory slot. */
export function ClueButton({ onClick, pinnedCount }) {
  return (
    <button type="button" className="clue-button" onClick={onClick} aria-label="Open clues">
      Clues
      {pinnedCount > 0 && <span className="clue-button__badge">{pinnedCount}</span>}
    </button>
  );
}
