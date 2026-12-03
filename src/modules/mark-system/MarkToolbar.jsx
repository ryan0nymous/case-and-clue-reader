import { COLOR_TOOLS, HIGHLIGHT_COLORS, MARK_COLORS, SHAPES, TOOLS } from './marksReducer.js';

/**
 * Tool selector. Pick a tool, then every tap on a name applies it.
 * Each button previews its own effect (the "Aa" glyph carries the mark class),
 * so the tool's meaning is visible rather than guessed from an icon.
 *
 * The colour row appears for every COLOURABLE tool. Which swatches it shows depends on
 * the tool: Highlight gets its soft pastels; cross-out / underline / shape get the
 * saturated palette (shared with bookmark tabs). When Shape is active, that row also
 * carries a box/circle toggle.
 */
export function MarkToolbar({
  tool,
  setTool,
  highlightColor,
  setHighlightColor,
  markColor,
  setMarkColor,
  shape,
  setShape,
  leading = null,
}) {
  const showColors = COLOR_TOOLS.has(tool);
  const isHighlight = tool === 'highlight';
  const colors = isHighlight ? HIGHLIGHT_COLORS : MARK_COLORS;
  const activeColor = isHighlight ? highlightColor : markColor;
  const setActiveColor = isHighlight ? setHighlightColor : setMarkColor;

  return (
    <div className="mark-toolbar">
      <div className="mark-toolbar__tools" role="group" aria-label="Marking tool">
        {/* Slot at the head of the row (App puts undo/redo here) so those controls
            share this row instead of costing a strip of their own. */}
        {leading}
        {TOOLS.map((t) => {
          const active = tool === t.id;
          const glyphClasses = ['mark-tool__glyph'];
          // The Shape tool previews the currently-selected shape; others use their id.
          const markType = t.id === 'shape' ? shape : t.id;
          glyphClasses.push(`mark--${markType}`);
          if (COLOR_TOOLS.has(t.id)) {
            glyphClasses.push(`mark-color--${t.id === 'highlight' ? highlightColor : markColor}`);
          }
          return (
            <button
              key={t.id}
              type="button"
              className={`mark-tool ${active ? 'is-active' : ''}`}
              onClick={() => setTool(t.id)}
              aria-pressed={active}
              title={t.label}
            >
              <span className={glyphClasses.join(' ')}>Aa</span>
              <span className="mark-tool__label">{t.label}</span>
            </button>
          );
        })}
      </div>

      {showColors && (
        <div className="mark-toolbar__colors" role="group" aria-label="Mark colour">
          {tool === 'shape' &&
            SHAPES.map((sh) => (
              <button
                key={sh.id}
                type="button"
                className={`mark-shape ${shape === sh.id ? 'is-active' : ''}`}
                onClick={() => setShape(sh.id)}
                aria-pressed={shape === sh.id}
                title={sh.label}
              >
                <span className={`mark-shape__glyph mark--${sh.id} mark-color--${markColor}`}>
                  Aa
                </span>
              </button>
            ))}
          {colors.map((c) => (
            <button
              key={c.id}
              type="button"
              /* mark-color--* supplies the colour via CSS so it follows the theme. */
              className={`mark-swatch mark-color--${c.id} ${activeColor === c.id ? 'is-active' : ''}`}
              onClick={() => setActiveColor(c.id)}
              aria-pressed={activeColor === c.id}
              aria-label={`Colour: ${c.label}`}
            />
          ))}
        </div>
      )}

      <p className="mark-toolbar__hint">
        Tip: tap a name, or <strong>drag across a row</strong> to mark several at once.
      </p>
    </div>
  );
}
