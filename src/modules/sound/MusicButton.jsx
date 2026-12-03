/**
 * A compact, always-visible speaker toggle for the background music bed, for titles that
 * want the control out where the reader can reach it (not buried in Settings). Lives in
 * the page-reader header accessory slot, gated by `features.music`.
 *
 * Icon-only to stay narrow beside the puzzle-tool buttons. It mirrors the same on/off
 * state the Settings MusicToggle owns (both call the shared setMusicOn), so the two never
 * disagree. Toggling ON is itself the user gesture iOS needs for the bed to start.
 */
export function MusicButton({ musicOn, setMusicOn }) {
  return (
    <button
      type="button"
      className={`music-button${musicOn ? ' is-on' : ''}`}
      onClick={() => setMusicOn(!musicOn)}
      aria-pressed={musicOn}
      aria-label={musicOn ? 'Turn music off' : 'Turn music on'}
      title={musicOn ? 'Music on' : 'Music off'}
    >
      <span aria-hidden="true">{musicOn ? '🔊' : '🔇'}</span>
    </button>
  );
}
