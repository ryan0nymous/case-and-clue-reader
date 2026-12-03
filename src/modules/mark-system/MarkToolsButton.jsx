import { COLOR_TOOLS } from './marksReducer.js';

/**
 * The "Tools" launcher on the bottom bar. Its glyph previews the ACTIVE tool (and its
 * colour), so you can see what's selected without opening the picker. Tapping opens the
 * Tools sheet (the MarkToolbar).
 */
export function MarkToolsButton({ tool, shape, highlightColor, markColor, onOpen }) {
  const markType = tool === 'shape' ? shape : tool;
  const colorId = tool === 'highlight' ? highlightColor : markColor;
  const glyphClasses = ['mark-tool__glyph', `mark--${markType}`];
  if (COLOR_TOOLS.has(tool)) glyphClasses.push(`mark-color--${colorId}`);

  return (
    <button type="button" className="launch-btn launch-btn--tools" onClick={onOpen}>
      <span className={glyphClasses.join(' ')}>Aa</span>
      <span className="launch-btn__label">Tools</span>
    </button>
  );
}
