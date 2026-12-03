import { useCallback, useState } from 'react';

/**
 * Lists drawer open/closed, the set of pinned lists, AND the set of films the
 * reader has struck off ("found / eliminated").
 *
 * For titles whose clues reference printed named sets ("a Silent-list film…"),
 * the reader checks candidates against those lists constantly and wants to work
 * *through* a list — crossing films off as they go. Pinning keeps a list on
 * screen across page turns; striking marks a film done. Struck state persists
 * per-book in localStorage so it survives reloads, and is shared between the
 * drawer and the pinned card (one source of truth).
 */
const strikeKey = (bookId) => `ccr:lists-struck:${bookId || 'book'}`;
const pinKey = (bookId) => `ccr:lists-pinned:${bookId || 'book'}`;
const filmKey = (listId, title) => `${listId}::${title}`;

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode: state still holds for the session */
  }
}

export function useListsOverlay(bookId) {
  const [open, setOpen] = useState(false);
  const [pinnedIds, setPinnedIds] = useState(() => loadJSON(pinKey(bookId), []));
  const [struck, setStruck] = useState(() => new Set(loadJSON(strikeKey(bookId), [])));

  const togglePin = useCallback((id) => {
    setPinnedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      save(pinKey(bookId), next);
      return next;
    });
  }, [bookId]);

  const unpin = useCallback((id) => {
    setPinnedIds((prev) => {
      const next = prev.filter((x) => x !== id);
      save(pinKey(bookId), next);
      return next;
    });
  }, [bookId]);

  const toggleStrike = useCallback(
    (listId, title) => {
      setStruck((prev) => {
        const next = new Set(prev);
        const k = filmKey(listId, title);
        next.has(k) ? next.delete(k) : next.add(k);
        save(strikeKey(bookId), [...next]);
        return next;
      });
    },
    [bookId]
  );

  const isStruck = useCallback(
    (listId, title) => struck.has(filmKey(listId, title)),
    [struck]
  );

  return { open, setOpen, pinnedIds, togglePin, unpin, toggleStrike, isStruck };
}
