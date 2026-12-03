import { useEffect, useState } from 'react';

/**
 * Reader preference: overlay the half-boundaries on icon grids so clues 12/13
 * ("lower half" / "right half") can be read off instead of counted. Opt-in — the
 * rules page says "you can turn ON a divider" — so it defaults OFF.
 *
 * A tiny scalar, so localStorage is the right store (per CLAUDE.md). Best-effort:
 * private-mode storage failures fall back to the in-memory default and never throw.
 */
const KEY = 'mystery-reader:halves-divider';

function initial() {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function useHalvesDivider() {
  const [on, setOn] = useState(initial);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, on ? '1' : '0');
    } catch {
      /* remembering the preference is best-effort */
    }
  }, [on]);

  return [on, setOn];
}
