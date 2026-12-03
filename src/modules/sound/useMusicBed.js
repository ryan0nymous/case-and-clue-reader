import { useEffect, useRef } from 'react';

/**
 * Background music bed for the whole solving experience.
 *
 * A looping playlist of MP3s (hosted under /content/<id>/, referenced absolutely like the
 * icon atlases) played through a single HTMLAudioElement — the right tool for minute-long
 * music (streamed, not decoded into memory like the Web Audio cues). Tracks alternate; the
 * order is shuffled once per session, and on `ended` it advances and wraps.
 *
 * Gated by the same Sound toggle as the cues (`enabled`). iOS will not autoplay without a
 * user gesture: turning Sound ON is itself a gesture so it starts right away, but if the
 * preference was already ON at load we arm a one-time gesture listener and start on the
 * reader's first tap. Fades in/out so it never slams on or cuts off.
 *
 * MP3 only (Ogg/Opus/WebM don't play on the Safari 16.6 floor). Presentation-only.
 */
const FADE_MS = 1200;

export function useMusicBed({ enabled, tracks, volume = 0.32 }) {
  const audioRef = useRef(null);
  const orderRef = useRef([]);
  const idxRef = useRef(0);
  const fadeRef = useRef(0);
  const armedRef = useRef(false); // whether a start-on-gesture listener is pending

  // Build the shuffled play order once per set of tracks.
  useEffect(() => {
    const list = Array.isArray(tracks) ? tracks.slice() : [];
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    orderRef.current = list;
    idxRef.current = 0;
  }, [tracks]);

  useEffect(() => {
    if (!Array.isArray(tracks) || tracks.length === 0) return undefined;

    if (!audioRef.current) {
      const a = new Audio();
      a.preload = 'auto';
      a.loop = false; // we advance manually so a 2-track playlist alternates
      a.addEventListener('ended', () => {
        const order = orderRef.current;
        idxRef.current = (idxRef.current + 1) % order.length;
        a.src = order[idxRef.current];
        a.volume = volume; // already faded in; next track stays at bed level
        a.play().catch(() => {});
      });
      audioRef.current = a;
      // Dev-only handle for verifying playback (the element is detached from the DOM).
      // Guarded so it never ships to a build.
      if (import.meta.env.DEV) window.__musicBed = a;
    }
    const a = audioRef.current;

    const clearFade = () => {
      if (fadeRef.current) {
        clearInterval(fadeRef.current);
        fadeRef.current = 0;
      }
    };
    const fadeTo = (target, done) => {
      clearFade();
      const from = a.volume;
      const steps = 24;
      let i = 0;
      fadeRef.current = setInterval(() => {
        i += 1;
        a.volume = Math.max(0, Math.min(1, from + (target - from) * (i / steps)));
        if (i >= steps) {
          clearFade();
          if (done) done();
        }
      }, FADE_MS / 24);
    };

    const start = () => {
      const want = orderRef.current[idxRef.current] || tracks[0];
      if (!want) return;
      // NB: setting a.src = '' elsewhere makes a.src report the resolved base URL (non-empty),
      // so never guard on `!a.src`. Compare against the intended track instead: only (re)assign
      // when we're not already pointed at it, which lets a re-enable RESUME mid-track rather
      // than restart.
      const already = a.src && a.src.indexOf(want) !== -1;
      if (!already) {
        a.src = want;
        a.currentTime = 0;
        a.volume = 0;
      }
      const p = a.play();
      if (p && p.catch) {
        p.then(() => fadeTo(volume)).catch(() => armGesture());
      } else {
        fadeTo(volume);
      }
    };

    const armGesture = () => {
      if (armedRef.current) return;
      armedRef.current = true;
      const go = () => {
        armedRef.current = false;
        document.removeEventListener('pointerdown', go);
        document.removeEventListener('touchend', go);
        start();
      };
      document.addEventListener('pointerdown', go, { once: true });
      document.addEventListener('touchend', go, { once: true });
    };

    if (enabled) {
      start();
    } else {
      // fade out then pause (keep position so re-enabling resumes mid-track)
      if (!a.paused) fadeTo(0, () => a.pause());
    }

    return () => {
      clearFade();
    };
  }, [enabled, tracks, volume]);

  // Pause + tidy on unmount (switching books, etc.).
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
      }
    };
  }, []);
}
