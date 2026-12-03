import { useState } from 'react';
import { TRACE_KINDS, letterCount, regionOf } from './useCaseBoard.js';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const cap = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : '');
const kindLabel = (id) => (TRACE_KINDS.find((k) => k.id === id) || {}).label || id;

/**
 * The case board: the reader's answer slots (optionally inside the note with its gaps, once
 * revealed) above their own list of missing words and traces. Same bottom-sheet shell as the
 * notebook (`notebook-*` classes from notes.css), so it looks and moves like Notes.
 *
 * It never applies a Fact, matches a card or says whether a word is right (CLAUDE.md design
 * law): letter count and region are filled in, everything else is the reader's own entry.
 */
export function CaseBoardPanel({ board, config, currentRegion, onCheck }) {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [adding, setAdding] = useState(null); // word text whose trace picker is open
  const [kind, setKind] = useState('see');
  const [region, setRegion] = useState(currentRegion || 'A');
  const [checkMsg, setCheckMsg] = useState('');

  const submit = (e) => {
    e.preventDefault();
    const r = board.add(draft);
    if (r === 'empty') setError('Type a word first.');
    else if (r === 'duplicate') setError('That word is already on your list.');
    else {
      setDraft('');
      setError('');
    }
  };

  const openPicker = (text) => {
    setAdding(adding === text ? null : text);
    setKind('see');
    setRegion(currentRegion || 'A');
  };

  const commitTrace = (text) => {
    board.addTrace(text, { kind, region: kind === 'top' ? regionOf(text) : region });
    setAdding(null);
  };

  const check = () => {
    if (board.slots.some((s) => !s)) {
      setCheckMsg('Fill all ten slots first.');
      return;
    }
    setCheckMsg('');
    onCheck(board.slots);
  };

  const slot = (i) => {
    const text = board.slots[i];
    return (
      <button
        key={i}
        type="button"
        className={`cb-slot ${board.selected === i ? 'is-selected' : ''} ${text ? 'is-filled' : ''}`}
        onClick={() => (board.selected === i && text ? board.clearSlot(i) : board.setSelected(i))}
        aria-label={text ? `Word ${i + 1}: ${text}. Tap again to clear` : `Word ${i + 1}: empty`}
      >
        <span className="cb-slot__num">{i + 1}</span>
        <span className="cb-slot__text">{text || ' '}</span>
      </button>
    );
  };

  const found = board.words.length;
  return (
    <div className={`notebook-layer ${board.open ? 'is-open' : ''}`}>
      <div
        className="notebook-backdrop"
        onClick={() => board.setOpen(false)}
        role="presentation"
        aria-hidden="true"
      />
      <section className="notebook-drawer cb" role="region" aria-label="Case board" aria-hidden={!board.open}>
        <header className="notebook-drawer__head">
          <h2 className="notebook-drawer__title">Case Board</h2>
          <button
            type="button"
            className="notebook-drawer__close"
            onClick={() => board.setOpen(false)}
            aria-label="Close case board"
          >
            ✕
          </button>
        </header>

        <div className="notebook-scroll">
          <h3 className="notebook-section__title">Your answer</h3>
          <p className="notebook-hint">
            Tap a slot, then tap a word in your list to put it there. Word 1 matches the first card
            in the case file. Tap a filled slot twice to empty it.
          </p>

          {board.noteRevealed ? (
            <p className="cb-note">
              {config.note.map((part, i) =>
                typeof part === 'string' ? (
                  <span key={i}>{part}</span>
                ) : (
                  <span key={i} className="cb-note__gap">
                    {slot(part.slot)}
                    {part.suffix || ''}
                  </span>
                )
              )}
            </p>
          ) : (
            <>
              <div className="cb-slots">{board.slots.map((_, i) => slot(i))}</div>
              <div className="cb-reveal">
                <p className="cb-reveal__text">{config.revealText}</p>
                <button type="button" className="cb-button" onClick={board.revealNote}>
                  Show the note
                </button>
              </div>
            </>
          )}

          <button type="button" className="cb-button cb-button--primary" onClick={check}>
            Send to Solve
          </button>
          {checkMsg && board.slots.some((s) => !s) && <p className="cb-error">{checkMsg}</p>}

          <h3 className="notebook-section__title">
            Missing words ({found} of {config.total})
          </h3>
          <form className="cb-add" onSubmit={submit}>
            <input
              type="text"
              className="cb-add__input"
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                setError('');
              }}
              placeholder="Add a missing word"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
            />
            <button type="submit" className="cb-button">
              Add
            </button>
          </form>
          {error && <p className="cb-error">{error}</p>}

          {found === 0 ? (
            <p className="notebook-empty">
              No words yet. Each missing word you find goes here, with its traces.
            </p>
          ) : (
            <ul className="cb-words">
              {board.words.map((w) => (
                <li key={w.text} className={`cb-word ${w.out ? 'is-out' : ''}`}>
                  <div className="cb-word__top">
                    <button
                      type="button"
                      className="cb-word__name"
                      onClick={() => board.place(w.text)}
                      aria-label={`Put ${w.text} in Word ${board.selected + 1}`}
                    >
                      {cap(w.text)}
                    </button>
                    <span className="cb-word__meta">
                      {regionOf(w.text)} · {letterCount(w.text)} letters
                    </span>
                    <button type="button" className="cb-link" onClick={() => board.toggleOut(w.text)}>
                      {w.out ? 'Bring back' : 'Rule out'}
                    </button>
                    <button type="button" className="cb-link" onClick={() => board.remove(w.text)}>
                      Remove
                    </button>
                  </div>
                  <div className="cb-traces">
                    {w.traces.map((t, i) => (
                      <button
                        key={i}
                        type="button"
                        className="cb-chip"
                        onClick={() => board.removeTrace(w.text, i)}
                        aria-label={`Remove trace ${kindLabel(t.kind)} in ${t.region}`}
                      >
                        {kindLabel(t.kind)} · {t.region} <span aria-hidden="true">×</span>
                      </button>
                    ))}
                    <button type="button" className="cb-chip cb-chip--add" onClick={() => openPicker(w.text)}>
                      + trace
                    </button>
                  </div>
                  {adding === w.text && (
                    <div className="cb-picker">
                      <div className="cb-picker__kinds" role="group" aria-label="Kind of trace">
                        {TRACE_KINDS.map((k) => (
                          <button
                            key={k.id}
                            type="button"
                            className={`cb-kind ${kind === k.id ? 'is-active' : ''}`}
                            onClick={() => setKind(k.id)}
                            aria-pressed={kind === k.id}
                          >
                            {k.id === 'top' ? 'Top of page' : k.id === 'see' ? 'See line' : 'Small caps'}
                          </button>
                        ))}
                      </div>
                      {kind !== 'top' && (
                        <label className="cb-picker__region">
                          Found in the
                          <select value={region} onChange={(e) => setRegion(e.target.value)}>
                            {LETTERS.map((l) => (
                              <option key={l} value={l}>
                                {l}
                              </option>
                            ))}
                          </select>
                          region
                        </label>
                      )}
                      <button type="button" className="cb-button" onClick={() => commitTrace(w.text)}>
                        Add trace
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

/** Header button (replaces Exclude for this title). Badge = words on the reader's list. */
export function CaseBoardButton({ onClick, count }) {
  return (
    <button type="button" className="notebook-button" onClick={onClick} aria-label="Open case board">
      Board
      {count > 0 && <span className="notebook-button__badge">{count}</span>}
    </button>
  );
}
