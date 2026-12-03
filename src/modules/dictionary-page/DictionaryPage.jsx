/**
 * One dictionary page (Lost for Words / the Dictionary Detective line): guide words in the
 * header over a double rule, then two fixed columns of entries, with the region's letter on
 * a tab at the page edge.
 *
 * Every headword is an ordinary suspect-ref run, occurrenceId `p{page}-e{i}`, so marking,
 * undo and saving work exactly as on any other page. The compact `entries` form dies here,
 * the same trick as the suspect-grid's `words`.
 *
 * Columns are FIXED by the data (first half left, second half right), never reflowed by
 * screen width, so "left/right column" stays an objective clue axis on every device.
 *
 * Words in ALL CAPITALS inside a definition are the book's planted cross-references and
 * small-capital mentions (the exporter guarantees no other all-caps words survive), so they
 * are set in true small capitals.
 */
const CAPS = /\b([A-Z]{2,})\b/;

function senseText(text, key) {
  const parts = text.split(CAPS);
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <span key={`${key}-${i}`} className="dict-sc">
        {part.toLowerCase()}
      </span>
    ) : (
      part
    )
  );
}

function capitalise(w) {
  return w ? w.charAt(0).toUpperCase() + w.slice(1) : '';
}

function Entry({ entry, index, page, suspects, renderRun }) {
  const suspect = suspects[entry.s];
  const numbered = entry.senses.length > 1;
  return (
    <p className="dict-entry">
      {renderRun(
        {
          type: 'suspect-ref',
          text: entry.display,
          suspectId: suspect ? suspect.id : undefined,
          occurrenceId: `p${page.pageNumber}-e${index}`,
        },
        `e${index}`
      )}
      {', '}
      {entry.pos && <span className="dict-pos">{entry.pos}</span>}
      {entry.origin && <span className="dict-ety"> [{entry.origin}.]</span>}{' '}
      {entry.senses.map((s, k) => (
        <span key={k} className="dict-sense">
          {numbered && <span className="dict-sn">{k + 1}.</span>}
          {numbered && ' '}
          {senseText(s, `s${k}`)}{' '}
        </span>
      ))}
    </p>
  );
}

export function DictionaryPage({ block, page, suspects, renderRun }) {
  const half = Math.ceil(block.entries.length / 2);
  const cols = [block.entries.slice(0, half), block.entries.slice(half)];
  return (
    <div className="dict">
      <div className="dict-head">
        <span>{capitalise(block.guideLeft)}</span>
        <span>{capitalise(block.guideRight)}</span>
      </div>
      <div className="dict-rules" />
      <div className="dict-cols">
        {cols.map((col, c) => (
          <div key={c} className="dict-col">
            {col.map((entry, i) => (
              <Entry
                key={i}
                entry={entry}
                index={c === 0 ? i : half + i}
                page={page}
                suspects={suspects}
                renderRun={renderRun}
              />
            ))}
          </div>
        ))}
      </div>
      <ThumbTab letter={block.region} />
    </div>
  );
}

/**
 * The thumb-index tab: the region letter on a tab at the page's outer edge, sliding lower
 * for each letter like a real thumb-indexed dictionary.
 */
function ThumbTab({ letter }) {
  const idx = Math.max(0, (letter || 'A').charCodeAt(0) - 65);
  return (
    <div className="dict-thumb" style={{ top: `${6 + (idx / 25) * 70}%` }} aria-hidden="true">
      {letter}
    </div>
  );
}

/**
 * A worked example for the rules pages: a few real entries set exactly as a dictionary page
 * sets them (guide words, small capitals), so the reader SEES what a trace looks like before
 * hunting for one. Not part of the puzzle: headwords are plain text, never markable.
 *
 * Block shape: { label, guideLeft, guideRight, guideHit: 'left'|'right', caption,
 *   entries: [ {display, pos, origin, senses} | {more: true} | {gap: text} | {note: text} ] }
 * `{{...}}` inside a sense highlights the trace.
 */
const HIT = /\{\{(.+?)\}\}/;

function sampleSense(text, key) {
  return text.split(HIT).map((part, i) =>
    i % 2 === 1 ? (
      <mark key={`${key}-h${i}`} className="dict-sample__hit">
        {senseText(part, `${key}-h${i}`)}
      </mark>
    ) : (
      senseText(part, `${key}-${i}`)
    )
  );
}

export function DictionarySample({ block }) {
  const guide = (side, word) =>
    block.guideHit === side ? (
      <mark className="dict-sample__hit">{capitalise(word)}</mark>
    ) : (
      capitalise(word)
    );
  return (
    <figure className="dict-sample">
      {block.label && <figcaption className="dict-sample__label">{block.label}</figcaption>}
      <div className="dict dict--sample">
        {block.guideLeft && (
          <>
            <div className="dict-head">
              <span>{guide('left', block.guideLeft)}</span>
              <span>{guide('right', block.guideRight)}</span>
            </div>
            <div className="dict-rules" />
          </>
        )}
        {block.entries.map((e, i) => {
          if (e.more) return <p key={i} className="dict-sample__more">{'⋯'}</p>;
          if (e.gap) return <p key={i} className="dict-sample__gap">{e.gap}</p>;
          if (e.note) return <p key={i} className="dict-sample__note">{e.note}</p>;
          const numbered = e.senses.length > 1;
          return (
            <p key={i} className="dict-entry">
              <span className="dict-sample__head">{e.display}</span>
              {', '}
              {e.pos && <span className="dict-pos">{e.pos}</span>}
              {e.origin && <span className="dict-ety"> [{e.origin}.]</span>}{' '}
              {e.senses.map((s, k) => (
                <span key={k} className="dict-sense">
                  {numbered && <span className="dict-sn">{k + 1}.</span>}
                  {numbered && ' '}
                  {sampleSense(s, `${i}-${k}`)}{' '}
                </span>
              ))}
            </p>
          );
        })}
      </div>
      {block.caption && <p className="dict-sample__caption">{block.caption}</p>}
    </figure>
  );
}

/** A region's opening page: a large letter in a double-ruled frame. */
export function DictionaryOpener({ block }) {
  return (
    <div className="dict-opener">
      <div className="dict-opener__orn" aria-hidden="true">
        {'❦ ❦ ❦'}
      </div>
      <div className="dict-opener__letter">{block.letter}</div>
      <h2 className="dict-opener__title">{block.title}</h2>
      {block.motto && <p className="dict-opener__motto">{block.motto}</p>}
      <div className="dict-opener__orn" aria-hidden="true">
        {'❦'}
      </div>
      <ThumbTab letter={block.letter} />
    </div>
  );
}
