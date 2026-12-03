import { TRACE_KINDS, letterCount, regionOf } from './useCaseBoard.js';

const cap = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : '');
const kindLabel = (id) => (TRACE_KINDS.find((k) => k.id === id) || {}).label || id;

/**
 * A picture of part of the case board for the rules pages, drawn with the board's own styles
 * so it always looks like the real thing. Nothing in it is tappable.
 *
 * Block shape: { label, slots: [text|null] (optional), selected, boardWords: [{text, traces, out}],
 *   caption }
 */
export function CaseBoardSample({ block }) {
  return (
    <figure className="dict-sample cb-sample" aria-hidden="true">
      {block.label && <figcaption className="dict-sample__label">{block.label}</figcaption>}
      {block.slots && (
        <div className="cb-slots">
          {block.slots.map((text, i) => (
            <span
              key={i}
              className={`cb-slot ${block.selected === i ? 'is-selected' : ''} ${text ? 'is-filled' : ''}`}
            >
              <span className="cb-slot__num">{i + 1}</span>
              <span className="cb-slot__text">{text || ' '}</span>
            </span>
          ))}
        </div>
      )}
      {block.boardWords && (
        <ul className="cb-words">
          {block.boardWords.map((w) => (
            <li key={w.text} className={`cb-word ${w.out ? 'is-out' : ''}`}>
              <div className="cb-word__top">
                <span className="cb-word__name">{cap(w.text)}</span>
                <span className="cb-word__meta">
                  {regionOf(w.text)} · {letterCount(w.text)} letters
                </span>
                <span className="cb-link">{w.out ? 'Bring back' : 'Rule out'}</span>
                <span className="cb-link">Remove</span>
              </div>
              <div className="cb-traces">
                {(w.traces || []).map((t, i) => (
                  <span key={i} className="cb-chip">
                    {kindLabel(t.kind)} · {t.region} ×
                  </span>
                ))}
                <span className="cb-chip cb-chip--add">+ trace</span>
              </div>
            </li>
          ))}
        </ul>
      )}
      {block.caption && <p className="dict-sample__caption">{block.caption}</p>}
    </figure>
  );
}
