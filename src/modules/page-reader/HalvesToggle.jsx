/**
 * On/Off switch for the icon-grid halves divider. Lives in the Settings sheet,
 * mirroring ThemeToggle's shape so the two read as one settings list. Only shown
 * for titles whose clues use page halves (gated by `features.halvesDivider`).
 */
export function HalvesToggle({ on, setOn }) {
  return (
    <div className="halves-toggle">
      <span className="halves-toggle__label">Halves divider</span>
      <div className="halves-toggle__opts" role="group" aria-label="Halves divider">
        {[
          ['On', true],
          ['Off', false],
        ].map(([label, value]) => (
          <button
            key={label}
            type="button"
            className={`halves-toggle__btn ${on === value ? 'is-active' : ''}`}
            onClick={() => setOn(value)}
            aria-pressed={on === value}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
