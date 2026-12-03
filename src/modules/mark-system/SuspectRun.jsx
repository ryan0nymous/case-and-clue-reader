import { memo } from 'react';

/**
 * One tappable, markable suspect name.
 *
 * Memoised: a page holds ~440 of these, and without memo every tap would
 * re-render all of them. Props are primitives plus `mark` (the object straight
 * out of the marks map — unchanged identity when untouched) and `onTap` (stable
 * by contract, see useMarkSystem), so the shallow compare reliably bails out and
 * only the tapped word re-renders. This matters on the iOS 16 target device.
 *
 * Tap vs. swipe: touch events fire on the element where the touch STARTED, for
 * the whole gesture — so we track movement here and only count it as a tap if
 * the finger stayed put (<10px). A page-turn swipe that begins on a word is
 * therefore never mistaken for a mark. The synthetic click that trails a touch
 * is suppressed with a timestamp guard, while a real mouse click (desktop, no
 * prior touch) still applies.
 */
export const SuspectRun = memo(function SuspectRun({
  text,
  icon,
  occurrenceId,
  suspectId,
  mark,
  onTap,
  gestureRef,
}) {
  // A picture-icon title renders a sprite tile where a word title renders a word.
  // Everything below — tap/swipe discrimination, memoisation, the mark classes —
  // is identical for both, which is the point: only the leaf changes, so
  // action-history and persistence never learn that icons exist.
  const silhouette = !!icon && icon.render === 'silhouette';
  const classes = icon
    ? silhouette
      ? ['icon-cell', 'icon-cell--silhouette']
      : ['icon-cell']
    : ['reader-suspect', 'mark-target'];
  if (mark) {
    classes.push(`mark--${mark.type}`);
    if (mark.color) classes.push(`mark-color--${mark.color}`);
  }

  // Percentage sprite positioning rather than pixel offsets, because the cell
  // size is whatever the grid works out to on the device. The divisor is
  // (n - 1), not n: at 100% the far edge of the sprite aligns with the far edge
  // of the cell, so the steps run across n-1 gaps.
  //
  // Colour tiles (IACBTM) paint the sprite as background-image. Silhouette tiles
  // pass the SAME geometry as CSS custom properties instead; the theme paints the
  // ink through a mask in mark-system-icons.css. Both compute the offset in JS to
  // avoid a calc() chain dividing by a custom property at the Safari 16.6 floor.
  let style;
  if (icon) {
    const size = `${icon.cols * 100}% ${icon.rows * 100}%`;
    const pos =
      `${icon.cols > 1 ? (icon.tx / (icon.cols - 1)) * 100 : 0}% ` +
      `${icon.rows > 1 ? (icon.ty / (icon.rows - 1)) * 100 : 0}%`;
    style = silhouette
      ? {
          gridRow: icon.row + 1,
          gridColumn: icon.col + 1,
          '--atlas': `url("${icon.atlas}")`,
          '--mask-size': size,
          '--mask-pos': pos,
        }
      : {
          gridRow: icon.row + 1,
          gridColumn: icon.col + 1,
          backgroundImage: `url("${icon.atlas}")`,
          backgroundSize: size,
          backgroundPosition: pos,
        };
  }

  return (
    <span
      className={classes.join(' ')}
      style={style}
      data-occurrence-id={occurrenceId}
      data-suspect-id={suspectId}
      onTouchStart={(e) => {
        const t = e.touches[0];
        gestureRef.current = { x: t.clientX, y: t.clientY, moved: false, lastTouchEnd: 0 };
      }}
      onTouchMove={(e) => {
        const g = gestureRef.current;
        if (!g) return;
        const t = e.touches[0];
        if (Math.abs(t.clientX - g.x) > 10 || Math.abs(t.clientY - g.y) > 10) {
          g.moved = true; // it's a swipe/scroll, not a tap
        }
      }}
      onTouchEnd={() => {
        const g = gestureRef.current;
        if (!g) return;
        g.lastTouchEnd = Date.now(); // suppress the synthetic click either way
        // suspectId rides along so a branching solve can match by WHO was tapped, not
        // just WHERE; marking ignores the extra arg.
        if (!g.moved) onTap(occurrenceId, suspectId);
      }}
      onClick={() => {
        const g = gestureRef.current;
        // Ignore the click that trails a touch we already handled.
        if (g && g.lastTouchEnd && Date.now() - g.lastTouchEnd < 700) return;
        onTap(occurrenceId, suspectId);
      }}
    >
      {icon ? null : text}
    </span>
  );
});
