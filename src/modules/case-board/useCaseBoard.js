import { useCallback, useMemo, useState } from 'react';

/**
 * State for the case board (Lost for Words): the reader's own list of missing words, the
 * traces they found for each, which they have ruled out, and which word sits in each of the
 * answer slots. Pure bookkeeping: nothing here applies a clue or judges a word.
 *
 * Persisted inside the notebook record (BookReader adds `caseBoard` to it), so it saves,
 * restores and resets with the rest of the reader's progress.
 *
 *   words: [{ text, traces: [{ kind: 'top'|'see'|'caps', region: 'A'..'Z' }], out }]
 *   slots: [text | null] x slotCount
 */
export const TRACE_KINDS = [
  { id: 'top', label: 'Top' },
  { id: 'see', label: 'See' },
  { id: 'caps', label: 'Caps' },
];

export function letterCount(text) {
  return (text.match(/[a-z]/gi) || []).length;
}

export function regionOf(text) {
  const m = text.match(/[a-z]/i);
  return m ? m[0].toUpperCase() : '';
}

function clean(text) {
  return text.trim().toLowerCase().replace(/[^a-z' -]/g, '');
}

export function useCaseBoard(slotCount = 10) {
  const [open, setOpen] = useState(false);
  const [words, setWords] = useState([]);
  const [slots, setSlots] = useState(() => Array(slotCount).fill(null));
  const [noteRevealed, setNoteRevealed] = useState(false);
  const [selected, setSelected] = useState(0);

  const add = useCallback((raw) => {
    const text = clean(raw);
    if (!letterCount(text)) return 'empty';
    let result = 'added';
    setWords((ws) => {
      if (ws.some((w) => w.text === text)) {
        result = 'duplicate';
        return ws;
      }
      return [...ws, { text, traces: [], out: false }];
    });
    return result;
  }, []);

  const remove = useCallback((text) => {
    setWords((ws) => ws.filter((w) => w.text !== text));
    setSlots((ss) => ss.map((s) => (s === text ? null : s)));
  }, []);

  const toggleOut = useCallback((text) => {
    setWords((ws) => ws.map((w) => (w.text === text ? { ...w, out: !w.out } : w)));
  }, []);

  const addTrace = useCallback((text, trace) => {
    setWords((ws) => ws.map((w) => (w.text === text ? { ...w, traces: [...w.traces, trace] } : w)));
  }, []);

  const removeTrace = useCallback((text, index) => {
    setWords((ws) =>
      ws.map((w) => (w.text === text ? { ...w, traces: w.traces.filter((_, i) => i !== index) } : w))
    );
  }, []);

  // Put a word in the selected slot (moving it if it was already placed elsewhere), then move
  // the selection to the next empty slot.
  const place = useCallback(
    (text) => {
      const next = slots.map((s) => (s === text ? null : s));
      next[selected] = text;
      let following = next.findIndex((s, i) => i > selected && s == null);
      if (following === -1) following = next.findIndex((s) => s == null);
      setSlots(next);
      setSelected(following === -1 ? selected : following);
    },
    [slots, selected]
  );

  const clearSlot = useCallback((index) => {
    setSlots((ss) => ss.map((s, i) => (i === index ? null : s)));
    setSelected(index);
  }, []);

  const revealNote = useCallback(() => setNoteRevealed(true), []);

  const state = useMemo(() => ({ words, slots, noteRevealed }), [words, slots, noteRevealed]);

  const hydrate = useCallback(
    (saved) => {
      if (!saved) return;
      if (Array.isArray(saved.words)) setWords(saved.words);
      if (Array.isArray(saved.slots)) {
        setSlots(Array.from({ length: slotCount }, (_, i) => saved.slots[i] ?? null));
      }
      if (typeof saved.noteRevealed === 'boolean') setNoteRevealed(saved.noteRevealed);
    },
    [slotCount]
  );

  const clear = useCallback(() => {
    setWords([]);
    setSlots(Array(slotCount).fill(null));
    setNoteRevealed(false);
    setSelected(0);
  }, [slotCount]);

  return {
    open,
    setOpen,
    words,
    slots,
    noteRevealed,
    selected,
    setSelected,
    add,
    remove,
    toggleOut,
    addTrace,
    removeTrace,
    place,
    clearSlot,
    revealNote,
    state,
    hydrate,
    clear,
  };
}
