/**
 * The full clue list, as a bottom sheet.
 *
 * iOS 16.7.16: deliberately NOT <dialog> and NOT the popover API (Safari 17+).
 * This is a plain positioned <div> whose visibility is a state-driven class,
 * animated with a CSS transform.
 *
 * SEALED clues: a clue with `sealed: true` renders as a locked card ("The Last Word")
 * until the reader taps to reveal it — the deliberate withholding of a finale clue until
 * they judge themselves down to the final two. The reveal is honour-system (the app never
 * auto-detects it — see the design law), and it persists per-book in localStorage so it
 * stays open across reloads. Once revealed, the clue behaves like any other (text + pin).
 */
import { useState, useCallback } from 'react';
import { editable, useTextEdit } from '../text-editor/index.js';

const storageKey = (bookId) => `ccr:sealed-revealed:${bookId || 'book'}`;

function loadRevealed(bookId) {
  try {
    const raw = localStorage.getItem(storageKey(bookId));
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}

export function ClueDrawer({ clues, open, onClose, pinnedIds, onTogglePin, bookId, briefing = null }) {
  const [revealed, setRevealed] = useState(() => loadRevealed(bookId));
  const ed = useTextEdit();

  const reveal = useCallback(
    (id) => {
      setRevealed((prev) => {
        const next = new Set(prev);
        next.add(id);
        try {
          localStorage.setItem(storageKey(bookId), JSON.stringify([...next]));
        } catch {
          /* storage may be unavailable (private mode); the reveal still holds for the session */
        }
        return next;
      });
    },
    [bookId]
  );

  return (
    <div className={`clue-layer ${open ? 'is-open' : ''}`}>
      <div
        className="clue-backdrop"
        onClick={onClose}
        role="presentation"
        aria-hidden="true"
      />
      <section
        className="clue-drawer"
        role="region"
        aria-label="Clues"
        aria-hidden={!open}
      >
        <header className="clue-drawer__head">
          <h2 className="clue-drawer__title">Clues</h2>
          <button
            type="button"
            className="clue-drawer__close"
            onClick={onClose}
            aria-label="Close clues"
          >
            ✕
          </button>
        </header>

        {/* Branching titles that answer per-Part (the casino) pass the active Part's
            briefing, so the reader can re-read that Part's rules from the Clues button
            without leaving the grid. Other titles pass none and are unchanged. */}
        {briefing && (
          <div className="clue-drawer__briefing">
            {briefing.label && <p className="clue-drawer__briefing-label">{briefing.label}</p>}
            {briefing.intro && <p className="clue-drawer__briefing-intro">{editable(ed, 'clueBriefing.intro', briefing.intro)}</p>}
          </div>
        )}

        <p className="clue-drawer__hint">Pin a clue to keep it on screen on every page.</p>

        <ul className="clue-list">
          {clues.map((clue) => {
            const isSealed = clue.sealed && !revealed.has(clue.id);
            if (isSealed) {
              return (
                <li key={clue.id} className="clue-item clue-item--sealed">
                  <span className="clue-item__num">{clue.order + 1}</span>
                  <div className="clue-item__body">
                    <p className="clue-sealed__title">
                      <span aria-hidden="true">🔒 </span>
                      {clue.sealedTitle || 'The Last Word'}
                    </p>
                    <p className="clue-sealed__note">
                      {clue.sealedNote || 'Open this only when two names remain.'}
                    </p>
                    <button
                      type="button"
                      className="clue-sealed__reveal"
                      onClick={() => reveal(clue.id)}
                    >
                      Reveal
                    </button>
                  </div>
                </li>
              );
            }

            const pinned = pinnedIds.includes(clue.id);
            return (
              <li
                key={clue.id}
                className={`clue-item ${pinned ? 'is-pinned' : ''} ${
                  clue.sealed ? 'clue-item--revealed' : ''
                }`}
              >
                <span className="clue-item__num">{clue.order + 1}</span>
                <div className="clue-item__body">
                  <p className="clue-item__text">{clue.text}</p>
                  {Array.isArray(clue.icons) && clue.icons.length > 0 && (
                    <span className="clue-item__icons">
                      {clue.icons.map((src, i) => (
                        <img key={i} className="clue-item__icon" src={src} alt="" aria-hidden="true" />
                      ))}
                    </span>
                  )}
                </div>
                {clue.icon && (
                  <img className="clue-item__icon" src={clue.icon} alt="" aria-hidden="true" />
                )}
                <button
                  type="button"
                  className={`clue-pin ${pinned ? 'is-pinned' : ''}`}
                  onClick={() => onTogglePin(clue.id)}
                  aria-pressed={pinned}
                  aria-label={pinned ? `Unpin clue ${clue.order + 1}` : `Pin clue ${clue.order + 1}`}
                >
                  {pinned ? '★' : '☆'}
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
