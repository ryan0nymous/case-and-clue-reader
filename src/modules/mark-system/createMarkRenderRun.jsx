import { SuspectRun } from './SuspectRun.jsx';

/**
 * Builds the interactive `renderRun` that page-reader injects, turning every
 * `suspect-ref` run into a tappable, markable target. This is the seam that
 * page-reader deliberately left open (its default renderRun is display-only).
 */
export function createMarkRenderRun({ marks, applyTool, gestureRef }) {
  return function markRenderRun(run, key) {
    if (run.type === 'text') return run.text;
    if (run.type === 'emphasis') {
      return (
        <em key={key} className="reader-emphasis">
          {run.text}
        </em>
      );
    }
    if (run.type === 'strong') {
      return (
        <strong key={key} className="reader-strong">
          {run.text}
        </strong>
      );
    }
    if (run.type === 'smallcaps') {
      return (
        <span key={key} className="reader-smallcaps">
          {run.text.toLowerCase()}
        </span>
      );
    }
    return (
      <SuspectRun
        key={key}
        text={run.text}
        icon={run.icon}
        occurrenceId={run.occurrenceId}
        suspectId={run.suspectId}
        mark={marks[run.occurrenceId]}
        onTap={applyTool}
        gestureRef={gestureRef}
      />
    );
  };
}
