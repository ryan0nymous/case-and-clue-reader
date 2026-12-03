import { THEMES } from './useTheme.js';

/** Night/Paper switch. Lives in the reader's contents (TOC) menu. */
export function ThemeToggle({ theme, setTheme }) {
  return (
    <div className="theme-toggle">
      <span className="theme-toggle__label">Theme</span>
      <div className="theme-toggle__opts" role="group" aria-label="Reading theme">
        {THEMES.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`theme-toggle__btn ${theme === t.id ? 'is-active' : ''}`}
            onClick={() => setTheme(t.id)}
            aria-pressed={theme === t.id}
          >
            {t.label}
          </button>
        ))}
      </div>
    </div>
  );
}
