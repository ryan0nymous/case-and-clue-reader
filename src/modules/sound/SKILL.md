# sound — opt-in audio cues, easter egg, and background music

Greenfield module (added 2026-09-03; music + sprite bounce 2026-09-04). Adds subtle procedural
audio cues, a per-title tap easter egg (sound + wobble + toast + optional sprite bounce), and a
looping background music bed. **Presentation only — never touches puzzle logic.**

## Responsibility

- A tiny **Web Audio** engine (`soundEngine.js`) that synthesizes short cues live — **zero
  bundle bytes**, no audio files, no CDN. Survives `build:single` and `build:title`
  identically. Floor-safe (Web Audio + `webkitAudioContext` fallback ≤ Safari 16.6). Includes
  `glide()`/`wobble()` helpers for the longer, sillier egg cue.
- **Two independent preference hooks + toggles**, both default OFF, both mirroring the theme
  toggle: `useSound.js`/`SoundToggle.jsx` (key `mystery-reader:sound`, label **Sound FX**) gates
  the cues + the egg cue; `useMusic.js`/`MusicToggle.jsx` (key `mystery-reader:music`, label
  **Music**) gates the background bed. A reader can have effects on and music off, or the reverse.
  Each toggle is shown only when the title ships the matching feature.
- The **easter-egg feedback**: `sound.css` (word wobble `.egg-hit`, count toast, and the
  full-screen bounce overlay) + `JimothyBounce.jsx` (the rAF diagonal sprite fling). The
  trigger/orchestration lives in `BookReader.jsx` (it has the book config + the tap seam).
- The **music bed**: `useMusicBed.js` — an `HTMLAudioElement` playing a shuffled MP3 playlist
  (right tool for minute-long music; streamed, not decoded like the Web Audio cues).

## Interface

```js
import { soundEngine, useSound, SoundToggle, JimothyBounce, useMusicBed } from './modules/sound/index.js';

const { soundOn, setSoundOn } = useSound(book.features?.sound); // engine enabled = pref && feature
soundEngine.play('mark' | 'erase' | 'pin' | 'victory' | 'jimothy'); // no-op unless enabled
soundEngine.unlock(); // resume ctx from a user gesture (iOS)
const { musicOn, setMusicOn } = useMusic();       // independent of sound; own key/toggle
useMusicBed({ enabled, tracks, volume });        // looping shuffled bed; enabled = features.music && musicOn
<JimothyBounce image={egg.image} onDone={...} />  // stable onDone; mount with a changing key to restart
```

`play()` is inert unless the title sets `features.sound` AND the reader turned Sound on, so
it is safe to call from shared paths (`useMarkSystem.applyTool` fires `mark`/`erase`;
`SolveScreen` fires `victory`). Cues must stay SHORT and quiet — they fire during ordinary
reading.

## Per-title gating (`book.features`)

- `features.sound: true` — enables the **Sound FX** toggle and all cues (incl. the egg cue).
- `features.egg: { suspectId, cue, label, image? }` — the tap easter egg. Tapping an occurrence
  of `suspectId` plays `cue`, wobbles the word, shows a "spotted N×" toast, and (if `image`, a
  data URI) flings that sprite diagonally across the screen. Puzzle-safe only when the egg name
  is NOT part of the deduction (e.g. Jimothy — fits no clue, on no list). The sprite is
  built by a small per-title pipeline script.
- `features.music: { tracks:[url…], shuffle?, volume? }` — looping background bed while solving,
  gated by its **own Music toggle** (independent of Sound FX). **MP3 only**, served by URL from `/content/<id>/` like the icon
  atlases (NOT inlined — minute-long tracks would bloat book.json); the files live in
  `public/content/<id>/` and ride the netlify-prep `content` allowlist.

## Floor / delivery notes

- iOS produces no sound until a user gesture; the Sound-toggle tap calls `unlock()`, cues fire
  from taps, and the music bed starts on the enabling tap (or an armed first-tap listener if the
  pref was already on at load). No autoplay.
- `prefers-reduced-motion` drops the wobble + sprite fling (a brief centered pop instead) but
  keeps the sound.
- **MP3/WAV/AAC OK on the floor; Ogg/Opus/WebM are NOT** — convert author audio (ffmpeg) to MP3.
- `useMusicBed`: never guard playback on `!audio.src` (setting `src=''` makes it report the base
  URL — non-empty); compare against the intended track so a re-enable RESUMES mid-track. Dev-only
  `window.__musicBed` handle (behind `import.meta.env.DEV`) for verifying playback.

**Cues added 2026-10-31:** `snip` (two quick blade ticks) and `thud` (low soft thump), used by
the solve screen's `note-paste` celebration (Lost for Words). `noteReveal` (~9.5s) is Lost for Words' reveal score, timed to NoteReveal. An unknown cue name is a silent
no-op, so a title can set `answerKey.victoryCue: "none"` to skip the fanfare.
