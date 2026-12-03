import { memo } from 'react';

/**
 * The fillable Investigation Page (The Killer Is An Icon, block type "worksheet").
 *
 * A real editable page in the reading sequence: a table of candidate rows, the
 * clue-working boxes, and the answer. Values are held by the notebook and saved to
 * IndexedDB alongside bookmarks and the scratchpad, keyed by book id — so what a
 * reader types survives a reload exactly as their marks do.
 *
 * Field values are a flat map on `worksheet.values`, addressed by composite key:
 *   candidate cell -> `cand.<row>.<colKey>`   working box -> `working.<key>`
 *   answer field   -> `answer.<key>`          notes       -> `notes`
 * `worksheet.setField(key, value)` writes one. When no worksheet controller is
 * supplied (any other title that somehow carries the block), it renders read-only.
 */
export const Worksheet = memo(function Worksheet({ block, worksheet }) {
  const values = (worksheet && worksheet.values) || {};
  const setField = (worksheet && worksheet.setField) || null;
  const readOnly = !setField;
  const f = block.fields || {};

  const field = (key, kind, extra) => {
    const v = values[key];
    if (kind === 'check') {
      return (
        <input
          type="checkbox"
          className="worksheet__check"
          checked={!!v}
          disabled={readOnly}
          onChange={(e) => setField && setField(key, e.target.checked)}
          aria-label={extra && extra.label}
        />
      );
    }
    if (kind === 'textarea') {
      return (
        <textarea
          className="worksheet__textarea"
          value={v || ''}
          readOnly={readOnly}
          rows={3}
          onChange={(e) => setField && setField(key, e.target.value)}
          aria-label={extra && extra.label}
        />
      );
    }
    return (
      <input
        type="text"
        className="worksheet__input"
        value={v || ''}
        readOnly={readOnly}
        onChange={(e) => setField && setField(key, e.target.value)}
        aria-label={extra && extra.label}
      />
    );
  };

  const cand = f.candidates;

  return (
    <div className="worksheet" key={block.id}>
      {cand && (
        <div className="worksheet__section">
          {cand.label && <div className="worksheet__caption">{cand.label}</div>}
          <div className="worksheet__tablewrap">
            <table className="worksheet__table">
              <thead>
                <tr>
                  <th className="worksheet__rownum" scope="col">#</th>
                  {cand.columns.map((c) => (
                    <th key={c.key} scope="col">{c.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: cand.rows }).map((_, r) => (
                  <tr key={r}>
                    <td className="worksheet__rownum">{r + 1}</td>
                    {cand.columns.map((c) => (
                      <td key={c.key} className={`worksheet__cell worksheet__cell--${c.kind}`}>
                        {field(`cand.${r}.${c.key}`, c.kind, { label: `${c.label} row ${r + 1}` })}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {(f.working || f.answer) && (
        <div className="worksheet__boxes">
          {(f.working || []).map((w) => (
            <label key={w.key} className="worksheet__box">
              <span className="worksheet__box-label">{w.label}</span>
              {field(`working.${w.key}`, w.kind, { label: w.label })}
            </label>
          ))}
          {(f.answer || []).map((w) => (
            <label key={w.key} className="worksheet__box worksheet__box--answer">
              <span className="worksheet__box-label">{w.label}</span>
              {field(`answer.${w.key}`, w.kind, { label: w.label })}
            </label>
          ))}
        </div>
      )}

      {f.notes && (
        <label className="worksheet__notes">
          <span className="worksheet__box-label">{f.notes.label}</span>
          {field(f.notes.key || 'notes', 'textarea', { label: f.notes.label })}
        </label>
      )}
    </div>
  );
});
