/**
 * Minimal promise-wrapped IndexedDB store for one book's solve session.
 *
 * IndexedDB (not localStorage) because the undo-history log can grow large, and it's
 * fully supported on iOS 16.7.16. Everything here is BEST-EFFORT: iOS can evict a
 * PWA's storage under pressure or after ~7 days idle, so every op swallows errors and
 * `load()` returns null on any failure — the app must treat a lost session as "start
 * fresh", never crash.
 *
 * One record per book, keyed by book id, versioned so a future format change can be
 * discarded cleanly rather than mis-read.
 */
const DB_NAME = 'mystery-reader';
const STORE = 'sessions';
// v2 added `notebook` (bookmarks + scratchpad). It's purely additive, so older v1
// records still load fine (notebook simply absent) — see load().
const PAYLOAD_VERSION = 2;

function openDb() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in globalThis)) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function createSessionStore(bookId) {
  const key = `book:${bookId}`;

  return {
    async load() {
      try {
        const db = await openDb();
        const payload = await new Promise((res, rej) => {
          const tx = db.transaction(STORE, 'readonly');
          const rq = tx.objectStore(STORE).get(key);
          rq.onsuccess = () => res(rq.result);
          rq.onerror = () => rej(rq.error);
        });
        db.close();
        // Accept our version or older (additive changes stay readable); reject only a
        // newer/unknown format or a mismatched book.
        if (!payload || payload.bookId !== bookId || payload.version > PAYLOAD_VERSION) {
          return null;
        }
        return payload;
      } catch {
        return null; // best-effort: absent/evicted/blocked => start fresh
      }
    },

    async save({ page, history, notebook }) {
      try {
        const db = await openDb();
        await new Promise((res, rej) => {
          const tx = db.transaction(STORE, 'readwrite');
          tx.objectStore(STORE).put(
            { version: PAYLOAD_VERSION, bookId, page, history, notebook, savedAt: Date.now() },
            key
          );
          tx.oncomplete = () => res();
          tx.onerror = () => rej(tx.error);
        });
        db.close();
        return true;
      } catch {
        return false;
      }
    },

    async clear() {
      try {
        const db = await openDb();
        await new Promise((res) => {
          const tx = db.transaction(STORE, 'readwrite');
          tx.objectStore(STORE).delete(key);
          tx.oncomplete = () => res();
          tx.onerror = () => res();
        });
        db.close();
      } catch {
        /* ignore */
      }
    },
  };
}

/**
 * Lightweight read of a saved session's progress, for the library's Resume badge.
 * Returns null if there's nothing saved. Doesn't hydrate anything.
 */
export async function summarizeSession(bookId) {
  const payload = await createSessionStore(bookId).load();
  const present = payload && payload.history && payload.history.present;
  if (!present) return null;
  return {
    page: payload.page,
    marked: Object.keys(present.marks || {}).length,
    excluded: Object.keys(present.regions || {}).length,
    savedAt: payload.savedAt,
  };
}

export { PAYLOAD_VERSION };
