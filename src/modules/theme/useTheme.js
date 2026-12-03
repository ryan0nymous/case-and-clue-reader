import { useEffect, useState } from 'react';

/**
 * Reading theme: "night" (the original dark look) or "paper" (warm cream + dark ink).
 *
 * The theme is nothing but a `data-theme` attribute on <html>; every colour in the app
 * resolves from the tokens in `styles/global.css`, so no module is theme-aware. Night is
 * the `:root` default, so no attribute == night.
 *
 * Choice persists in localStorage (a tiny scalar — the right store per CLAUDE.md) and
 * defaults to the device's own light/dark preference on first run.
 */
const KEY = 'mystery-reader:theme';

export const THEMES = [
  { id: 'night', label: 'Night' },
  { id: 'paper', label: 'Paper' },
];

function initialTheme() {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'night' || saved === 'paper') return saved;
  } catch {
    /* storage unavailable (private mode) — fall through to the OS preference */
  }
  try {
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
      return 'paper';
    }
  } catch {
    /* matchMedia unavailable — fall through to night */
  }
  return 'night';
}

export function useTheme() {
  const [theme, setTheme] = useState(initialTheme);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(KEY, theme);
    } catch {
      /* remembering the theme is best-effort */
    }
  }, [theme]);

  return { theme, setTheme };
}
