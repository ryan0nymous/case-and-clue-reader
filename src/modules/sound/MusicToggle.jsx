/**
 * On/Off switch for the background music bed. Lives in the Settings sheet beside the
 * Sound FX toggle, and is only rendered when the title ships `features.music`.
 *
 * Toggling ON is itself the user gesture iOS needs; `useMusicBed`'s effect starts (and
 * fades in) the bed as soon as `enabled` flips, so this handler only owns the preference
 * — no direct audio calls, unlike the effect-cue engine behind SoundToggle.
 */
export function MusicToggle({ musicOn, setMusicOn }) {
  return (
    <div className="theme-toggle">
      <span className="theme-toggle__label">Music</span>
      <div className="theme-toggle__opts" role="group" aria-label="Background music">
        <button
          type="button"
          className={`theme-toggle__btn ${!musicOn ? 'is-active' : ''}`}
          onClick={() => setMusicOn(false)}
          aria-pressed={!musicOn}
        >
          Off
        </button>
        <button
          type="button"
          className={`theme-toggle__btn ${musicOn ? 'is-active' : ''}`}
          onClick={() => setMusicOn(true)}
          aria-pressed={musicOn}
        >
          On
        </button>
      </div>
    </div>
  );
}
