import { useMemo } from 'react';

const COLORS = ['#c8a24a', '#8c6d21', '#7a9e7e', '#c46b5f', '#5f89a8'];
const COUNT = 44;
const ICON_COUNT = 14;

function randomPieces() {
  return Array.from({ length: COUNT }, (_, i) => ({
    id: i,
    left: Math.random() * 100,
    delay: Math.random() * 0.35,
    duration: 2.2 + Math.random() * 1.3,
    rotate: Math.floor(Math.random() * 360),
    drift: (Math.random() - 0.5) * 60,
    size: 6 + Math.random() * 6,
    color: COLORS[i % COLORS.length],
    tall: Math.random() > 0.5,
  }));
}

// Icon medallions rain alongside the confetti — the mask the reader just named. Slightly
// slower/heavier than the paper pieces so they read as the "catch".
function randomIconPieces() {
  return Array.from({ length: ICON_COUNT }, (_, i) => ({
    id: i,
    left: Math.random() * 100,
    delay: Math.random() * 0.5,
    duration: 2.6 + Math.random() * 1.4,
    rotate: (Math.random() - 0.5) * 240,
    drift: (Math.random() - 0.5) * 70,
    size: 18 + Math.random() * 12,
  }));
}

// Casino variant: instead of paper strips, a shower of poker CHIPS (ringed discs in the
// felt palette) and gold COINS. Kept as CSS discs so it adds no assets and respects
// reduced-motion identically.
const CHIP_COLORS = ['#c8202b', '#127a44', '#1a1a1a', '#f4f0e6', '#c8a24a'];
function randomCasinoPieces() {
  return Array.from({ length: COUNT }, (_, i) => ({
    id: i,
    left: Math.random() * 100,
    delay: Math.random() * 0.4,
    duration: 2.2 + Math.random() * 1.4,
    rotate: Math.floor(Math.random() * 360),
    drift: (Math.random() - 0.5) * 70,
    size: 12 + Math.random() * 8,
    coin: i % 3 === 0, // one in three is a gold coin, the rest are chips
    color: CHIP_COLORS[i % CHIP_COLORS.length],
  }));
}

/** One-shot celebratory burst, CSS-driven. When an `icon` (data URI) is given, medallions
 * of it rain among the pieces — the icon the reader just named. `variant="casino"` rains
 * chips + coins instead of paper confetti (other titles keep the default). Respects
 * prefers-reduced-motion (the CSS rule skips the animation, leaving pieces inert). */
export function ConfettiBurst({ icon = null, variant = null }) {
  const casino = variant === 'casino';
  const pieces = useMemo(() => (casino ? randomCasinoPieces() : randomPieces()), [casino]);
  const icons = useMemo(() => (icon ? randomIconPieces() : []), [icon]);
  return (
    <div className="confetti" aria-hidden="true">
      {casino
        ? pieces.map((p) => (
            <span
              key={p.id}
              className={`confetti__disc${p.coin ? ' confetti__disc--coin' : ' confetti__disc--chip'}`}
              style={{
                left: `${p.left}%`,
                width: `${p.size}px`,
                height: `${p.size}px`,
                '--chip-color': p.color,
                animationDelay: `${p.delay}s`,
                animationDuration: `${p.duration}s`,
                '--confetti-rotate': `${p.rotate}deg`,
                '--confetti-drift': `${p.drift}px`,
              }}
            />
          ))
        : pieces.map((p) => (
            <span
              key={p.id}
              className="confetti__piece"
              style={{
                left: `${p.left}%`,
                width: p.tall ? `${p.size * 0.5}px` : `${p.size}px`,
                height: p.tall ? `${p.size * 1.6}px` : `${p.size}px`,
                background: p.color,
                animationDelay: `${p.delay}s`,
                animationDuration: `${p.duration}s`,
                '--confetti-rotate': `${p.rotate}deg`,
                '--confetti-drift': `${p.drift}px`,
              }}
            />
          ))}
      {icons.map((p) => (
        <img
          key={`icon-${p.id}`}
          className="confetti__icon"
          src={icon}
          alt=""
          style={{
            left: `${p.left}%`,
            width: `${p.size}px`,
            height: `${p.size}px`,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
            '--confetti-rotate': `${p.rotate}deg`,
            '--confetti-drift': `${p.drift}px`,
          }}
        />
      ))}
    </div>
  );
}
