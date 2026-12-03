import { soundEngine } from './soundEngine.js';

/**
 * On/Off switch for sound cues. Lives in the Settings sheet beside the theme toggle.
 * Only rendered when the title opts in via `features.sound`.
 *
 * Turning sound ON is itself the user gesture iOS needs, so we enable + unlock the
 * engine and play a confirmation cue right here in the handler (the useSound effect
 * re-affirms the same enabled state harmlessly).
 */
export function SoundToggle({ soundOn, setSoundOn }) {
  const choose = (on) => {
    setSoundOn(on);
    if (on) {
      soundEngine.setEnabled(true);
      soundEngine.unlock();
      soundEngine.play('mark'); // audible confirmation from the enabling tap
    }
  };

  return (
    <div className="theme-toggle">
      <span className="theme-toggle__label">Sound FX</span>
      <div className="theme-toggle__opts" role="group" aria-label="Sound effects">
        <button
          type="button"
          className={`theme-toggle__btn ${!soundOn ? 'is-active' : ''}`}
          onClick={() => choose(false)}
          aria-pressed={!soundOn}
        >
          Off
        </button>
        <button
          type="button"
          className={`theme-toggle__btn ${soundOn ? 'is-active' : ''}`}
          onClick={() => choose(true)}
          aria-pressed={soundOn}
        >
          On
        </button>
      </div>
    </div>
  );
}
