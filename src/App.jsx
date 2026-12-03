import { useCallback, useEffect, useState } from 'react';
import { loadBook } from './modules/content-schema/index.js';
import BookReader from './BookReader.jsx';
import { TextEditorProvider } from './modules/text-editor/index.js';

/**
 * Standalone single-book app. Each build serves ONE title and opens straight into it
 * at its cover/title page — no library shelf.
 *
 * WHICH book is a BUILD-TIME choice, so one codebase publishes many titles:
 *   VITE_BOOK_PATH=/content/<title>.book.json npm run build
 * (see npm run `build:title`). Falls back to the free demo title for plain `npm run dev`.
 * Per-title APP behaviour (which controls show, which mechanics are on) is driven by
 * that book.json's `features` block — nothing in the code is per-title.
 *
 * The library/catalog module still exists in the repo (unused) in case a multi-book
 * catalog is wanted again; it's simply not routed to here.
 *
 * Returning readers resume where they left off: the persistence module (inside
 * BookReader) restores the last page + undo history, so a reload — including Android
 * Chrome discarding a backgrounded tab — reopens the book on the right page.
 */
const BOOK_PATH =
  import.meta.env.VITE_BOOK_PATH || '/content/the-case-and-the-clue.book.json';

export default function App() {
  const [book, setBook] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    loadBook(BOOK_PATH)
      .then((b) => !cancelled && setBook(b))
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, []);

  // White-label the browser tab from the book itself, so a client title never shows the
  // default shell name. `meta.brand` lets an author override the display name; otherwise
  // the book's own title. (The manifest / home-screen name is set at build time — see
  // scripts/build-title.mjs — because it's read before this JS runs.)
  useEffect(() => {
    const brand = book && ((book.meta && book.meta.brand) || book.title);
    if (brand) document.title = brand;
  }, [book]);

  // Dev only: the live text editor rebuilds the book on Save, then the reader swaps in the
  // fresh book.json (same id, so marks, page and history carry on untouched).
  const reloadBook = useCallback(
    () => loadBook(`${BOOK_PATH}?t=${Date.now()}`).then(setBook),
    []
  );

  if (error) {
    return (
      <main className="app-shell">
        <p className="app-shell__err">This book couldn’t be opened: {error}</p>
      </main>
    );
  }

  if (!book) {
    return (
      <main className="app-shell">
        <h1 className="app-shell__title">Opening…</h1>
      </main>
    );
  }

  if (import.meta.env.DEV) {
    return (
      <TextEditorProvider bookId={book.id} onSaved={reloadBook}>
        <BookReader book={book} />
      </TextEditorProvider>
    );
  }
  return <BookReader book={book} />;
}
