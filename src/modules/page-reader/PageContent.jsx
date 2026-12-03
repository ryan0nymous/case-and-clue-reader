/**
 * Renders one book page's blocks. Layout-only; interactivity comes via the
 * injected `renderRun`. `dir` (1 forward / -1 back) picks the turn animation.
 *
 * NOTE: this file/component is NOT named "PageView" on purpose. In dev, Vite
 * serves each module at its own URL, and a file called PageView.jsx is silently
 * blocked by ad/privacy blockers (EasyPrivacy et al. match "PageView" as an
 * analytics pageview beacon) — the request fails, the app never mounts, blank
 * screen. Production is unaffected (filenames are hashed away in the bundle), but
 * keep this name tracker-neutral so the dev server works in a real browser.
 */
import { Worksheet } from './Worksheet.jsx';
import { SpoilerCover } from './SpoilerCover.jsx';
import { DictionaryPage, DictionaryOpener, DictionarySample } from '../dictionary-page/index.js';
import { editable, useTextEdit } from '../text-editor/index.js';
import { CaseBoardSample } from '../case-board/index.js';
import { LetterGrid } from '../word-search/index.js';

export function PageContent({
  page,
  suspects,
  renderRun,
  dir,
  halvesDivider = false,
  worksheet = null,
  chipGrid = false,
  spoilerRevealed = true,
  onRevealSpoiler = null,
}) {
  const ed = useTextEdit();
  // dir 0/null = no animation. Pages appended during continuous scroll must not
  // animate in; only a deliberate jump (swipe / TOC) does.
  const anim = !dir ? '' : dir < 0 ? 'reader-page--back' : 'reader-page--fwd';
  // Map a page's layout to a modifier class (centered, cover, …). Content is authored
  // by us, so the value is trusted.
  const layout = page.layout ? `reader-page--${page.layout}` : '';
  // A reveal page stays behind its cover until the reader taps to uncover it. The
  // page number still shows above (from PageReader), so number-arithmetic clues are
  // unaffected; only this page's body is withheld.
  if (page.spoiler && !spoilerRevealed) {
    return (
      <article className={`reader-page ${anim} ${layout}`}>
        <SpoilerCover spoiler={page.spoiler} onReveal={onRevealSpoiler} />
      </article>
    );
  }
  return (
    <article className={`reader-page ${anim} ${layout}`}>
      {page.blocks.map((block) =>
        renderBlock(block, page, suspects, renderRun, halvesDivider, worksheet, chipGrid, ed)
      )}
    </article>
  );
}

/**
 * Optional overlay on an icon grid marking where the half-boundaries fall, so a
 * reader working clues 12/13 ("lower half" / "right half") doesn't have to count
 * rows and columns by hand. Toggled per reader in Settings; the rules page
 * promises it. Purely a guide — `pointer-events: none` so it never intercepts a
 * tap meant for a cell beneath it.
 *
 * Geometry is read from the grid itself. Cells are 0-indexed; every row is the
 * same height (square cells, gap:0), so a boundary at k rows from the top sits at
 * exactly k/rows of the grid's height, and likewise for columns. The vertical
 * split is always columns 1-5 | 6-10 (a line at 50%). For the horizontal split:
 *   - EVEN rows (body pages, 16) — a clean line at 50%.
 *   - ODD rows (chapter openers, 11) — the middle row belongs to NEITHER half
 *     (settled house ruling), so it's shown as a banded gutter with a line above
 *     AND below it rather than a single divider.
 */
function HalvesDivider({ rows, cols }) {
  const parts = [];
  // Vertical split between the left and right halves.
  parts.push(
    <div
      key="v"
      className="halves-guide__v"
      style={{ left: `${(Math.floor(cols / 2) / cols) * 100}%` }}
    />
  );
  if (rows % 2 === 0) {
    parts.push(
      <div
        key="h"
        className="halves-guide__h"
        style={{ top: `${(rows / 2 / rows) * 100}%` }}
      />
    );
  } else {
    const mid = (rows - 1) / 2; // 0-indexed middle row, in neither half
    const top = (mid / rows) * 100;
    const height = (1 / rows) * 100;
    parts.push(
      <div
        key="band"
        className="halves-guide__band"
        style={{ top: `${top}%`, height: `${height}%` }}
      />
    );
  }
  return (
    <div className="halves-guide" aria-hidden="true">
      {parts}
    </div>
  );
}

/**
 * The front-matter Delegate Registry, rendered from explicit `suspectIds` in printed
 * order (NOT "all suspects" — the killer is deliberately absent from the registry).
 * Each row is its own markable occurrence, keyed `reg-{suspectId}`, so crossing a name
 * off the registry is independent of that name's thousands of grid occurrences —
 * per-occurrence marking, exactly as on paper.
 */
function registryRows(block, suspects, renderRun) {
  const byId = new Map(suspects.map((s) => [s.id, s]));
  return (block.suspectIds || []).map((sid) => {
    const suspect = byId.get(sid);
    if (!suspect) return null;
    return (
      <div key={sid} className="registry-row">
        <span className="registry-row__name">
          {renderRun(
            {
              type: 'suspect-ref',
              text: suspect.name,
              suspectId: suspect.id,
              occurrenceId: `reg-${suspect.id}`,
            },
            `reg-${sid}`
          )}
        </span>
        <span className="registry-row__origins">
          {(suspect.origins || []).map((o, i) => (
            <span key={i} className="registry-origin">
              <span className="registry-origin__lang">{o.language}</span>
              {o.country ? <span className="registry-origin__country">{o.country}</span> : null}
            </span>
          ))}
        </span>
      </div>
    );
  });
}

/**
 * Expand a compact suspect-grid (`words`: indices into suspects[]) into the same
 * run shape the rest of the app already speaks, deriving each occurrenceId as
 * `p{pageNumber}-w{index}`. Doing the expansion HERE means mark-system,
 * action-history and persistence never learn about the compact encoding — they
 * keep seeing ordinary suspect-ref runs.
 */
// Within a multi-word entry ("Red Deer", "Loch Ness Monster") the internal spaces become
// NARROW NO-BREAK SPACE (U+202F): justification and `word-spacing` act only on ordinary
// U+0020, so the gaps BETWEEN entries stay wide and elastic while the gap WITHIN one entry
// stays tight and fixed — the multi-word name reads as a single unit and never wraps
// mid-name. Display-only; the suspect's stored name keeps ordinary spaces.
function gridDisplayName(name, chipGrid) {
  // In chipGrid mode each suspect is an inline-block chip with normal spacing
  // and can't wrap mid-name (.reader-suspect is white-space:nowrap), so keep
  // ordinary spaces — the narrow no-break space is what reads too tight.
  if (chipGrid) return name;
  return name.indexOf(' ') === -1 ? name : name.replace(/ /g, ' ');
}

function gridRuns(block, page, suspects, renderRun, chipGrid) {
  const out = [];
  block.words.forEach((idx, i) => {
    const suspect = suspects[idx];
    if (!suspect) return;
    if (i > 0) out.push(' ');
    out.push(
      renderRun(
        {
          type: 'suspect-ref',
          text: gridDisplayName(suspect.name, chipGrid),
          suspectId: suspect.id,
          occurrenceId: `p${page.pageNumber}-w${i}`,
        },
        `${block.id}-${i}`
      )
    );
  });
  return out;
}

/**
 * Expand a compact icon grid (`cells`: [row, col, suspectIndex] triples) into the
 * same suspect-ref runs everything else already speaks, carrying an `icon`
 * descriptor for the leaf to paint. Same trick as gridRuns above: the compact
 * form dies here, so mark-system, action-history and persistence keep seeing
 * ordinary occurrences.
 *
 * occurrenceId is POSITIONAL — `p{page}-r{row}-c{col}` — not reading-order like
 * the word titles' `p{page}-w{i}`. These grids have holes where a chapter
 * heading sits, and the clues address cells by coordinate ("the icon directly
 * below it"), so position is the stable identity. It also means a reader's marks
 * survive an icon being swapped during curation.
 *
 * The tile's place in the sprite comes from its index in `cells`, which is the
 * order the atlas was packed in.
 */
function iconGridRuns(block, page, suspects, renderRun) {
  const cols = block.atlasCols;
  const rows = Math.ceil(block.cells.length / cols);
  return block.cells.map(([r, c, si], i) => {
    const suspect = suspects[si];
    return renderRun(
      {
        type: 'suspect-ref',
        suspectId: suspect ? suspect.id : undefined,
        occurrenceId: `p${page.pageNumber}-r${r}-c${c}`,
        icon: {
          atlas: block.atlas,
          row: r,
          col: c,
          tx: i % cols,
          ty: Math.floor(i / cols),
          cols,
          rows,
          // 'silhouette' -> alpha-mask tiles the theme paints (The Killer Is An
          // Icon); undefined -> colour tiles drawn as background-image (IACBTM).
          render: block.render,
        },
      },
      `${block.id}-${i}`
    );
  });
}

function blockRuns(block, renderRun) {
  return block.runs
    ? block.runs.map((r, i) => renderRun(r, `${block.id}-${i}`))
    : block.text;
}

/**
 * The text of a prose block (title page, story, rules, clue pages). With the dev text editor
 * on, each piece becomes editable under its edit key: the block id, or "<id>.<run index>"
 * for a run. Suspect runs stay tappable. Without the editor this is exactly blockRuns.
 */
function proseRuns(block, renderRun, ed) {
  if (!block.runs) return editable(ed, block.id, block.text);
  return block.runs.map((r, i) => {
    const key = `${block.id}-${i}`;
    if (!(ed && ed.on) || (r.type !== 'text' && r.type !== 'strong' && r.type !== 'emphasis')) {
      return renderRun(r, key);
    }
    const text = editable(ed, `${block.id}.${i}`, r.text);
    return r.type === 'text' ? text : renderRun({ ...r, text }, key);
  });
}

function renderBlock(block, page, suspects, renderRun, halvesDivider = false, worksheet = null, chipGrid = false, ed = null) {
  switch (block.type) {
    case 'dictionary':
      return (
        <DictionaryPage
          key={block.id}
          block={block}
          page={page}
          suspects={suspects}
          renderRun={renderRun}
        />
      );
    case 'dictionary-opener':
      return <DictionaryOpener key={block.id} block={block} />;
    case 'dictionary-sample':
      return <DictionarySample key={block.id} block={block} />;
    case 'case-board-sample':
      return <CaseBoardSample key={block.id} block={block} />;
    case 'worksheet':
      return <Worksheet key={block.id} block={block} worksheet={worksheet} />;
    case 'letter-grid':
      return <LetterGrid key={block.id} block={block} page={page} />;
    case 'icon-row':
      // A run of clue-example icons (their printed white-on-black form), laid out
      // as a spaced, labelled row with room to breathe from the task text.
      return (
        <div key={block.id} className="reader-icon-row">
          {block.icons.map((ic, i) => (
            <figure key={i} className="reader-icon-row__item">
              <img className="reader-icon-row__img" src={ic.src} alt={ic.label || ''} />
              {ic.label && <figcaption className="reader-icon-row__cap">{ic.label}</figcaption>}
            </figure>
          ))}
        </div>
      );
    case 'heading':
      return (
        <h2 key={block.id} className="reader-heading">
          {editable(ed, block.id, block.text)}
        </h2>
      );
    case 'suspect-grid':
      return (
        <div key={block.id} className="reader-grid">
          {block.words
            ? gridRuns(block, page, suspects, renderRun, chipGrid)
            : blockRuns(block, renderRun)}
        </div>
      );
    case 'suspect-icon-grid': {
      // Fixed CSS grid rather than a flow: every cell is placed by its own
      // row/column, so a chapter opener's missing cells simply stay empty
      // instead of everything after them shuffling up a slot.
      // Grid rows come from the cells' own coordinates (0-indexed), NOT from
      // atlasCols — that divisor packs the sprite sheet (13 wide) and is unrelated
      // to the reading grid's column count.
      // The reading-grid width is per-book: `cols` comes from the block (sourced
      // from tiles.json's grid.cols — 14 for The Killer Is An Icon). Falls back to
      // 10 so IACBTM, which carries no `cols`, renders exactly as before.
      const gridCols = block.cols || 10;
      const gridRows = block.cells.reduce((m, c) => Math.max(m, c[0]), 0) + 1;
      return (
        <div
          key={block.id}
          className="reader-icon-grid"
          style={{ '--grid-cols': gridCols }}
        >
          {iconGridRuns(block, page, suspects, renderRun)}
          {halvesDivider && <HalvesDivider rows={gridRows} cols={gridCols} />}
        </div>
      );
    }
    case 'subtitle':
      return (
        <p key={block.id} className="reader-subtitle">
          {proseRuns(block, renderRun, ed)}
        </p>
      );
    case 'author':
      return (
        <p key={block.id} className="reader-author">
          {editable(ed, block.id, block.text)}
        </p>
      );
    case 'epigraph':
      // Runs when present (so an epigraph can carry emphasis/strong — a spoken line or
      // a stated rule often needs a word lifted out), plain text otherwise. Existing
      // epigraphs authored with only `text` are unaffected.
      return (
        <p key={block.id} className="reader-epigraph">
          {proseRuns(block, renderRun, ed)}
        </p>
      );
    case 'ornament':
      return (
        <div key={block.id} className="reader-ornament" aria-hidden="true">
          <svg viewBox="0 0 120 12" width="120" height="12" focusable="false">
            <path
              d="M0 6h44M76 6h44"
              stroke="currentColor"
              strokeWidth="1"
              opacity="0.5"
            />
            <path
              d="M60 1l4.5 5-4.5 5-4.5-5z"
              fill="currentColor"
              opacity="0.85"
            />
            <circle cx="50" cy="6" r="1.4" fill="currentColor" opacity="0.6" />
            <circle cx="70" cy="6" r="1.4" fill="currentColor" opacity="0.6" />
          </svg>
        </div>
      );
    case 'suspect-registry':
      return (
        <div key={block.id} className="registry">
          {registryRows(block, suspects, renderRun)}
        </div>
      );
    case 'paragraph':
      return (
        <p
          key={block.id}
          className={`reader-paragraph ${block.dropCap ? 'reader-paragraph--dropcap' : ''}`}
        >
          {proseRuns(block, renderRun, ed)}
        </p>
      );
    case 'suspect-list-item':
      return (
        <div key={block.id} className="reader-suspect-row">
          {blockRuns(block, renderRun)}
        </div>
      );
    case 'name-list':
      // A printed reference list (Register / Wedding Party / Ushers / Ticket), laid out
      // as scannable newspaper columns. Plain text on purpose — reference matter, not
      // tappable suspects — so a name here (the killer is on the Register) never spoils.
      return (
        <ul
          key={block.id}
          className="reader-name-list"
          style={block.columns ? { '--nl-cols': String(block.columns) } : undefined}
        >
          {(block.names || []).map((n, i) => (
            <li key={i} className="reader-name-list__item">
              {n}
            </li>
          ))}
        </ul>
      );
    case 'clue-callout':
      return (
        <aside key={block.id} className="reader-clue">
          {editable(ed, block.id, block.text)}
        </aside>
      );
    case 'divider':
      return <hr key={block.id} className="reader-divider" />;
    case 'image':
      // Render the image when a source is present (data URI preferred so it survives
      // the single-file build); otherwise fall back to the accessibility text.
      return block.src ? (
        <img
          key={block.id}
          className="reader-image"
          src={block.src}
          alt={block.text || ''}
        />
      ) : (
        <div key={block.id} className="reader-image-fallback">
          {block.text}
        </div>
      );
    case 'svg':
      // Baked-in inline markup (e.g. a QR code) — self-contained, no runtime fetch, so
      // it survives the single-file build and offline file:// opens.
      return (
        <div
          key={block.id}
          className="reader-svg"
          dangerouslySetInnerHTML={{ __html: block.markup || '' }}
        />
      );
    case 'link':
      return (
        <a
          key={block.id}
          className="reader-link"
          href={block.href}
          target="_blank"
          rel="noopener noreferrer"
        >
          {block.text}
        </a>
      );
    default:
      return null;
  }
}
