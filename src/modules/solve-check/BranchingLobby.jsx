import { useState } from 'react';

/**
 * The begin-choice hub for the branching sampler ("The Killer You Choose"). Two steps:
 * a list of account CARDS, and — when one is tapped — that witness's DETAIL (a short intro
 * + their clues + "Start investigating"), so the reader opens into the witness rather than
 * straight onto the grid. Picking a witness scopes the whole session (clues + Solve) to that
 * one account. Solved accounts show a ✓ and can be revisited.
 *
 * The finale card is CONCEALED: it appears only once every account is solved, so the fourth
 * killer stays a surprise (it goes straight to the finale, no detail). Branching-only.
 */
export function BranchingLobby({
  paths = [],
  solved = {},
  finaleUnlocked = false,
  finaleLabel = 'The Full Picture',
  onBack, // close the cards and return to the readable choice page
  onPick,
  onPickFinale,
  // All lobby wording is per-title (book.answerKey.lobby), defaulting to the sampler's
  // witness copy so The Killer You Choose is unchanged. A title that answers by Part
  // (the casino) passes its own Case-Board wording here.
  copy = {},
}) {
  const c = {
    eyebrow: 'The Masked Ball',
    title: 'Whose account will you follow?',
    intro:
      "Three witnesses to one murder, and three very different suspects. Choose a witness, follow their clues, and work out who they’re accusing. When you’ve solved their account, come back and see what another witness has to say.",
    cardCta: 'Investigate this account',
    cardCtaSolved: 'Solved — revisit',
    progressNoun: 'accounts',
    backLabel: '‹ Accounts',
    startLabel: 'Start Investigating',
    finaleCta: 'Name the one they all missed',
    ...copy,
  };
  const [detailId, setDetailId] = useState(null);
  // Locked paths (demo) don't count toward the "X of Y" progress — they aren't playable.
  const playableCount = paths.filter((p) => !p.locked).length;
  const solvedCount = paths.filter((p) => !p.locked && solved[p.id]).length;

  // --- witness detail: a short intro + this account's clues, then Start ------------------
  if (detailId) {
    const p = paths.find((x) => x.id === detailId);
    if (!p) {
      // stale selection — fall back to the cards
      setDetailId(null);
      return null;
    }
    return (
      <div className="branching-lobby" role="dialog" aria-modal="true" aria-label={p.label}>
        <button
          type="button"
          className="branching-lobby__back"
          onClick={() => setDetailId(null)}
        >
          {c.backLabel}
        </button>
        <div className="branching-lobby__inner branching-lobby__inner--detail">
          <p className="branching-lobby__eyebrow">{p.label}</p>
          {p.intro && <p className="branching-lobby__witness-intro">{p.intro}</p>}
          {p.example && Array.isArray(p.example.icons) && p.example.icons.length > 0 && (
            <figure className="branching-lobby__example">
              {p.example.caption && (
                <figcaption className="branching-lobby__example-cap">{p.example.caption}</figcaption>
              )}
              {p.example.lead && (
                <p className="branching-lobby__example-lead">{p.example.lead}</p>
              )}
              <div className="branching-lobby__example-row">
                {p.example.icons.map((ic, i) => (
                  <span
                    key={i}
                    className={`ble-tile ble-tile--${ic.role || 'count'}${
                      ic.side ? ` ble-tile--${ic.side}` : ''
                    }`}
                  >
                    <img className="ble-tile__img" src={ic.src} alt="" />
                    {ic.side && <span className="ble-tile__tag">{ic.side}</span>}
                  </span>
                ))}
              </div>
              {p.example.note && (
                <p className="branching-lobby__example-note">{p.example.note}</p>
              )}
            </figure>
          )}
          {Array.isArray(p.clues) && p.clues.length > 0 && (
            <ol className="branching-lobby__clues">
              {p.clues.map((c, i) => (
                <li key={i} className="branching-lobby__clue">
                  <span className="branching-lobby__clue-text">{c.text}</span>
                  {c.icon && (
                    <img className="branching-lobby__clue-icon" src={c.icon} alt="" />
                  )}
                </li>
              ))}
            </ol>
          )}
          <button
            type="button"
            className="account-begin__btn branching-lobby__start"
            onClick={() => onPick && onPick(p.id)}
          >
            {c.startLabel}
          </button>
        </div>
      </div>
    );
  }

  // --- the account cards -----------------------------------------------------------------
  return (
    <div className="branching-lobby" role="dialog" aria-modal="true" aria-label="Choose an account">
      {onBack && (
        <button type="button" className="branching-lobby__back" onClick={onBack}>
          ‹ Back
        </button>
      )}
      <div className="branching-lobby__inner">
        <p className="branching-lobby__eyebrow">{c.eyebrow}</p>
        <h1 className="branching-lobby__title">{c.title}</h1>
        <p className="branching-lobby__intro">{c.intro}</p>

        <ul className="branching-lobby__cards">
          {paths.map((p) => {
            // LOCKED (demo): a ghosted card with a lock that links to the shop rather than
            // opening a detail. The full title has no locked paths, so this never shows.
            if (p.locked) {
              const href = c.fullVersion && c.fullVersion.url;
              return (
                <li key={p.id}>
                  <a
                    className="branching-lobby__card branching-lobby__card--locked"
                    href={href || undefined}
                    target={href ? '_blank' : undefined}
                    rel={href ? 'noopener noreferrer' : undefined}
                  >
                    <span className="branching-lobby__card-main">
                      <span className="branching-lobby__card-label">{p.label}</span>
                      <span className="branching-lobby__card-state">
                        {c.cardLocked || 'Full version'}
                      </span>
                    </span>
                    <span className="branching-lobby__card-badge" aria-hidden="true">
                      🔒
                    </span>
                  </a>
                </li>
              );
            }
            const done = !!solved[p.id];
            return (
              <li key={p.id}>
                <button
                  type="button"
                  className={`branching-lobby__card${done ? ' is-solved' : ''}`}
                  onClick={() => setDetailId(p.id)}
                >
                  <span className="branching-lobby__card-main">
                    <span className="branching-lobby__card-label">{p.label}</span>
                    <span className="branching-lobby__card-state">
                      {done ? c.cardCtaSolved : c.cardCta}
                    </span>
                  </span>
                  <span className="branching-lobby__card-badge" aria-hidden="true">
                    {done ? '✓' : '›'}
                  </span>
                </button>
              </li>
            );
          })}

          {finaleUnlocked && (
            <li>
              <button
                type="button"
                className="branching-lobby__card branching-lobby__card--finale"
                onClick={() => onPickFinale && onPickFinale()}
              >
                <span className="branching-lobby__card-main">
                  <span className="branching-lobby__card-label">{finaleLabel}</span>
                  <span className="branching-lobby__card-state">{c.finaleCta}</span>
                </span>
                <span className="branching-lobby__card-badge" aria-hidden="true">
                  ★
                </span>
              </button>
            </li>
          )}
        </ul>

        {/* Shop CTA at the foot of the board (demo). */}
        {c.fullVersion && (
          <a
            className="branching-lobby__fullversion"
            href={c.fullVersion.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span className="branching-lobby__fullversion-label">{c.fullVersion.label}</span>
            {c.fullVersion.note && (
              <span className="branching-lobby__fullversion-note">{c.fullVersion.note}</span>
            )}
          </a>
        )}

        <p className="branching-lobby__progress">
          {solvedCount} of {playableCount} {c.progressNoun} solved
        </p>
      </div>
    </div>
  );
}
