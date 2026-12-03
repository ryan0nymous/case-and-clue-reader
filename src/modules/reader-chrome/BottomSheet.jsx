/**
 * Generic bottom sheet — a titled panel that slides up from the bottom, with a
 * tap-to-dismiss backdrop. Used by the Tools and Settings launchers.
 *
 * iOS 16.7.16: a plain positioned element + `is-open` class toggle (NOT <dialog> / the
 * popover API — both Safari 17+), animated with transform. Same shell as the clue and
 * notebook drawers.
 */
export function BottomSheet({ open, onClose, title, children }) {
  return (
    <div className={`sheet-layer ${open ? 'is-open' : ''}`}>
      <div className="sheet-backdrop" onClick={onClose} role="presentation" aria-hidden="true" />
      <section className="sheet" role="region" aria-label={title} aria-hidden={!open}>
        <header className="sheet__head">
          <h2 className="sheet__title">{title}</h2>
          <button
            type="button"
            className="sheet__close"
            onClick={onClose}
            aria-label={`Close ${title}`}
          >
            ✕
          </button>
        </header>
        <div className="sheet__body">{children}</div>
      </section>
    </div>
  );
}
