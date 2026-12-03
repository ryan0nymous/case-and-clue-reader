import { useEffect, useRef } from 'react';

/**
 * The Jimothy easter-egg animation: the raccoon sprite flung diagonally across the whole
 * screen, DVD-logo style — reflecting off every edge, flipping to face the way he's running,
 * with a silly bob/wobble — for a few seconds, then it fades out and calls `onDone`.
 *
 * Overlay is pointer-events:none and aria-hidden, so it never blocks a tap or a reader and
 * carries no meaning for assistive tech. Mount it with a changing `key` so a re-tap restarts
 * it. Honors prefers-reduced-motion: no flinging, just a brief centered pop.
 *
 * All motion is a single transform on one <img> driven by rAF — cheap even on the low-end
 * iOS device.
 */
const DURATION = 4200; // ms on screen before it fades
const FADE = 600;

export function JimothyBounce({ image, onDone }) {
  const imgRef = useRef(null);
  const rafRef = useRef(0);

  useEffect(() => {
    const el = imgRef.current;
    if (!el) return undefined;

    const reduce =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w = Math.min(150, vw * 0.34);
    const h = w * (185 / 240); // sprite aspect
    el.style.width = `${w}px`;

    let doneTimer;
    if (reduce) {
      // Reduced motion: a brief centered appearance, no flinging.
      el.style.transform = `translate3d(${(vw - w) / 2}px, ${(vh - h) / 2}px, 0)`;
      el.style.opacity = '1';
      const fadeAt = setTimeout(() => {
        el.style.opacity = '0';
      }, 1400);
      doneTimer = setTimeout(onDone, 2000);
      return () => {
        clearTimeout(fadeAt);
        clearTimeout(doneTimer);
      };
    }

    // Random diagonal start + velocity.
    let x = w + Math.random() * (vw - 3 * w);
    let y = h + Math.random() * (vh - 3 * h);
    const speed = 360; // px/s per axis
    let vx = (Math.random() < 0.5 ? -1 : 1) * speed;
    let vy = (Math.random() < 0.5 ? -1 : 1) * speed;

    const start = performance.now();
    let last = start;
    let fading = false;

    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); // clamp big gaps (tab throttling)
      last = now;
      const elapsed = now - start;

      x += vx * dt;
      y += vy * dt;
      // reflect off the edges
      if (x <= 0) { x = 0; vx = Math.abs(vx); }
      else if (x >= vw - w) { x = vw - w; vx = -Math.abs(vx); }
      if (y <= 0) { y = 0; vy = Math.abs(vy); }
      else if (y >= vh - h) { y = vh - h; vy = -Math.abs(vy); }

      const wobble = Math.sin(elapsed / 110) * 9; // silly head-bob rotation
      const face = vx >= 0 ? 1 : -1; // raccoon faces right by default; flip when running left
      el.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${wobble}deg) scaleX(${face})`;

      if (!fading && elapsed >= DURATION - FADE) {
        fading = true;
        el.style.opacity = '0';
      }
      if (elapsed >= DURATION) {
        onDone();
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(rafRef.current);
  }, [onDone]);

  return (
    <div className="jimothy-bounce" aria-hidden="true">
      <img ref={imgRef} className="jimothy-bounce__img" src={image} alt="" />
    </div>
  );
}
