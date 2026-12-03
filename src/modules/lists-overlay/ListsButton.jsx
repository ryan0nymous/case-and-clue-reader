/** Opens the lists drawer. Lives in page-reader's header accessory slot. */
export function ListsButton({ onClick, pinnedCount }) {
  return (
    <button type="button" className="lists-button" onClick={onClick} aria-label="Open lists">
      Lists
      {pinnedCount > 0 && <span className="lists-button__badge">{pinnedCount}</span>}
    </button>
  );
}
