import { useCallback, useState } from 'react';

/**
 * Clue drawer open/closed + the set of pinned clues.
 *
 * Pinned clues stay on screen across page turns — that's the whole point: you
 * can keep clue 9 ("word to the left starts with 'J'") visible while you work
 * through a grid on any page.
 */
export function useClueOverlay() {
  const [open, setOpen] = useState(false);
  const [pinnedIds, setPinnedIds] = useState([]);

  const togglePin = useCallback((id) => {
    setPinnedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }, []);

  const unpin = useCallback((id) => {
    setPinnedIds((prev) => prev.filter((x) => x !== id));
  }, []);

  return { open, setOpen, pinnedIds, togglePin, unpin };
}
