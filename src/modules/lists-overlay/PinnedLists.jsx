import { useState } from 'react';

/**
 * The persistent lists rail: pinned lists stay visible no matter which page
 * you're on, so you can check a candidate against, say, the Silent list while
 * sweeping the grid. Floats translucently over the page (steals no reading
 * height), collapsible, and renders nothing until a list is pinned.
 */
function sortedFilms(films) {
  return [...films].sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
}

export function PinnedLists({ lists, pinnedIds, onUnpin, isStruck, onToggleStrike }) {
  const [collapsed, setCollapsed] = useState(false);
  const pinned = lists.filter((l) => pinnedIds.includes(l.id));

  if (pinned.length === 0) return null;

  return (
    <div className={`pinned-lists ${collapsed ? 'is-collapsed' : ''}`}>
      <button
        type="button"
        className="pinned-lists__toggle"
        onClick={() => setCollapsed((v) => !v)}
        aria-expanded={!collapsed}
      >
        <span className="pinned-lists__title">
          Pinned lists {pinned.length > 1 ? `(${pinned.length})` : ''}
        </span>
        <span className="pinned-lists__chevron">{collapsed ? '▴' : '▾'}</span>
      </button>

      {!collapsed && (
        <div className="pinned-lists__body">
          {pinned.map((lst) => (
            <div key={lst.id} className="pinned-list">
              <div className="pinned-list__head">
                <span className="pinned-list__label">{lst.label}</span>
                <button
                  type="button"
                  className="pinned-list__unpin"
                  onClick={() => onUnpin(lst.id)}
                  aria-label={`Unpin ${lst.label}`}
                >
                  ✕
                </button>
              </div>
              <ul className="pinned-list__films">
                {sortedFilms(lst.films).map((t) => {
                  const struck = isStruck(lst.id, t);
                  return (
                    <li key={t}>
                      <button
                        type="button"
                        className={`pinned-list__film ${struck ? 'is-struck' : ''}`}
                        onClick={() => onToggleStrike(lst.id, t)}
                        aria-pressed={struck}
                      >
                        {t}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
