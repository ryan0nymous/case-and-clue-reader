/**
 * The captor's reference lists, as a bottom sheet. Each named list expands to
 * show its films (alphabetical, so the reader can scan for a title fast) and
 * carries a ☆/★ pin toggle to keep it on screen across page turns.
 *
 * iOS 16.7.16: a plain positioned <div> + state class, NOT <dialog>/popover.
 */
import { useState } from 'react';

function sortedFilms(films) {
  return [...films].sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
}

export function ListsDrawer({ lists, open, onClose, pinnedIds, onTogglePin, isStruck, onToggleStrike }) {
  const [expanded, setExpanded] = useState(() => new Set());

  const toggleExpand = (id) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  return (
    <div className={`lists-layer ${open ? 'is-open' : ''}`}>
      <div className="lists-backdrop" onClick={onClose} role="presentation" aria-hidden="true" />
      <section className="lists-drawer" role="region" aria-label="Lists" aria-hidden={!open}>
        <header className="lists-drawer__head">
          <h2 className="lists-drawer__title">Lists</h2>
          <button type="button" className="lists-drawer__close" onClick={onClose} aria-label="Close lists">
            ✕
          </button>
        </header>
        <p className="lists-drawer__hint">Pin a list to keep it on screen while you search.</p>

        <ul className="lists-list">
          {lists.map((lst) => {
            const isOpen = expanded.has(lst.id);
            const pinned = pinnedIds.includes(lst.id);
            return (
              <li key={lst.id} className={`lists-item ${pinned ? 'is-pinned' : ''}`}>
                <div className="lists-item__row">
                  <button
                    type="button"
                    className="lists-item__head"
                    onClick={() => toggleExpand(lst.id)}
                    aria-expanded={isOpen}
                  >
                    <span className="lists-item__chevron">{isOpen ? '▾' : '▸'}</span>
                    <span className="lists-item__label">{lst.label}</span>
                    <span className="lists-item__count">{lst.films.length}</span>
                  </button>
                  <button
                    type="button"
                    className={`lists-pin ${pinned ? 'is-pinned' : ''}`}
                    onClick={() => onTogglePin(lst.id)}
                    aria-pressed={pinned}
                    aria-label={pinned ? `Unpin ${lst.label}` : `Pin ${lst.label}`}
                  >
                    {pinned ? '★' : '☆'}
                  </button>
                </div>
                {isOpen && (
                  <ul className="lists-films">
                    {sortedFilms(lst.films).map((t) => {
                      const struck = isStruck(lst.id, t);
                      return (
                        <li key={t}>
                          <button
                            type="button"
                            className={`lists-film ${struck ? 'is-struck' : ''}`}
                            onClick={() => onToggleStrike(lst.id, t)}
                            aria-pressed={struck}
                          >
                            {t}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
