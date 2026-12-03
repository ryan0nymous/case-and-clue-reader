import { LaunchButton } from '../reader-chrome/index.js';

export function SolveButton({ onClick }) {
  return <LaunchButton glyph="✓" label="Solve" onClick={onClick} />;
}
