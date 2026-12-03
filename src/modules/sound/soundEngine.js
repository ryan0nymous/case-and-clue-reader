/**
 * Procedural sound engine — a tiny singleton over the Web Audio API.
 *
 * WHY procedural, not audio files: cues are synthesized live from oscillators and
 * filtered noise, so they add ZERO bytes to the bundle. That matters because titles
 * ship either as a single self-contained `.html` (every asset inlined — an MP3 would
 * bloat it) or as a hosted page, and this survives both build paths identically with
 * no CDN and no per-title allowlist entry.
 *
 * FLOOR: the Web Audio API (with the `webkitAudioContext` fallback below) works well
 * within the Safari ~16.6 / iOS 16.7.16 floor. iOS will not produce sound until a user
 * gesture resumes the context, so `unlock()` is called from the tap that enables sound.
 *
 * This module holds no React state. `setEnabled()` gates everything: when a title does
 * not opt in via `features.sound`, or the reader leaves the Sound toggle off, `play()`
 * is a no-op, so it is safe to call `play()` unconditionally from shared code paths.
 */
const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);

let ctx = null;
let enabled = false;

function ensureCtx() {
  if (!AC) return null;
  if (!ctx) {
    try {
      ctx = new AC();
    } catch {
      return null; // audio unavailable (rare) — degrade silently
    }
  }
  if (ctx.state === 'suspended' && ctx.resume) ctx.resume();
  return ctx;
}

/** A single enveloped oscillator voice. */
function voice(c, freq, t0, dur, type, peak, attack) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + (attack || 0.006));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
  return o;
}

/** A pitch glide through a set of [fraction, freq] points over `dur`. Used for the
 *  slide-whistle / sproing gags. */
function glide(c, pts, t0, dur, type, peak) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(pts[0][1], t0);
  for (let i = 1; i < pts.length; i++) {
    o.frequency.exponentialRampToValueAtTime(pts[i][1], t0 + dur * pts[i][0]);
  }
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

/** A tone with LFO vibrato — the wobbly rubber-band finish. `rate` Hz, `depth` Hz. */
function wobble(c, base, t0, dur, rate, depth, type, peak) {
  const o = c.createOscillator();
  const g = c.createGain();
  const lfo = c.createOscillator();
  const lfoGain = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(base, t0);
  lfo.frequency.setValueAtTime(rate, t0);
  lfoGain.gain.setValueAtTime(depth, t0);
  lfo.connect(lfoGain).connect(o.frequency); // FM the pitch
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
  lfo.start(t0);
  lfo.stop(t0 + dur + 0.05);
}

/** A bright metallic BELL — a fundamental plus two inharmonic partials with a long ring,
 *  so it reads like a struck register/counter bell rather than a pure tone. */
function bell(c, freq, t0, dur, peak) {
  voice(c, freq, t0, dur, 'triangle', peak, 0.003);
  voice(c, freq * 2.01, t0, dur * 0.7, 'sine', peak * 0.5, 0.003); // near-octave shimmer
  voice(c, freq * 2.76, t0, dur * 0.5, 'sine', peak * 0.22, 0.003); // inharmonic = metallic
}

/** A short filtered-noise tick — neutral, unpitched (used for erase). */
function tick(c, t0) {
  const n = Math.floor(c.sampleRate * 0.05);
  const buf = c.createBuffer(1, n, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = 1200;
  const g = c.createGain();
  g.gain.setValueAtTime(0.08, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.06);
  src.connect(f).connect(g).connect(c.destination);
  src.start(t0);
  src.stop(t0 + 0.08);
}

// The cue library. Each takes (ctx, startTime). Keep them SHORT and quiet — these
// fire during ordinary reading, so they must never startle or fatigue.
const CUES = {
  // A soft two-note pluck when a mark lands.
  mark(c, t) {
    voice(c, 520, t, 0.09, 'sine', 0.14, 0.006);
    voice(c, 780, t + 0.02, 0.07, 'sine', 0.08, 0.006);
  },
  // A neutral tick when a mark is removed.
  erase(c, t) {
    tick(c, t);
  },
  // A quiet confirmation blip when clues are pinned (optional cue).
  pin(c, t) {
    voice(c, 660, t, 0.08, 'triangle', 0.07, 0.006);
    voice(c, 990, t + 0.06, 0.1, 'sine', 0.1, 0.006);
  },
  // Victory: a short triumphant FANFARE — a brassy rising pickup (G–C–E) landing on a
  // held, shimmering C-major chord with an octave sparkle and a low root for body.
  // Procedural + floor-safe; swappable once the author picks a finale motif on device.
  victory(c, t) {
    const brass = 'sawtooth';
    // rising pickup: "da-da-da…"
    voice(c, 392.0, t + 0.0, 0.15, brass, 0.12, 0.006); // G4
    voice(c, 523.25, t + 0.12, 0.15, brass, 0.13, 0.006); // C5
    voice(c, 659.25, t + 0.24, 0.18, brass, 0.14, 0.006); // E5
    // "…DAA" — the landing chord (C major), held and shimmering
    const td = t + 0.42;
    voice(c, 261.63, td, 1.3, 'sine', 0.1, 0.01); // C4 root body
    voice(c, 523.25, td, 1.7, 'triangle', 0.14, 0.008); // C5
    voice(c, 659.25, td, 1.7, 'triangle', 0.11, 0.008); // E5
    voice(c, 783.99, td, 1.7, 'triangle', 0.11, 0.008); // G5
    voice(c, 1046.5, td + 0.02, 1.5, 'sine', 0.08, 0.008); // C6 sparkle
    voice(c, 1567.98, td + 0.12, 1.0, 'sine', 0.04, 0.006); // G6 shimmer
  },
  // Casino "cha-ching": a short cash-register win sting for a solved Part. A mechanical
  // strike ("cha" — a bright noise tick + a clipped square blip), then two ascending
  // register bells ringing out ("CHING"). ~0.9s, punchy, non-fatiguing across the 6 solves.
  // Procedural + floor-safe.
  chaching(c, t) {
    // "cha" — the drawer/strike
    tick(c, t);
    voice(c, 1150, t, 0.05, 'square', 0.06, 0.002);
    // "CHING" — two bright bells in quick succession, ringing out
    bell(c, 1567.98, t + 0.09, 0.7, 0.11); // G6
    bell(c, 2093.0, t + 0.19, 0.85, 0.12); // C7 — the bright peak of the ching
  },
  // Casino JACKPOT: the bigger, case-closed payoff (all six Parts solved). The cha-ching
  // sting, then a shower of ~12 bright coin pings ringing out over ~1.1s. Fires once at the
  // finale, so it can be fuller than the per-Part cue without fatiguing.
  jackpot(c, t) {
    CUES.chaching(c, t);
    const notes = [1760, 2093, 1568, 1976, 1319, 1661, 2349, 1397];
    for (let i = 0; i < 12; i++) {
      const ct = t + 0.28 + i * 0.075 + (i % 3) * 0.02;
      voice(c, notes[i % notes.length], ct, 0.12, 'triangle', 0.06, 0.004);
      voice(c, notes[i % notes.length] * 1.004, ct, 0.1, 'sine', 0.035, 0.004);
    }
  },
  // A scissor snip: two quick bright blade ticks (Lost for Words' note pasting together).
  snip(c, t) {
    tick(c, t);
    tick(c, t + 0.07);
    voice(c, 2400, t + 0.07, 0.03, 'triangle', 0.025, 0.002);
  },
  // A low, soft thud: the last scrap landing, or a lens settling. Felt more than heard.
  thud(c, t) {
    voice(c, 110, t, 0.35, 'sine', 0.16, 0.004);
    voice(c, 73.42, t, 0.5, 'sine', 0.1, 0.006);
  },
  // Lost for Words' reveal score (~10s), timed to NoteReveal: ten words land every 0.33s
  // from 0.45s, the lens sweeps 4.2s to 6.8s, then settles on the signature. Dark: low
  // registers, a falling chromatic line, tritones, a tolling bell and a closing heartbeat.
  noteReveal(c, t) {
    const pluck = (f, at, peak = 0.09) => {
      voice(c, f, at, 0.7, 'triangle', peak, 0.004);
      voice(c, f / 2, at, 0.5, 'sine', peak * 0.6, 0.004);
    };
    // Phone speakers barely play below ~100Hz, so every deep note carries a quieter
    // triangle an octave or two up that a small speaker can reproduce.
    const deep = (f, at, dur, peak) => {
      voice(c, f, at, dur, 'sine', peak, 0.004);
      voice(c, f * 2, at, dur * 0.8, 'triangle', peak * 0.35, 0.004);
      voice(c, f * 4, at, dur * 0.5, 'triangle', peak * 0.12, 0.004);
    };
    const beat = (at, peak) => {
      deep(55.0, at, 0.32, peak); // A1 "lub"
      deep(49.0, at + 0.26, 0.4, peak * 0.8); // G1 "dub"
    };
    // A low drone, two voices slightly apart so it pulses uneasily
    voice(c, 36.71, t + 0.1, 4.4, 'sine', 0.09, 0.7); // D1
    voice(c, 73.42, t + 0.2, 4.2, 'sine', 0.04, 0.8); // D2
    voice(c, 74.3, t + 0.2, 4.2, 'sine', 0.035, 0.8); // D2, detuned to beat against it
    // One pluck per word, falling chromatically
    const line = [293.66, 277.18, 261.63, 246.94, 233.08, 220.0, 207.65, 196.0, 185.0]; // D4 down to F#3
    line.forEach((f, i) => pluck(f, t + 0.45 + i * 0.33));
    // The tenth word (Abridger): a low tritone clash
    const hit = t + 0.45 + 9 * 0.33;
    deep(36.71, hit, 1.8, 0.22); // D1
    voice(c, 73.42, hit, 1.2, 'triangle', 0.08, 0.004); // D2
    voice(c, 103.83, hit, 1.1, 'triangle', 0.06, 0.004); // Ab2, the tritone
    voice(c, 77.78, hit, 0.9, 'triangle', 0.05, 0.004); // Eb2, a semitone rub
    // The lens sweep: a low diminished chord, a slow wavering voice, the bass sinking
    const sweep = t + 4.2;
    voice(c, 73.42, sweep, 2.9, 'sine', 0.06, 1.0); // D2
    voice(c, 87.31, sweep, 2.9, 'sine', 0.05, 1.0); // F2
    voice(c, 103.83, sweep, 2.9, 'sine', 0.05, 1.0); // Ab2
    wobble(c, 415.3, sweep + 0.4, 2.3, 3.2, 9, 'sine', 0.022); // Ab4, slow and unsteady
    [55.0, 51.91, 49.0, 46.25].forEach((f, i) => voice(c, f, sweep + i * 0.65, 0.8, 'triangle', 0.09, 0.05)); // A1 Ab1 G1 F#1
    // The settle on the signature: a deep thump, a tolling bell and its tritone shadow
    const settle = t + 6.8;
    deep(36.71, settle, 3.0, 0.24); // D1
    voice(c, 73.42, settle, 2.6, 'triangle', 0.06, 0.01); // D2
    voice(c, 77.78, settle, 2.4, 'triangle', 0.04, 0.01); // Eb2, the semitone that won't resolve
    bell(c, 146.83, settle + 0.05, 3.2, 0.07); // D3, a low toll
    bell(c, 103.83, settle + 1.0, 2.6, 0.045); // Ab2, the toll's tritone shadow
    // And under Ribbon's lines, a slow heartbeat that fades
    beat(t + 8.0, 0.12);
    beat(t + 9.1, 0.07);
  },
  // Easter egg: a full silly cartoon sequence (~2.4s) to go with the bouncing raccoon —
  // a sproing, a slide-whistle up-and-over, a little "bop bop bop" run, and a wobbly
  // rubber-band finish. Longer and daffier than a plain wink, on request.
  jimothy(c, t) {
    // 1) sproing — a fast pitch bounce with vibrato
    glide(c, [[0, 200], [0.35, 620], [0.7, 340], [1, 300]], t, 0.42, 'sine', 0.16);
    // 2) slide-whistle up, then back down
    glide(c, [[0, 420], [1, 1500]], t + 0.42, 0.42, 'triangle', 0.14);
    glide(c, [[0, 1500], [1, 520]], t + 0.86, 0.36, 'triangle', 0.13);
    // 3) three comedy "bops"
    voice(c, 660, t + 1.26, 0.1, 'square', 0.09, 0.005);
    voice(c, 660, t + 1.42, 0.1, 'square', 0.09, 0.005);
    voice(c, 880, t + 1.58, 0.14, 'square', 0.1, 0.005);
    // 4) wobbly rubber-band finish (LFO vibrato on a low tone)
    wobble(c, 300, t + 1.78, 0.6, 11, 70, 'sine', 0.13);
    voice(c, 1568, t + 2.3, 0.12, 'sine', 0.08, 0.005); // final tiny "ting"
  },
};

export const soundEngine = {
  /** Turn the whole engine on/off. `play()` is inert while disabled. */
  setEnabled(on) {
    enabled = !!on;
  },
  isEnabled() {
    return enabled;
  },
  /** Resume the AudioContext from a user gesture (iOS autoplay requirement). */
  unlock() {
    if (enabled) ensureCtx();
  },
  /** Play a named cue. No-op when disabled, when the cue is unknown, or when audio
   *  is unavailable. Safe to call from anywhere. */
  play(name) {
    if (!enabled) return;
    const cue = CUES[name];
    if (!cue) return;
    const c = ensureCtx();
    if (!c) return;
    try {
      cue(c, c.currentTime);
    } catch {
      /* a cue must never break the app */
    }
  },
};
