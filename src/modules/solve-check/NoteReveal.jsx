import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { soundEngine } from '../sound/soundEngine.js';

const LAND_EVERY = 330; // ms between scraps landing
const FIRST_LAND = 450;
const LENS_DELAY = 450; // pause after the last scrap before the lens moves
const LENS_MS = 2600;

/**
 * The cover's object: burgundy scissors whose upper finger loop is a magnifying glass. The
 * lens centre sits at (62, 62) in the drawing; CSS offsets the SVG so that point lands on the
 * lens position, with the blades trailing below.
 */
function ScissorsLens() {
  return (
    <svg className="note-lens__scissors" viewBox="0 0 200 270" focusable="false">
      <defs>
        <radialGradient id="note-lens-glass" cx="0.38" cy="0.32" r="0.75">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.35" />
          <stop offset="0.55" stopColor="#ffffff" stopOpacity="0.06" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* blades, crossing below the pivot */}
      <polygon points="104,152 120,166 46,266 36,258" fill="#7e1f2b" />
      <polygon points="120,152 104,166 168,266 178,258" fill="#9e2a36" />
      {/* shanks from each loop down to the pivot */}
      <line x1="94" y1="100" x2="112" y2="160" stroke="#9e2a36" strokeWidth="13" strokeLinecap="round" />
      <line x1="140" y1="128" x2="112" y2="160" stroke="#9e2a36" strokeWidth="13" strokeLinecap="round" />
      {/* the finger loop */}
      <ellipse cx="152" cy="98" rx="26" ry="32" transform="rotate(-24 152 98)" fill="none" stroke="#9e2a36" strokeWidth="10" />
      {/* the lens loop */}
      <circle cx="62" cy="62" r="50" fill="url(#note-lens-glass)" stroke="#9e2a36" strokeWidth="10" />
      <circle cx="62" cy="62" r="44" fill="none" stroke="#ffffff" strokeOpacity="0.25" strokeWidth="1.5" />
      {/* pivot screw */}
      <circle cx="112" cy="160" r="8" fill="#efe6d2" stroke="#7e1f2b" strokeWidth="3" />
    </svg>
  );
}

function reducedMotion() {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/**
 * The note pastes itself together, then a magnifying glass sweeps it and settles on the
 * signature (answerKey.celebration "note-paste", Lost for Words). Replaces the confetti.
 *
 * `paras` are the note's paragraphs as runs; each `strong` run is one of the reader's words
 * and arrives as a cut-out paper scrap, one by one in reading order. Then the scissors-lens
 * from the cover glides over the note and comes to rest on the last scrap. `onDone` fires
 * when it has settled (or at once when skipped, or for reduced motion), so the screen can
 * bring in what follows.
 *
 * Tap anywhere on the note to skip to the end. Plain transforms, opacity and
 * requestAnimationFrame only (Safari 16 floor).
 */
export function NoteReveal({ paras, onDone }) {
  const slipCount = useMemo(
    () => paras.reduce((n, p) => n + p.filter((r) => r.type === 'strong').length, 0),
    [paras]
  );
  // Where each scrap starts (thrown in from above) and how crooked it lands.
  const scatter = useMemo(
    () =>
      Array.from({ length: slipCount }, () => ({
        x: (Math.random() - 0.5) * 420,
        y: -150 - Math.random() * 130,
        r: (Math.random() - 0.5) * 70,
        tilt: (Math.random() - 0.5) * 5,
      })),
    [slipCount]
  );

  const reduce = useMemo(reducedMotion, []);
  const [landed, setLanded] = useState(reduce ? slipCount : 0);
  const [lens, setLens] = useState(null); // { x, y } centre, relative to the note
  const [done, setDone] = useState(false);
  const wrapRef = useRef(null);
  const lastSlipRef = useRef(null);
  const timers = useRef([]);
  const frame = useRef(0);

  const target = useCallback(() => {
    const wrap = wrapRef.current;
    const slip = lastSlipRef.current;
    if (!wrap || !slip) return null;
    const a = wrap.getBoundingClientRect();
    const b = slip.getBoundingClientRect();
    return { x: b.left - a.left + b.width / 2, y: b.top - a.top + b.height / 2 };
  }, []);

  const finish = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    cancelAnimationFrame(frame.current);
    setLanded(slipCount);
    setDone(true);
    // measure once the last scrap is in place
    requestAnimationFrame(() => setLens(target()));
  }, [slipCount, target]);

  useEffect(() => {
    if (done) onDone && onDone();
  }, [done, onDone]);

  useEffect(() => {
    if (reduce) {
      finish();
      return undefined;
    }
    for (let i = 0; i < slipCount; i++) {
      timers.current.push(
        setTimeout(() => {
          setLanded(i + 1);
          // the music (answerKey.victoryCue "noteReveal") carries the big hits; scraps just snip
          soundEngine.play('snip');
        }, FIRST_LAND + i * LAND_EVERY)
      );
    }
    // The lens: in from the left along the first line, back across the middle, then onto
    // the signature.
    timers.current.push(
      setTimeout(() => {
        const wrap = wrapRef.current;
        const end = target();
        if (!wrap || !end) {
          finish();
          return;
        }
        const w = wrap.clientWidth;
        const h = wrap.clientHeight;
        const path = [
          [-70, 22],
          [w * 0.6, 22],
          [w + 40, h * 0.35],
          [w * 0.25, h * 0.5],
          [end.x, end.y],
        ];
        const at = (f) => {
          const e = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2; // ease in-out
          const seg = e * (path.length - 1);
          const k = Math.min(Math.floor(seg), path.length - 2);
          const u = seg - k;
          return {
            x: path[k][0] + (path[k + 1][0] - path[k][0]) * u,
            y: path[k][1] + (path[k + 1][1] - path[k][1]) * u,
          };
        };
        const start = performance.now();
        const step = (now) => {
          const f = Math.min((now - start) / LENS_MS, 1);
          setLens(at(f));
          if (f < 1) frame.current = requestAnimationFrame(step);
          else setDone(true);
        };
        frame.current = requestAnimationFrame(step);
      }, FIRST_LAND + slipCount * LAND_EVERY + LENS_DELAY)
    );
    return () => {
      timers.current.forEach(clearTimeout);
      timers.current = [];
      cancelAnimationFrame(frame.current);
    };
    // runs once per win screen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  let n = -1;
  return (
    <div
      ref={wrapRef}
      className={`note-reveal ${done ? 'is-done' : ''}`}
      onClick={done ? undefined : finish}
      role="presentation"
    >
      {paras.map((runs, p) => (
        <p key={p} className="solve__afterword-para">
          {runs.map((r, i) => {
            if (r.type !== 'strong') return <span key={i}>{r.text}</span>;
            n += 1;
            const idx = n;
            const s = scatter[idx];
            const isIn = idx < landed;
            const isLast = idx === slipCount - 1;
            return (
              <strong
                key={i}
                ref={isLast ? lastSlipRef : undefined}
                className={`note-slip ${isLast && done ? 'is-focused' : ''}`}
                style={{
                  opacity: isIn ? 1 : 0,
                  transform: isIn
                    ? `rotate(${s.tilt}deg)${isLast && done ? ' scale(1.12)' : ''}`
                    : `translate(${s.x}px, ${s.y}px) rotate(${s.r}deg) scale(1.5)`,
                }}
              >
                {r.text}
              </strong>
            );
          })}
        </p>
      ))}
      {lens && (
        <div className="note-lens" style={{ left: `${lens.x}px`, top: `${lens.y}px` }} aria-hidden="true">
          <ScissorsLens />
        </div>
      )}
    </div>
  );
}
