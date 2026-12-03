import { useEffect, useState } from 'react';
import { soundEngine } from './soundEngine.js';

/**
 * Sound preference: on/off, persisted, mirroring `useTheme`.
 *
 * DEFAULT OFF — sound is opt-in and respectful; the reader turns it on in Settings.
 * The choice is a tiny scalar, so localStorage is the right store (per CLAUDE.md).
 *
 * `featureEnabled` is the title's `features.sound` flag: when a title hasn't opted in,
 * the engine stays disabled no matter the saved preference, so `play()` calls sprinkled
 * through shared code do nothing on titles without sound.
 */
const KEY = 'mystery-reader:sound';

function initialSoundOn() {
  try {
    return localStorage.getItem(KEY) === 'on';
  } catch {
    return false; // storage unavailable (private mode) — stay silent
  }
}

export function useSound(featureEnabled) {
  const [soundOn, setSoundOn] = useState(initialSoundOn);

  useEffect(() => {
    const active = !!featureEnabled && soundOn;
    soundEngine.setEnabled(active);
    if (active) soundEngine.unlock();
    try {
      localStorage.setItem(KEY, soundOn ? 'on' : 'off');
    } catch {
      /* remembering the choice is best-effort */
    }
  }, [featureEnabled, soundOn]);

  return { soundOn, setSoundOn };
}
