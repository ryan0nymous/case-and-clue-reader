/**
 * Compact undo/redo pair. Icon-only and sized to sit INSIDE the mark toolbar's row
 * rather than occupying a bar of its own — a full-width strip cost ~50px of reading
 * area for two buttons, which is a bad trade on a phone.
 */
export function UndoRedoBar({ onUndo, onRedo, canUndo, canRedo }) {
  return (
    <div className="undo-group" role="group" aria-label="Undo and redo">
      <button
        type="button"
        className="undo-btn"
        onClick={onUndo}
        disabled={!canUndo}
        aria-label="Undo"
        title="Undo"
      >
        ↶
      </button>
      <button
        type="button"
        className="undo-btn"
        onClick={onRedo}
        disabled={!canRedo}
        aria-label="Redo"
        title="Redo"
      >
        ↷
      </button>
    </div>
  );
}
