/**
 * The two pieces of UI for arm-then-tap answering: the banner shown while armed,
 * and the confirmation sheet for the cell that was tapped.
 *
 * The banner deliberately does NOT cover the grid. The reader has to be able to
 * see the page to pick from it, and it also has to be obvious that marking is
 * suspended — hence the explicit line saying so rather than relying on the reader
 * noticing the toolbar has dimmed.
 */

/** Rebuild a cell's sprite tile from the page's own grid block, so the confirmation
 *  sheet shows the actual icon rather than a description of it. Same maths as
 *  SuspectRun: percentage offsets across (n-1) gaps. */
function tileStyle(book, nominee) {
  const page = book.pages.find((p) => p.pageNumber === nominee.page);
  const block = page && page.blocks.find((b) => b.type === 'suspect-icon-grid');
  if (!block) return null;
  const i = block.cells.findIndex(
    ([r, c]) => r === nominee.row - 1 && c === nominee.col - 1
  );
  if (i < 0) return null;
  const cols = block.atlasCols;
  const rows = Math.ceil(block.cells.length / cols);
  return {
    backgroundImage: `url("${block.atlas}")`,
    backgroundSize: `${cols * 100}% ${rows * 100}%`,
    backgroundPosition:
      `${cols > 1 ? ((i % cols) / (cols - 1)) * 100 : 0}% ` +
      `${rows > 1 ? (Math.floor(i / cols) / (rows - 1)) * 100 : 0}%`,
  };
}

export function SolveArmedBanner({ onCancel, noun = 'icon' }) {
  return (
    <div className="solve-armed" role="status">
      <div className="solve-armed__text">
        <strong>Tap the {noun} you think is the answer.</strong>
        <span>Marking is paused until you do.</span>
      </div>
      <button type="button" className="solve-armed__cancel" onClick={onCancel}>
        Cancel
      </button>
    </div>
  );
}

export function SolveConfirmSheet({ book, nominee, onConfirm, onBack }) {
  const style = tileStyle(book, nominee);
  // Coordinates only make sense on a positional icon grid. A word/chip grid (nominee has no
  // row/col) and the concealed round-table finale (page 9000) are named, not placed, so show
  // the tapped NAME instead of "Page X · Row · Column". Ordinary icon pages keep the readout.
  const byName = nominee.row == null || nominee.page >= 9000;
  const nomineeName = (book.suspects || []).find((s) => s.id === nominee.suspectId)?.name;
  return (
    <div className="solve-confirm" role="dialog" aria-modal="true">
      <div className="solve-confirm__panel">
        <h2 className="solve-confirm__heading">Is this your answer?</h2>
        {style && <div className="solve-confirm__tile" style={style} />}
        <p className="solve-confirm__where">
          {byName
            ? nomineeName || 'This one'
            : `Page ${nominee.page} · Row ${nominee.row} · Column ${nominee.col}`}
        </p>
        <div className="solve-confirm__actions">
          <button type="button" className="solve-confirm__back" onClick={onBack}>
            Go back
          </button>
          <button type="button" className="solve-confirm__go" onClick={onConfirm}>
            Yes, check it
          </button>
        </div>
      </div>
    </div>
  );
}

/** Wrong-answer notice. Deliberately says nothing about WHERE the answer is —
 *  no "right page", no warmer/colder. With 7,500 cells any positional feedback
 *  would be farmable, which a typed name never was. */
export function SolveWrongNotice({ answerKey, onDismiss }) {
  return (
    <div className="solve-confirm" role="dialog" aria-modal="true">
      <div className="solve-confirm__panel">
        <h2 className="solve-confirm__heading">
          {answerKey.wrongGuessText || 'Not this one.'}
        </h2>
        {answerKey.wrongGuessHint && (
          <p className="solve-confirm__where">{answerKey.wrongGuessHint}</p>
        )}
        <div className="solve-confirm__actions">
          <button type="button" className="solve-confirm__go" onClick={onDismiss}>
            Keep looking
          </button>
        </div>
      </div>
    </div>
  );
}
