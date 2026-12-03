import { useCallback, useEffect, useRef, useState } from 'react';
import { createSessionStore } from './idbStore.js';

/**
 * Wires solve state to IndexedDB: load once on open, then auto-save (debounced) on
 * every change, and flush when the page is hidden.
 *
 * @param {object}   args
 * @param {string?}  args.bookId    once known, triggers load
 * @param {object}   args.history   the raw history snapshot (useActionHistory().state)
 * @param {number?}  args.page      current page number
 * @param {Function} args.onRestore called with { history, page } if a session was found
 *
 * Ordering guarantee: NOTHING is saved until the initial load resolves. Otherwise the
 * empty first-render state would race the load and clobber a real saved session.
 */
export function usePersistence({ bookId, history, page, notebook, onRestore }) {
  const storeRef = useRef(null);
  const [ready, setReady] = useState(false);
  // Keep latest values for the hide-flush closure without re-subscribing constantly.
  const latest = useRef({ history, page, notebook });
  latest.current = { history, page, notebook };

  // Load once per book.
  useEffect(() => {
    if (!bookId) return undefined;
    let cancelled = false;
    const store = createSessionStore(bookId);
    storeRef.current = store;
    setReady(false);
    store.load().then((payload) => {
      if (cancelled) return;
      if (payload) {
        onRestore({
          history: payload.history,
          page: payload.page,
          notebook: payload.notebook,
        });
      }
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
    // onRestore is stable (defined with useCallback in App); intentionally not a dep.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookId]);

  // Debounced auto-save — only after the initial load has resolved.
  useEffect(() => {
    if (!ready || !storeRef.current) return undefined;
    const id = setTimeout(() => {
      storeRef.current.save({ page, history, notebook });
    }, 400);
    return () => clearTimeout(id);
  }, [history, page, notebook, ready]);

  // Flush immediately when the tab is backgrounded / closed. On mobile Safari,
  // visibilitychange + pagehide are the reliable signals (beforeunload is not).
  useEffect(() => {
    if (!ready) return undefined;
    const flush = () => {
      if (storeRef.current) storeRef.current.save(latest.current);
    };
    const onVis = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', flush);
    };
  }, [ready]);

  const clearSession = useCallback(() => {
    if (storeRef.current) storeRef.current.clear();
  }, []);

  return { ready, clearSession };
}
