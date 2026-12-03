/**
 * A bottom-bar launcher button: a glyph over a small label. Used for Settings and Docs.
 * (The Tools launcher is its own component because its glyph previews the active tool.)
 */
export function LaunchButton({ glyph, label, onClick }) {
  return (
    <button type="button" className="launch-btn" onClick={onClick}>
      <span className="launch-btn__glyph" aria-hidden="true">
        {glyph}
      </span>
      <span className="launch-btn__label">{label}</span>
    </button>
  );
}
