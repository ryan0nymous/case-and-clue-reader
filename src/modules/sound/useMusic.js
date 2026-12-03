import { useEffect, useState } from 'react';

/**
 * Music preference: on/off, persisted — the twin of `useSound`, but for the background
 * music bed rather than the sound-effect cues. Its own key so the two are independent:
 * a reader can have effects on and music off, or the reverse.
 *
 * DEFAULT OFF unless the title opts in (`features.music.defaultOn`). A title that wants
 * music on from the start passes `defaultOn: true`; a reader who has explicitly chosen
 * on/off keeps that choice (the stored value always wins over the title default). The key
 * is per-origin, and each title is its own deployment, so the preference is effectively
 * per-title. Playback itself is gated in `useMusicBed` by `features.music && musicOn`;
 * this hook only owns the persisted preference, never the audio engine.
 */
const KEY = 'mystery-reader:music';

function initialMusicOn(defaultOn) {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'on') return true;
    if (v === 'off') return false;
    return !!defaultOn; // no stored choice yet -> the title's default
  } catch {
    return !!defaultOn; // storage unavailable (private mode)
  }
}

export function useMusic(defaultOn = false) {
  const [musicOn, setMusicOn] = useState(() => initialMusicOn(defaultOn));

  useEffect(() => {
    try {
      localStorage.setItem(KEY, musicOn ? 'on' : 'off');
    } catch {
      /* best-effort */
    }
  }, [musicOn]);

  return { musicOn, setMusicOn };
}
