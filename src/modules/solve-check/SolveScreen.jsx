import { useCallback, useEffect, useRef, useState } from 'react';
import { ConfettiBurst } from './ConfettiBurst.jsx';
import { NoteReveal } from './NoteReveal.jsx';
import { soundEngine } from '../sound/soundEngine.js';
import { editable, useTextEdit } from '../text-editor/index.js';

function normalize(s) {
  return s.trim().toLowerCase().replace(/\s+/g, ' ');
}

// A multi-word answer (Lost for Words: ten words in order) ignores punctuation, so a reader
// may separate the words with commas, spaces or new lines.
function normalizeWords(s) {
  return normalize(s.replace(/[^A-Za-z\s]/g, ' '));
}

/**
 * Render a paragraph of afterword text. When the book provides `afterwordRuns` (an
 * array of paragraphs, each an array of {type,text} runs), render those so inline
 * emphasis survives here — e.g. The Killer Is An Icon bolds the ICON letters inside
 * every "Hillcaron". Plain strings render as-is. Title-agnostic: the runs come from
 * the book data, so no title's wording is baked into this shared screen.
 */
function renderAfterwordPara(para) {
  if (typeof para === 'string') return para;
  return para.map((r, i) =>
    r.type === 'strong' ? (
      <strong key={i} className="reader-strong">{r.text}</strong>
    ) : (
      <span key={i}>{r.text}</span>
    )
  );
}

/** A paragraph's plain text when it has no emphasis (so the dev editor can edit it), else null. */
function afterwordText(para) {
  if (typeof para === 'string') return para;
  return para.length === 1 && para[0].type !== 'strong' ? para[0].text : null;
}

/**
 * Full-screen "make your guess" panel. Entirely client-side: compares the typed name
 * against the killer's name already shipped in book.json (no network, no email
 * round-trip) and reveals answerKey.explanation only on a correct guess.
 */
export function SolveScreen({
  suspects,
  answerKey,
  onBack,
  presetResult = null,
  activePath = null,
  onConclude = null, // when set (the finale-completing solve): a prominent button that
  concludeLabel = 'Conclusion', // fires the case-closed finale instead of returning to the board
  initialGuess = '', // pre-filled answer (Lost for Words' case board sends its ten slots)
}) {
  // Dev text editor: only the book's own answerKey wording is editable (not a branch path's).
  const ed = useTextEdit();
  const edAk = (field, text) =>
    activePath || text !== answerKey[field] ? text : editable(ed, `answerKey.${field}`, text);
  const [guess, setGuess] = useState(initialGuess);
  // `presetResult` opens straight into the outcome, for titles that decide the
  // answer elsewhere — a picture-icon book answers by tapping a cell, so the
  // guess form never appears and this panel is only ever the reveal.
  const [result, setResult] = useState(presetResult);
  const [tries, setTries] = useState(0);

  const killerName = suspects.find((s) => s.id === answerKey.killerSuspectId)?.name;

  // --- Reveal sequence (video + score) with its own controls -------------------
  // `revealActive` = the sequence is on screen; the Stop control clears it and returns the
  // reader to the plain solve screen. `revealAudioOn` = the score is currently playing, so
  // the visible Sound control reflects and toggles it. That control is INDEPENDENT of the
  // global Sound toggle: it is a clear affordance that a score exists even when the reader
  // has sound off, and tapping it (a user gesture) starts playback even then.
  const revealAudioRef = useRef(null);
  const videoRef = useRef(null);
  const [revealActive, setRevealActive] = useState(true);
  const [revealAudioOn, setRevealAudioOn] = useState(false);

  useEffect(() => {
    if (result !== 'correct') return undefined;
    setRevealActive(true);
    if (answerKey.revealAudio) {
      // Build the element once (kept in a ref) so the Sound control can pause/resume it.
      let a = revealAudioRef.current;
      if (!a) {
        try {
          a = new Audio(answerKey.revealAudio);
          a.volume = 0.85;
          a.addEventListener('ended', () => setRevealAudioOn(false));
          revealAudioRef.current = a;
        } catch {
          a = null; // reveal audio is optional; never break the win screen
        }
      }
      // Auto-start only when the reader has opted into sound; otherwise it waits behind the
      // Sound control. The win arrives via a tap, so this play() is inside a gesture window.
      if (a && soundEngine.isEnabled()) {
        a.play().then(() => setRevealAudioOn(true)).catch(() => setRevealAudioOn(false));
      }
    } else {
      // Per-title victory cue (the casino plays 'jackpot'); defaults to the fanfare.
      soundEngine.play(answerKey.victoryCue || 'victory');
    }
    return () => {
      const a = revealAudioRef.current;
      if (a) {
        try {
          a.pause();
        } catch {
          /* ignore */
        }
      }
    };
  }, [result, answerKey.revealAudio]);

  const toggleRevealAudio = () => {
    const a = revealAudioRef.current;
    if (!a) return;
    if (revealAudioOn) {
      try {
        a.pause();
      } catch {
        /* ignore */
      }
      setRevealAudioOn(false);
    } else {
      // A user gesture, so it plays even if the global Sound toggle is off.
      a.play().then(() => setRevealAudioOn(true)).catch(() => {});
    }
  };

  const stopReveal = () => {
    const a = revealAudioRef.current;
    if (a) {
      try {
        a.pause();
        a.currentTime = 0;
      } catch {
        /* ignore */
      }
    }
    setRevealAudioOn(false);
    const v = videoRef.current;
    if (v) {
      try {
        v.pause();
      } catch {
        /* ignore */
      }
    }
    setRevealActive(false);
  };

  // Branching sampler: an `activePath` (a solved course, or the true-killer finale) carries
  // its own heading + afterword, so each path shows its own ending and never the shared one.
  const victoryHeading = (activePath && activePath.heading) || answerKey.victoryHeading || 'Correct!';
  // `!== undefined` rather than `||`, matching wrongGuessHint below: a title that sets
  // this to "" is SUPPRESSING the line, and must not be given the generic default back.
  // The demo does exactly that — with the reveal image directly beneath, a subtitle
  // restating the answer was one line too many. Branching suppresses it too (a course solve
  // must not print the shared answerKey.killerSuspectId, which is the hidden TRUE killer).
  const victorySub = activePath
    ? ''
    : (
        answerKey.victorySub !== undefined
          ? answerKey.victorySub
          : 'Congratulations, you found the killer! It was the {name}.'
      ).replace('{name}', killerName);
  const afterword = activePath ? activePath.afterword : answerKey.afterword;
  const afterwordRuns = activePath ? null : answerKey.afterwordRuns;
  // "note-paste" (Lost for Words): no confetti; the note (the first two afterword paragraphs)
  // pastes itself together, then what follows fades in once the lens has settled.
  const notePaste = answerKey.celebration === 'note-paste' && !!afterwordRuns && !activePath;
  const [noteDone, setNoteDone] = useState(false);
  const onNoteDone = useCallback(() => setNoteDone(true), []);
  // Branching celebration: the mask the reader just named, shown as a medallion and rained
  // in the confetti. Only the branching paths carry `icon`; other titles show none.
  const celebrationIcon = (activePath && activePath.icon) || null;
  const wrongGuessText = answerKey.wrongGuessText || 'Not the killer. Keep working the clues.';
  const wrongGuessHint =
    answerKey.wrongGuessHint !== undefined
      ? answerKey.wrongGuessHint
      : ' The Koala is still hoping you get there.';
  // Per-title so a book whose cast isn't creatures reads correctly — Book Three
  // hunts a place, not an animal. Falls back to the original string, so titles
  // that don't set it are unchanged.
  const guessPlaceholder = answerKey.guessPlaceholder || "Enter a creature's name…";
  // Opt-in per title: fill the panel with the reveal for a big win moment, instead of the
  // default inset frame. Additive — titles that don't set it keep the framed reveal.
  const revealClass = `solve__reveal-image${answerKey.revealFill ? ' solve__reveal-image--fill' : ''}`;

  const submit = (e) => {
    e.preventDefault();
    if (!guess.trim()) return;
    setTries((n) => n + 1);
    // `answerText` (optional, per title) replaces the killer's name as the expected answer.
    const ok = answerKey.answerText
      ? normalizeWords(guess) === normalizeWords(answerKey.answerText)
      : normalize(guess) === normalize(killerName);
    setResult(ok ? 'correct' : 'wrong');
  };

  return (
    <main className="solve">
      {result === 'correct' && !notePaste && (
        <ConfettiBurst icon={celebrationIcon} variant={answerKey.celebration} />
      )}

      <header className="solve__header">
        <button type="button" className="solve__back" onClick={onBack} aria-label="Back">
          ‹ Back
        </button>
        <span className="solve__title">Make Your Guess</span>
      </header>

      <div className="solve__scroll">
        <div className="solve__body">
          {result === 'correct' ? (
            <div className="solve__victory">
              {celebrationIcon && (
                <img className="solve__caught" src={celebrationIcon} alt="" />
              )}
              <h2 className="solve__victory-heading">{edAk('victoryHeading', victoryHeading)}</h2>
              {victorySub && <p className="solve__victory-sub">{edAk('victorySub', victorySub)}</p>}
              {/* A title can have music with no picture (Lost for Words): the block then holds
                  only the Sound / Stop controls. */}
              {revealActive && (answerKey.revealVideo || answerKey.revealImage || answerKey.revealAudio) && (
                <div
                  className={`solve__reveal${
                    answerKey.revealVideo || answerKey.revealAudio
                      ? ' solve__reveal--interactive'
                      : ''
                  }`}
                >
                  {answerKey.revealVideo ? (
                    // A short reveal animation (MP4). Autoplay requires muted + playsInline
                    // on iOS; loops so the moment keeps playing while the reader takes it in.
                    <video
                      ref={videoRef}
                      className={`${revealClass} solve__reveal-video`}
                      src={answerKey.revealVideo}
                      autoPlay
                      loop
                      muted
                      playsInline
                    />
                  ) : (
                    answerKey.revealImage && (
                      <img className={revealClass} src={answerKey.revealImage} alt={killerName} />
                    )
                  )}

                  {/* Sequence controls: a visible Sound toggle (present even with sound off,
                      so the reader knows a score exists and can start it) and a Stop that
                      ends the sequence and returns to the plain solve screen. Only shown for
                      a reveal that actually plays (video and/or score). */}
                  {(answerKey.revealVideo || answerKey.revealAudio) && (
                    <div className="solve__reveal-controls">
                      {answerKey.revealAudio && (
                        <button
                          type="button"
                          className={`solve__reveal-btn${revealAudioOn ? ' is-on' : ''}`}
                          onClick={toggleRevealAudio}
                          aria-pressed={revealAudioOn}
                        >
                          <span aria-hidden="true">{revealAudioOn ? '🔊' : '🔇'}</span>
                          {revealAudioOn ? 'Sound on' : 'Sound off'}
                        </button>
                      )}
                      <button
                        type="button"
                        className="solve__reveal-btn"
                        onClick={stopReveal}
                        aria-label="Stop the reveal and return to the solve screen"
                      >
                        <span aria-hidden="true">■</span> Stop
                      </button>
                    </div>
                  )}
                </div>
              )}
              {answerKey.explanation &&
                answerKey.explanation
                  .split('\n\n')
                  .map((para, i) => (
                    <p key={i} className="solve__explanation">
                      {para}
                    </p>
                  ))}

              {/* The book's own sign-off, below a rule so it reads as a separate voice
                  from the explanation — and the slot where a title opens the thread the
                  next one picks up. Per-title (book.json), never hardcoded here: this
                  component is shared by every title. */}
              {afterword && (
                <div className="solve__afterword">
                  {notePaste ? (
                    <>
                      <NoteReveal paras={afterwordRuns.slice(0, 2)} onDone={onNoteDone} />
                      <div className={`solve__afterword-rest ${noteDone ? 'is-shown' : ''}`}>
                        {afterwordRuns.slice(2).map((para, j) => (
                          <p key={j} className="solve__afterword-para">
                            {afterwordText(para) == null
                              ? renderAfterwordPara(para)
                              : editable(ed, `answerKey.afterword.${j + 2}`, afterwordText(para))}
                          </p>
                        ))}
                      </div>
                    </>
                  ) : (
                    (afterwordRuns || afterword.split('\n\n')).map((para, i) => (
                      <p key={i} className="solve__afterword-para">
                        {activePath || afterwordText(para) == null
                          ? renderAfterwordPara(para)
                          : editable(ed, `answerKey.afterword.${i}`, afterwordText(para))}
                      </p>
                    ))
                  )}

                  {/* Sign-off closing the afterword: a signature line and/or a logo.
                      Both optional and both per-title, like everything else here. They
                      sit INSIDE .solve__afterword so they stay tied to the sign-off
                      voice rather than floating loose under the panel. A title may set
                      either alone — logo with no line, or line with no logo. */}
                  {(answerKey.signature || answerKey.signatureImage) && (
                    <div className="solve__signoff">
                      {answerKey.signature && (
                        <p className="solve__signoff-text">{edAk('signature', answerKey.signature)}</p>
                      )}
                      {answerKey.signatureImage && (
                        <img
                          className="solve__signoff-logo"
                          src={answerKey.signatureImage}
                          alt=""
                        />
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Optional call-to-action: a note plus a tappable external link, shown
                  at the win moment. Per-title (book.json), additive — titles that don't
                  set answerKey.ctaUrl render nothing here. Used by the free demo to send
                  a solver to the shop. */}
              {answerKey.ctaUrl && (!activePath || activePath.id === 'trueKiller') && (
                <div className="solve__cta">
                  {answerKey.ctaText && <p className="solve__cta-text">{answerKey.ctaText}</p>}
                  <a
                    className="solve__cta-link"
                    href={answerKey.ctaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {answerKey.ctaLabel || 'Visit the shop'}
                  </a>
                </div>
              )}

              {/* Finale gateway: shown only on the solve that completes the case. Tapping it
                  fires the case-closed conclusion (its own bigger flourish + sound). */}
              {onConclude && (
                <button type="button" className="solve__conclude" onClick={onConclude}>
                  {concludeLabel}
                </button>
              )}
            </div>
          ) : (
            <>
              <p className="solve__lead">
                {/* Per-title override (answerKey.guessIntro); other titles keep the default. */}
                {edAk('guessIntro', answerKey.guessIntro) || (
                  <>
                    Think you&rsquo;ve cracked the case? Enter your guess below — be sure to check
                    your spelling before you submit.
                  </>
                )}
              </p>

              <form onSubmit={submit}>
                <input
                  type="text"
                  className="solve__input"
                  value={guess}
                  onChange={(e) => {
                    setGuess(e.target.value);
                    setResult(null);
                  }}
                  placeholder={guessPlaceholder}
                  autoComplete="off"
                  autoCapitalize="words"
                />

                <button type="submit" className="solve__submit" disabled={!guess.trim()}>
                  Check My Answer
                </button>
              </form>

              {result === 'wrong' && (
                <p className="solve__result solve__result--wrong">
                  {edAk('wrongGuessText', wrongGuessText)}
                  {tries >= 3 ? wrongGuessHint : ''}
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </main>
  );
}
