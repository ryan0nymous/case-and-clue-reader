/**
 * Live text editor for the author (dev server only). Click any story, How to Play, clue or
 * solve-screen text and type; Save writes the edits to the title's text_edits.json and
 * rebuilds the book (scripts/text-editor-server.mjs). See SKILL.md.
 *
 * Production never runs any of this: App only mounts the provider when import.meta.env.DEV,
 * and `editable()` short-circuits on the same constant, so a build drops EditableText and
 * the bar entirely. With no provider, useTextEdit() is null and every caller renders the
 * plain text exactly as before.
 */
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';

const Ctx = createContext(null);

export function useTextEdit() {
  return useContext(Ctx);
}

/** The text itself, or (editor on) an editable span over it. */
export function editable(ed, editKey, text) {
  if (import.meta.env.DEV && ed && ed.on && editKey && typeof text === 'string') {
    return <EditableText key={editKey} editKey={editKey} text={text} />;
  }
  return text;
}

const DRAFT = (bookId) => `text-editor-draft:${bookId}`;
const MODE = 'text-editor-mode';

// Collapse runs of spaces (including the no-break spaces a browser types at the end of an
// editable span) to one, but never trim: a paragraph with a bold lead-in or small capitals is
// edited piece by piece, and the space at each join belongs to one of the pieces.
function readText(el) {
  return el.innerText.replace(/[ \s]+/g, ' ');
}

// The hard punctuation rules from the author's prose system. Warnings only; Save still works.
const LINT = [
  [/—|\s–\s/, 'has an em dash'],
  [/;/, 'has a semicolon'],
  [/…|\.\.\./, 'has an ellipsis'],
  [/!/, 'has an exclamation mark'],
];

function lint(pending) {
  const out = [];
  Object.entries(pending).forEach(([key, text]) => {
    LINT.forEach(([re, msg]) => {
      const words = text.split(' ');
      const quote = words.slice(0, 6).join(' ') + (words.length > 6 ? ' …' : '');
      if (re.test(text)) out.push(`“${quote}” ${msg}`);
    });
  });
  return out;
}

function EditableText({ editKey, text }) {
  const ed = useTextEdit();
  const ref = useRef(null);
  const shown = ed.pending[editKey] ?? text;

  // The span owns its own DOM text while it is being typed in; React only writes into it
  // when the value changed from outside (a reload after Save, Undo changes, a restored draft).
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && document.activeElement !== el && el.textContent !== shown) el.textContent = shown;
  }, [shown]);

  return (
    <span
      ref={ref}
      className="te-editable"
      contentEditable
      suppressContentEditableWarning
      spellCheck
      onInput={(e) => ed.setDraft(editKey, readText(e.currentTarget), text)}
      onKeyDown={(e) => {
        // Keep typing keys away from the reader (arrows turn pages, Ctrl+Z undoes marks).
        e.stopPropagation();
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
          e.preventDefault();
          ed.save();
        } else if (e.key === 'Enter' || e.key === 'Escape') {
          e.preventDefault();
          e.currentTarget.blur();
        }
      }}
      onPaste={(e) => {
        e.preventDefault();
        document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
      }}
      onBlur={(e) => {
        if (readText(e.currentTarget) !== shown) e.currentTarget.textContent = shown;
      }}
    />
  );
}

export function TextEditorProvider({ bookId, onSaved, children }) {
  const [enabled, setEnabled] = useState(false);
  const [on, setOn] = useState(() => {
    try {
      return localStorage.getItem(MODE) !== 'off';
    } catch {
      return true;
    }
  });
  const [pending, setPending] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(DRAFT(bookId)) || '{}');
    } catch {
      return {};
    }
  });
  const [status, setStatus] = useState('');
  const [notes, setNotes] = useState([]);
  const [help, setHelp] = useState(false);
  const busy = useRef(false);

  useEffect(() => {
    fetch(`/__text-edit/status?book=${encodeURIComponent(bookId)}`)
      .then((r) => r.json())
      .then((j) => setEnabled(Boolean(j.enabled)))
      .catch(() => setEnabled(false));
  }, [bookId]);

  useEffect(() => {
    try {
      if (Object.keys(pending).length) localStorage.setItem(DRAFT(bookId), JSON.stringify(pending));
      else localStorage.removeItem(DRAFT(bookId));
    } catch {
      /* a draft is a convenience; the editor works without it */
    }
  }, [pending, bookId]);

  const setDraft = useCallback((key, value, original) => {
    setStatus('');
    setPending((p) => {
      const next = { ...p };
      if (value === original) delete next[key];
      else next[key] = value;
      return next;
    });
  }, []);

  const pendingRef = useRef(pending);
  pendingRef.current = pending;

  const save = useCallback(async () => {
    const edits = pendingRef.current;
    if (busy.current || !Object.keys(edits).length) return;
    busy.current = true;
    setStatus('Saving…');
    try {
      const r = await fetch('/__text-edit/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ book: bookId, edits }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(`${j.error || r.statusText}${j.log ? `\n${j.log}` : ''}`);
      await onSaved();
      setPending({});
      setNotes((j.log || '').split('\n').filter((l) => l.startsWith('WARNING')));
      setStatus('Saved');
    } catch (e) {
      setStatus(`Not saved: ${e.message}`);
    } finally {
      busy.current = false;
    }
  }, [bookId, onSaved]);

  useEffect(() => {
    if (!enabled) return undefined;
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        save();
      } else if (e.altKey && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        setOn((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled, save]);

  useEffect(() => {
    try {
      localStorage.setItem(MODE, on ? 'on' : 'off');
    } catch {
      /* remembered mode is a convenience */
    }
  }, [on]);

  if (!enabled) return children;

  const count = Object.keys(pending).length;
  const warnings = [...lint(pending), ...notes];
  return (
    <Ctx.Provider value={{ on, pending, setDraft, save }}>
      {children}
      <style>{CSS}</style>
      <div id="te-bar" className={help ? 'te-help' : ''}>
        <button type="button" className="te-mode" onClick={() => setOn((v) => !v)} title="Alt+E">
          {on ? 'Editing' : 'Reading'}
        </button>
        <button type="button" onClick={save} disabled={!count} title="Ctrl+S">
          Save
        </button>
        <button type="button" className="te-ghost" disabled={!count} onClick={() => setPending({})}>
          Undo
        </button>
        <span className="te-status">
          {status || (count ? `${count} unsaved` : 'No changes')}
        </span>
        <button type="button" className="te-ghost" onClick={() => setHelp((v) => !v)}>
          ?
        </button>
        <p className="te-hint">
          Click any text that isn&rsquo;t a dictionary entry and type. Enter or Esc finishes a line.
          Save (Ctrl+S) writes your wording to the title&rsquo;s text_edits.json and rebuilds the
          book, keeping the old file in data/edit-backups. Unsaved changes survive a reload. Edit
          the clue cards and Laws on the Clues page; the Clues drawer copies them. Alt+E switches
          between editing and reading. This bar only exists on the dev server, never in a build.
        </p>
        {warnings.length > 0 && (
          <ul>
            {warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        )}
      </div>
    </Ctx.Provider>
  );
}

const CSS = `
.te-editable { outline: 1px dashed transparent; outline-offset: 2px; cursor: text; border-radius: 2px; }
.te-editable:hover { outline-color: #3f7d94; }
.te-editable:focus { outline: 2px solid #3f7d94; }
#te-bar { position: fixed; right: 8px; bottom: calc(env(safe-area-inset-bottom) + 92px); z-index: 10000;
  max-width: min(360px, calc(100vw - 16px)); background: #2a211a; color: #f6efe2; font: 13px/1.4 system-ui, sans-serif;
  padding: 5px 8px; display: flex; gap: 6px; align-items: center; flex-wrap: wrap;
  border-radius: 6px; box-shadow: 0 2px 10px rgba(0,0,0,.35); opacity: .92; }
#te-bar button { font: inherit; padding: 3px 9px; border: 0; border-radius: 4px; cursor: pointer;
  background: #a63a22; color: #f6efe2; }
#te-bar button:disabled { opacity: .45; cursor: default; }
#te-bar .te-mode { background: #3f7d94; }
#te-bar .te-ghost { background: transparent; border: 1px solid #6e5f4e; }
#te-bar .te-status { color: #cdbb98; white-space: pre-wrap; max-width: 260px; }
#te-bar .te-hint { display: none; margin: 0; flex-basis: 100%; color: #cdbb98; font-size: 12px; }
#te-bar.te-help .te-hint { display: block; }
#te-bar ul { flex-basis: 100%; margin: 2px 0 0; padding-left: 18px; max-height: 25vh; overflow: auto;
  font-size: 12px; color: #f0997b; }
`;
