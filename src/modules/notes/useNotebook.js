import { useCallback, useState } from 'react';

/**
 * Notebook state: page bookmarks + a global scratchpad + the panel's open flag.
 *
 * Deliberately NOT routed through action-history (see notes/SKILL.md): the marks/regions
 * Ctrl+Z stack stays "undo my marks". Text uses native field undo; a deleted bookmark is
 * recoverable via a self-contained in-panel Undo (`lastDeleted` / `undoDelete`).
 *
 * `bookmarks` + `scratch` are the persisted state (BookReader feeds them to
 * usePersistence and calls `hydrate` on restore). A bookmark is keyed by page number:
 *   { id, pageNumber, pageLabel, color, createdAt }
 */
export function useNotebook() {
  const [open, setOpen] = useState(false);
  const [bookmarks, setBookmarks] = useState([]);
  const [scratch, setScratch] = useState('');
  const [lastDeleted, setLastDeleted] = useState(null);
  // Per-page notes: a map pageNumber -> free text attached to that specific page (distinct
  // from the book-wide scratchpad). Empty string clears the entry. Persisted like the rest.
  const [pageNotes, setPageNotes] = useState({});
  // The Investigation Page worksheet (icon titles). A flat map of field key ->
  // value, persisted with the rest of the notebook. Empty for titles without one.
  const [worksheet, setWorksheet] = useState({});
  // Spoiler gates (icon titles). A map of pageNumber -> true for reveal pages the
  // reader has chosen to uncover. Persisted with the notebook so a revealed page
  // stays revealed across reloads; wiped by "Start over". Empty for titles with no
  // gated pages.
  const [revealed, setRevealed] = useState({});
  // Branching sampler (The Killer You Choose): which course paths the reader has solved
  // (pathId -> true). Rides the notebook's IndexedDB persistence; drives the concealed
  // finale unlock and the hub's solved ticks. Empty for every other title.
  const [solvedPaths, setSolvedPaths] = useState({});
  // Branching: has the concealed finale's "surprise" reveal been shown already? Persisted so
  // it fires once (on the live third solve), not again on every reload once it's unlocked.
  const [finaleRevealed, setFinaleRevealed] = useState(false);

  const byPage = (list) => [...list].sort((a, b) => a.pageNumber - b.pageNumber);

  // Flag the current page a colour. Same colour again = un-flag (toggle off); a different
  // colour = recolour. You can only bookmark a page you're on — you already found it.
  const toggleBookmark = useCallback((pageNumber, pageLabel, color) => {
    setLastDeleted(null);
    setBookmarks((prev) => {
      const existing = prev.find((b) => b.pageNumber === pageNumber);
      if (existing) {
        if (existing.color === color) return prev.filter((b) => b.pageNumber !== pageNumber);
        return prev.map((b) => (b.pageNumber === pageNumber ? { ...b, color } : b));
      }
      return byPage([
        ...prev,
        { id: `bm-${pageNumber}`, pageNumber, pageLabel, color, createdAt: Date.now() },
      ]);
    });
  }, []);

  const removeBookmark = useCallback((pageNumber) => {
    setBookmarks((prev) => {
      const gone = prev.find((b) => b.pageNumber === pageNumber);
      if (gone) setLastDeleted(gone);
      return prev.filter((b) => b.pageNumber !== pageNumber);
    });
  }, []);

  const undoDelete = useCallback(() => {
    setLastDeleted((del) => {
      if (del) setBookmarks((prev) => byPage([...prev, del]));
      return null;
    });
  }, []);

  const bookmarkFor = useCallback(
    (pageNumber) => bookmarks.find((b) => b.pageNumber === pageNumber) || null,
    [bookmarks]
  );

  // Attach/replace/clear a note on a specific page. Empty/whitespace clears the entry so
  // `pageNotes` only ever holds pages that actually carry a note.
  const setPageNote = useCallback((pageNumber, text) => {
    setPageNotes((prev) => {
      const next = { ...prev };
      if (text && text.trim()) next[pageNumber] = text;
      else delete next[pageNumber];
      return next;
    });
  }, []);

  const noteFor = useCallback((pageNumber) => pageNotes[pageNumber] || '', [pageNotes]);

  const setWorksheetField = useCallback((key, value) => {
    setWorksheet((prev) => ({ ...prev, [key]: value }));
  }, []);

  // Uncover a gated reveal page. Keyed by pageNumber; once set it stays set (a page
  // you've read shouldn't re-cover itself on the next scroll or reload).
  const revealSpoiler = useCallback((pageNumber) => {
    setRevealed((prev) => (prev[pageNumber] ? prev : { ...prev, [pageNumber]: true }));
  }, []);

  const solvePath = useCallback((pathId) => {
    setSolvedPaths((prev) => (prev[pathId] ? prev : { ...prev, [pathId]: true }));
  }, []);

  const markFinaleRevealed = useCallback(() => setFinaleRevealed(true), []);

  // Restore from a saved session.
  const hydrate = useCallback((saved) => {
    if (!saved) return;
    if (Array.isArray(saved.bookmarks)) setBookmarks(byPage(saved.bookmarks));
    if (typeof saved.scratch === 'string') setScratch(saved.scratch);
    if (saved.pageNotes && typeof saved.pageNotes === 'object') setPageNotes(saved.pageNotes);
    if (saved.worksheet && typeof saved.worksheet === 'object') setWorksheet(saved.worksheet);
    if (saved.revealed && typeof saved.revealed === 'object') setRevealed(saved.revealed);
    if (saved.solvedPaths && typeof saved.solvedPaths === 'object') setSolvedPaths(saved.solvedPaths);
    if (typeof saved.finaleRevealed === 'boolean') setFinaleRevealed(saved.finaleRevealed);
  }, []);

  // Wipe (Start over).
  const clear = useCallback(() => {
    setBookmarks([]);
    setScratch('');
    setPageNotes({});
    setLastDeleted(null);
    setWorksheet({});
    setRevealed({});
    setSolvedPaths({});
    setFinaleRevealed(false);
  }, []);

  return {
    open,
    setOpen,
    bookmarks,
    toggleBookmark,
    removeBookmark,
    undoDelete,
    lastDeleted,
    bookmarkFor,
    pageNotes,
    setPageNote,
    noteFor,
    scratch,
    setScratch,
    worksheet,
    setWorksheetField,
    revealed,
    revealSpoiler,
    solvedPaths,
    solvePath,
    finaleRevealed,
    markFinaleRevealed,
    hydrate,
    clear,
  };
}
