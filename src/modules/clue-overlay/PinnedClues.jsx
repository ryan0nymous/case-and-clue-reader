import { useState } from 'react';

/**
 * The persistent clue rail: pinned clues stay visible no matter which page
 * you're on. Collapsible, because screen space on a phone is precious and the
 * grid is the thing you're actually working.
 *
 * Renders nothing at all when no clue is pinned, so it costs zero space until
 * you ask for it.
 */
export function PinnedClues({ clues, pinnedIds, onUnpin }) {
  const [collapsed, setCollapsed] = useState(false);
  const pinned = clues.filter((c) => pinnedIds.includes(c.id));

  if (pinned.length === 0) return null;

  return (
    <div className={`pinned-clues ${collapsed ? 'is-collapsed' : ''}`}>
      <button
        type="button"
        className="pinned-clues__toggle"
        onClick={() => setCollapsed((v) => !v)}
        aria-expanded={!collapsed}
      >
        <span className="pinned-clues__title">
          Pinned {pinned.length > 1 ? `(${pinned.length})` : ''}
        </span>
        <span className="pinned-clues__chevron">{collapsed ? '▴' : '▾'}</span>
      </button>

      {!collapsed && (
        <ul className="pinned-clues__list">
          {pinned.map((clue) => (
            <li key={clue.id} className="pinned-clue">
              <span className="pinned-clue__num">{clue.order + 1}</span>
              <div className="pinned-clue__body">
                <p className="pinned-clue__text">{clue.text}</p>
                {Array.isArray(clue.icons) && clue.icons.length > 0 && (
                  <span className="pinned-clue__icons">
                    {clue.icons.map((src, i) => (
                      <img key={i} className="pinned-clue__icon" src={src} alt="" aria-hidden="true" />
                    ))}
                  </span>
                )}
              </div>
              {clue.icon && (
                <img className="pinned-clue__icon" src={clue.icon} alt="" aria-hidden="true" />
              )}
              <button
                type="button"
                className="pinned-clue__unpin"
                onClick={() => onUnpin(clue.id)}
                aria-label={`Unpin clue ${clue.order + 1}`}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
