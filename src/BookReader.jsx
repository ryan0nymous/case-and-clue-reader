import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  PageReader,
  PageContent,
  renderRun as plainRenderRun,
  HalvesToggle,
  useHalvesDivider,
} from './modules/page-reader/index.js';
import { InstructionsScreen } from './modules/library/index.js';
import {
  createMarkRenderRun,
  MarkToolbar,
  MarkToolsButton,
  useMarkSystem,
} from './modules/mark-system/index.js';
import { BottomSheet, LaunchButton } from './modules/reader-chrome/index.js';
import {
  ClueButton,
  ClueDrawer,
  PinnedClues,
  useClueOverlay,
} from './modules/clue-overlay/index.js';
import {
  ListsButton,
  ListsDrawer,
  PinnedLists,
  useListsOverlay,
} from './modules/lists-overlay/index.js';
import {
  ExcludeMenu,
  PageExcludedOverlay,
  useExclusions,
} from './modules/exclusion-regions/index.js';
import { ResetControl, UndoRedoBar, useActionHistory } from './modules/action-history/index.js';
import { usePersistence } from './modules/persistence/index.js';
import { WordSearchContext } from './modules/word-search/index.js';
import {
  NotebookButton,
  NotebookPanel,
  PageBookmarkTab,
  useNotebook,
} from './modules/notes/index.js';
import { ThemeToggle, useTheme } from './modules/theme/index.js';
import { CaseBoardButton, CaseBoardPanel, useCaseBoard } from './modules/case-board/index.js';
import {
  SoundToggle,
  useSound,
  MusicToggle,
  MusicButton,
  useMusic,
  soundEngine,
  JimothyBounce,
  useMusicBed,
} from './modules/sound/index.js';
import {
  SolveButton,
  SolveScreen,
  ConfettiBurst,
  useSolveNomination,
  SolveArmedBanner,
  SolveConfirmSheet,
  SolveWrongNotice,
  BranchingLobby,
} from './modules/solve-check/index.js';

/**
 * The reader for ONE already-loaded book. All solve state (marks, exclusions,
 * undo/redo, clue pins) lives here; action-history is the single source of truth and
 * persistence is keyed by book id.
 *
 * IMPORTANT: mount this with `key={book.id}` (App does). Switching books then remounts
 * it fresh, so no book's state can bleed into another — simpler and safer than trying
 * to reset a dozen hooks by hand.
 */
export default function BookReader({ book }) {
  const [pageNumber, setPageNumber] = useState(() => {
    const first = [...book.pages].sort((a, b) => a.pageNumber - b.pageNumber)[0];
    return first ? first.pageNumber : 1;
  });
  const [instructionsOpen, setInstructionsOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [solveOpen, setSolveOpen] = useState(false);
  // Branching: freeze the path solved at confirm time, so the victory screen shows THAT
  // course's ending even if the reader navigates while it's open.
  const [solvedSnap, setSolvedSnap] = useState(null);
  const solveEnabled = !!(book.features && book.features.solveCheck);
  // Branching sampler (The Killer You Choose): the answer is per-COURSE. The active path is
  // decided by the page you're on — a course grid page solves that course; the concealed
  // finale solves the true killer. Every other title has no `branching` flag and keeps the
  // single-answer, cell-matching solve untouched.
  const branching = !!(book.features && book.features.branching);
  // Branching lobby: the reader reaches a witness-select page by paging through the front
  // matter (cover → the crime → the guests → CHOOSE A WITNESS), and can return to it. Picking
  // a witness scopes the whole session (clues + Solve) to that one account. `selectedWitness`
  // is a path id ('august'|…|'trueKiller') or null.
  const [selectedWitness, setSelectedWitness] = useState(null);
  // The account cards are opened deliberately from an inline "Tap to Begin" button on the
  // readable choice page (not auto-shown), so a reader can read that page and page back freely.
  const [choiceOpen, setChoiceOpen] = useState(false);
  const activePage = book.pages.find((p) => p.pageNumber === pageNumber);
  // The front-matter page (flagged `accountChoice`) that carries the "Tap to Begin" button.
  const onAccountChoicePage = !!(branching && activePage && activePage.accountChoice);
  const ak = book.answerKey;
  // A branching title with `answerKey.celebration` replaces the pop-up "surprise" dialog
  // with a Conclusion button on the case-completing solve screen (the casino flow).
  const usesConclusionButton = !!(branching && ak && ak.celebration);
  const isFinalePage = !!(activePage && activePage.pageNumber >= 9000);
  const pageHasGrid = !!(
    activePage && activePage.blocks.some((b) => b.type === 'suspect-icon-grid')
  );

  // Branching sampler (The Killer You Choose): ONE shared book, three witness lenses. The
  // answer depends on WHERE you are — on a ball grid page tapping ANY accused solves THAT
  // account; on the concealed finale the true killer does; front matter arms nothing. Every
  // other title has no `branching` flag and keeps the single-answer cell-matching solve.
  const accusedMap = useMemo(() => {
    if (!branching || !ak) return null;
    const m = {};
    for (const p of ak.paths || []) m[p.killerSuspectId] = p.id;
    return m;
  }, [branching, ak]);

  // The inverse: account id -> its accused suspect, so Solve can be scoped to the witness
  // the reader picked in the lobby.
  const accusedByWitness = useMemo(() => {
    if (!branching || !ak) return null;
    const m = {};
    for (const p of ak.paths || []) m[p.id] = p.killerSuspectId;
    return m;
  }, [branching, ak]);

  const nominationArgs = useMemo(() => {
    // Non-branching titles: a picture-icon book answers by CELL (answerCell); a word/chip
    // grid (e.g. Cinecide) answers by NAME (answerSuspectId). A title that sets neither keeps
    // the typed guess form. Passing both is harmless — the hook picks whichever is present.
    if (!branching)
      return { answerCell: ak && ak.answerCell, answerSuspectId: ak && ak.answerSuspectId };
    if (isFinalePage) return { answerSuspectId: ak && ak.trueKiller && ak.trueKiller.killerSuspectId };
    if (pageHasGrid) {
      // Casino: a Part's answer is a PLACE (answerCell). While that Part is open, Solve is
      // scoped to its cell, so any other cell reads as wrong. Position-matched via the hook.
      const cellPath =
        selectedWitness && (ak.paths || []).find((p) => p.id === selectedWitness && p.answerCell);
      if (cellPath) return { answerCell: cellPath.answerCell };
      // Sampler finale: once in true-killer mode the reader hunts the 4th mask on the BALL
      // pages the clue sends them to ("find every page where all three appear together"), so
      // accept the true killer THERE too, not only on the line-up page. Without this, tapping
      // the Architect where you actually found it reads as "wrong" (it was being matched
      // against the three accused). [Fix: live-reader confusion report 2026-10-03.]
      if (selectedWitness === 'trueKiller' && ak.trueKiller)
        return { answerSuspectId: ak.trueKiller.killerSuspectId };
      // Sampler accounts: on a ball page only the SELECTED witness's accused is a correct solve,
      // so a wrong-accused tap reads as wrong. (Falls back to the whole accused set if a grid
      // is somehow reached with no witness picked.)
      const scoped = selectedWitness && accusedByWitness && accusedByWitness[selectedWitness];
      return scoped ? { answerSuspectId: scoped } : { accusedMap };
    }
    return {};
  }, [branching, isFinalePage, pageHasGrid, accusedMap, accusedByWitness, selectedWitness, ak]);

  const nomination = useSolveNomination(nominationArgs);

  // Which path a CORRECT branching guess resolves to — an account (from the accused tapped)
  // or the true killer — derived from the named suspect, so the victory screen shows the
  // right ending and the right course gets marked solved.
  const solvedPathObj = useMemo(() => {
    if (!branching || !ak || !nomination.correctSuspectId) return null;
    // Cell-answer paths (casino): a correct tap while a Part is open solves THAT Part —
    // the win is resolved by which Part is active, not by the tapped icon's suspect.
    if (selectedWitness) {
      const cellPath = (ak.paths || []).find((x) => x.id === selectedWitness && x.answerCell);
      if (cellPath)
        return { ...cellPath, heading: cellPath.victoryHeading || cellPath.heading || ak.victoryHeading };
    }
    const acct = accusedMap && accusedMap[nomination.correctSuspectId];
    if (acct) {
      const p = (ak.paths || []).find((x) => x.id === acct);
      // A path may carry its OWN heading (the branching sampler gives each witness a
      // per-account win line, e.g. "You found August's suspected killer!"); fall back
      // to the shared victoryHeading when a title doesn't set one.
      return p ? { ...p, heading: p.heading || ak.victoryHeading } : null;
    }
    if (ak.trueKiller && nomination.correctSuspectId === ak.trueKiller.killerSuspectId) {
      return {
        id: 'trueKiller',
        killerSuspectId: ak.trueKiller.killerSuspectId,
        afterword: ak.trueKiller.afterword,
        heading: ak.trueVictoryHeading || ak.victoryHeading,
        icon: ak.trueKiller.icon,
      };
    }
    return null;
  }, [branching, ak, nomination.correctSuspectId, accusedMap, selectedWitness]);

  /* The Docs button shows the book's OWN "How to Play" front-matter page — the same one
     the contents menu lists — rather than a second hardcoded copy that can drift. Matched
     on tocTitle, falling back to the shared file's heading id in case a title retitles it.
     A book without the page simply gets no Docs button. */
  const howToPlayPage = useMemo(
    () =>
      book.pages.find(
        (p) => p.tocTitle === 'How to Play' || p.blocks.some((b) => b.id === 'htp-h')
      ) || null,
    [book]
  );

  // Per-Part briefing for the Clues drawer: a cell-answer Part (the casino) surfaces its
  // rules text in the drawer so the reader can re-read them without leaving the grid. Only
  // paths with an answerCell opt in, so the sampler's account clues are untouched.
  const activeBriefing = useMemo(() => {
    // A title can also carry one fixed briefing for the whole book (Lost for Words: the
    // Laws of the Uncut), shown above the clue cards.
    if (!branching) return book.clueBriefing || null;
    if (!selectedWitness || !ak) return null;
    const p = (ak.paths || []).find((x) => x.id === selectedWitness && x.answerCell);
    return p ? { label: p.label, intro: p.intro } : null;
  }, [branching, selectedWitness, ak, book.clueBriefing]);

  const history = useActionHistory();
  const marks = useMarkSystem({ marks: history.marks, dispatch: history.dispatch });
  const clues = useClueOverlay();
  const exclusions = useExclusions(book, {
    regions: history.regions,
    dispatch: history.dispatch,
  });
  const notebook = useNotebook();
  // Case board (Lost for Words): the reader's missing-word list + answer slots. features.caseBoard.
  const caseBoardCfg = (book.features && book.features.caseBoard && book.caseBoard) || null;
  const caseBoard = useCaseBoard((caseBoardCfg && caseBoardCfg.slots) || 10);
  const [solvePrefill, setSolvePrefill] = useState('');
  const lists = useListsOverlay(book.id);
  const { theme, setTheme } = useTheme();
  const notesEnabled = !!(book.features && book.features.notes);
  // Named reference lists (the captor's lists in Cinecide). Gated by features.lists
  // AND the book actually carrying `namedLists`. Each: {id, label, films:[title,…]}.
  const namedLists = (book.features && book.features.lists && book.namedLists) || [];
  const listsEnabled = namedLists.length > 0;

  // Per-title theming: a book may ship `theme.cssVars` — raw CSS custom-property
  // overrides (page bed, accent, heading font/colour, …) applied to :root while the
  // book is open and removed on unmount. Generic (data-driven, no per-title code).
  // A book may ALSO ship per-mode overrides `theme.night` / `theme.paper`, merged
  // over `cssVars` for the current theme — so a title can differ by mode (e.g. a dark
  // scrim over its background for Night, a light parchment scrim for Paper) while the
  // global palette still supplies the correct ink for each mode. Titles without a
  // theme are unaffected. 
  useEffect(() => {
    const t = book.theme;
    if (!t) return undefined;
    const vars = { ...(t.cssVars || {}), ...((t[theme] || {})) };
    if (Object.keys(vars).length === 0) return undefined;
    const root = document.documentElement;
    for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
    return () => {
      for (const k of Object.keys(vars)) root.style.removeProperty(k);
    };
  }, [book, theme]);

  // Sound cues (opt-in, off by default). The engine stays disabled unless the title sets
  // features.sound AND the reader turns it on, so cue calls in shared paths are inert
  // everywhere else. See src/modules/sound/SKILL.md.
  const soundFeature = !!(book.features && book.features.sound);
  const { soundOn, setSoundOn } = useSound(soundFeature);

  // Background music bed while working the puzzle — a looping, shuffled playlist gated by its
  // OWN toggle (independent of Sound FX). Presentation-only; MP3s served from /content/<id>/.
  const music = (book.features && book.features.music) || null;
  const { musicOn, setMusicOn } = useMusic(music && music.defaultOn);
  // The reveal has its own score (Tara's Theme), so the puzzle bed must step aside while a
  // correct solve is on screen, or the two overlap. Pause it for the win reveal (and the
  // typed solve screen, used by other titles); it resumes from position on dismiss. The
  // wrong-guess notice is a small dialog, not a takeover, so the bed keeps playing under it.
  const revealShowing =
    nomination.result === 'correct' || (solveEnabled && solveOpen && !branching);
  useMusicBed({
    enabled: !!music && musicOn && !revealShowing,
    tracks: music ? music.tracks : null,
    volume: music ? music.volume : undefined,
  });

  // Tap easter egg (per-title, presentation-only). `features.egg = { suspectId, cue, label }`.
  // Tapping an occurrence of the egg suspect plays its cue, wobbles the word, and shows a
  // transient "spotted N×" toast. Puzzle-safe only when the egg name is not part of the
  // deduction (e.g. Jimothy). `eggCount` counts distinct occurrences spotted this session.
  const egg = (book.features && book.features.egg) || null;
  const [eggToast, setEggToast] = useState(null); // { n } | null
  const [eggBounce, setEggBounce] = useState(null); // { key } | null — the bouncing sprite
  const eggSeenRef = useRef(null);
  if (eggSeenRef.current === null) eggSeenRef.current = new Set();
  const eggNRef = useRef(0); // monotonic id so toast/bounce keys never collide
  const clearEggBounce = useCallback(() => setEggBounce(null), []);

  // Branching: when a course is solved, freeze which path it was and record it (persisted),
  // so the victory screen shows that course's ending and the hub/finale can react. The guard
  // keeps it a one-shot per solve; clearing on dismiss re-arms it for the next course.
  const { solvePath } = notebook;
  useEffect(() => {
    if (branching && nomination.result === 'correct' && solvedPathObj) {
      if (!solvedSnap) {
        setSolvedSnap(solvedPathObj);
        // The true killer is the finale, not a course, so it isn't a "solved path".
        if (solvedPathObj.id !== 'trueKiller') solvePath(solvedPathObj.id);
      }
    } else if (nomination.result !== 'correct' && solvedSnap) {
      setSolvedSnap(null);
    }
  }, [branching, nomination.result, solvedPathObj, solvedSnap, solvePath]);

  // CONCEALED FINALE: a page with `revealAfter:[courseIds]` stays out of the reader flow AND
  // the TOC until every listed course is solved — so the fourth killer is a true surprise, not
  // a covered page. Non-branching titles carry no `revealAfter`, so nothing is filtered.
  const solvedForVisibility = notebook.solvedPaths;
  const visiblePages = useMemo(
    () =>
      book.pages.filter((p) => {
        // The concealed finale: hidden from the flow + TOC until every course is solved.
        if (p.revealAfter && !p.revealAfter.every((id) => solvedForVisibility[id])) return false;
        if (!branching) return true;
        // Branching gates the BODY so a fast scroll/fling can't blow PAST the account choice
        // into the chapters (the reader is on a continuous scroll, and an overlay can't stop
        // momentum underneath it): the ball pages exist in the flow only once a witness is
        // picked, and the finale only in the true-killer flow. With no witness picked, the
        // choice page is simply the end of the scroll — there is nothing after it to fling to.
        const isBall = p.pageNumber >= 1 && p.pageNumber < 9000;
        if (isBall && !selectedWitness) return false;
        const isFinale = !!(p.revealAfter && p.revealAfter.length);
        if (isFinale && selectedWitness !== 'trueKiller') return false;
        return true;
      }),
    [book.pages, solvedForVisibility, branching, selectedWitness]
  );
  // Drop chapters whose pages are all concealed, so the TOC can't jump into a hidden chapter
  // (the branching body before a witness is picked, or the finale before it's unlocked).
  const visibleBook = useMemo(() => {
    const chapters = book.chapters.filter((c) =>
      visiblePages.some((p) => p.pageNumber >= c.startPage && p.pageNumber <= c.endPage)
    );
    return { ...book, pages: visiblePages, chapters };
  }, [book, visiblePages]);

  // The meta clues carry `revealAfter` too, so the clue drawer never hints a 4th killer
  // exists until every listed course is solved. Non-branching titles carry none.
  const visibleClues = useMemo(() => {
    let cs = (book.clues || []).filter(
      (c) => !c.revealAfter || c.revealAfter.every((id) => solvedForVisibility[id])
    );
    // Fully-scoped lobby: show only the selected witness's clues (ids are `${witness}-N`),
    // or the meta clues (`finale-N`) once following the finale. Clue ids come from export.
    if (branching && selectedWitness) {
      const prefix = selectedWitness === 'trueKiller' ? 'finale-' : `${selectedWitness}-`;
      cs = cs.filter((c) => c.id.startsWith(prefix));
    }
    return cs;
  }, [book.clues, solvedForVisibility, branching, selectedWitness]);

  // The surprise: fire once when the last required course is solved and the concealed finale
  // appears. Persisted `finaleRevealed` keeps it from re-firing on later reloads.
  const finaleUnlocked = useMemo(() => {
    const concealed = book.pages.filter((p) => p.revealAfter && p.revealAfter.length);
    return concealed.length > 0 &&
      concealed.every((p) => p.revealAfter.every((id) => solvedForVisibility[id]));
  }, [book.pages, solvedForVisibility]);
  const [showSurprise, setShowSurprise] = useState(false);
  // Finale celebration: a title with `answerKey.celebration` gets one big burst as the
  // Case-Closed page opens (all Parts solved) — bigger than the per-Part solve flourish.
  const [finaleCelebrate, setFinaleCelebrate] = useState(false);
  const { markFinaleRevealed } = notebook;
  useEffect(() => {
    // Titles using the Conclusion-button flow never pop the surprise dialog; the button
    // on the completing solve screen is the gateway instead.
    if (finaleUnlocked && !notebook.finaleRevealed && !usesConclusionButton) setShowSurprise(true);
  }, [finaleUnlocked, notebook.finaleRevealed, usesConclusionButton]);
  useEffect(() => {
    if (!finaleCelebrate) return undefined;
    const id = setTimeout(() => setFinaleCelebrate(false), 3400);
    return () => clearTimeout(id);
  }, [finaleCelebrate]);
  const dismissSurprise = useCallback(() => {
    setShowSurprise(false);
    markFinaleRevealed();
    const fin = book.pages.find((p) => p.revealAfter && p.revealAfter.length);
    if (fin) {
      // Drop straight into the newly-surfaced finale, scoped to the true-killer hunt (so the
      // clue drawer shows the meta clues), rather than back to the choice page.
      if (branching) setSelectedWitness('trueKiller');
      setChoiceOpen(false);
      setPageNumber(fin.pageNumber);
    }
    // The big case-closed payoff, on this gesture (iOS audio unlocks here): a fuller cue
    // + the celebration flourish over the reveal page. Gated on the title opting in.
    if (ak && ak.celebration) {
      soundEngine.play(ak.finaleCue || ak.victoryCue || 'victory');
      setFinaleCelebrate(true);
    }
  }, [book.pages, markFinaleRevealed, branching, ak]);
  // The Conclusion button on the case-completing solve screen: leave the reveal and run the
  // same case-closed finale (navigate to the Case Closed page + the big burst).
  const concludeToFinale = useCallback(() => {
    nomination.dismiss();
    dismissSurprise();
  }, [nomination, dismissSurprise]);
  const iconGridBook = !!(book.features && book.features.iconGrid);
  const wordSearchBook = !!(book.features && book.features.wordSearch);
  const pinchZoom = !!(book.features && book.features.pinchZoom);
  // Icon titles whose clues use page halves opt into the halves-divider toggle.
  const halvesDividerEnabled = !!(book.features && book.features.halvesDivider);

  // OPT-IN pinch-to-zoom (dense icon grids). The app ships viewport-locked
  // (`user-scalable=no`) for an app-like feel; a book with features.pinchZoom
  // relaxes it so iOS handles native pinch-zoom, and a root class relaxes the
  // scroll region's touch-action from `pan-y` to `pan-y pinch-zoom` so the gesture
  // is recognised over it. Both revert on unmount, so other titles are untouched.
  useEffect(() => {
    if (!pinchZoom) return undefined;
    const meta = document.querySelector('meta[name="viewport"]');
    const prev = meta ? meta.getAttribute('content') : null;
    if (meta) {
      meta.setAttribute('content', 'width=device-width, initial-scale=1.0, viewport-fit=cover');
    }
    document.documentElement.classList.add('pinch-zoom');
    return () => {
      if (meta && prev != null) meta.setAttribute('content', prev);
      document.documentElement.classList.remove('pinch-zoom');
    };
  }, [pinchZoom]);

  // Swipe-to-mark only for WORD grids. On an icon grid the cells aren't mark-targets
  // (a drag can't paint one) and every neighbour is ~2px away, so a swipe would be
  // meaningless or destructive. Worse, the paint handler's setPointerCapture on a
  // horizontal-ish drag fights native touch scroll on iOS — the "thumb-down skips
  // pages / scrolls erratically" bug. Withholding the surfaceRef leaves the scroll
  // surface entirely to the browser; tap-to-mark (SuspectRun's own handlers) is
  // unaffected, which is how icons are marked anyway.
  // Word-search titles: the grid owns its own drags (rings), and there are no suspect words to
  // paint, so the swipe-to-mark surface is withheld there too.
  const paintSurfaceRef = iconGridBook || wordSearchBook ? undefined : marks.paintSurfaceRef;
  // Word-search titles (features.wordSearch): rings + ticks live in action-history's `rings`
  // domain; letter grids read and write them through this context.
  const wordSearchValue = useMemo(
    () => (wordSearchBook ? { rings: history.rings, dispatch: history.dispatch } : null),
    [wordSearchBook, history.rings, history.dispatch]
  );
  const [halvesDivider, setHalvesDivider] = useHalvesDivider();
  const { hydrate: hydrateNotebook, clear: clearNotebook } = notebook;
  const { hydrate: hydrateCaseBoard, clear: clearCaseBoard } = caseBoard;

  // Bookmarks + scratchpad persist alongside marks/history (same session record).
  const notebookState = useMemo(
    () =>
      notesEnabled || caseBoardCfg
        ? {
            bookmarks: notebook.bookmarks,
            scratch: notebook.scratch,
            pageNotes: notebook.pageNotes,
            worksheet: notebook.worksheet,
            revealed: notebook.revealed,
            solvedPaths: notebook.solvedPaths,
            finaleRevealed: notebook.finaleRevealed,
            caseBoard: caseBoardCfg ? caseBoard.state : undefined,
          }
        : undefined,
    [notesEnabled, notebook.bookmarks, notebook.scratch, notebook.pageNotes, notebook.worksheet,
     notebook.revealed, notebook.solvedPaths, notebook.finaleRevealed, caseBoardCfg, caseBoard.state]
  );

  // The Investigation Page controller, threaded to the block renderer. Stable
  // identity so the memoised page content doesn't re-render on unrelated changes.
  const worksheet = useMemo(
    () => (notesEnabled ? { values: notebook.worksheet, setField: notebook.setWorksheetField } : null),
    [notesEnabled, notebook.worksheet, notebook.setWorksheetField]
  );

  // Spoiler-gate controller for reveal pages (icon titles). A page carrying a
  // `spoiler` field renders behind a tap-to-reveal cover until its number is in
  // `revealed`. Stable identity so memoised page content doesn't churn.
  const spoiler = useMemo(
    () => ({ revealed: notebook.revealed, reveal: notebook.revealSpoiler }),
    [notebook.revealed, notebook.revealSpoiler]
  );

  const onRestore = useCallback(
    ({ history: savedHistory, page, notebook: savedNotebook }) => {
      if (savedHistory) history.hydrate(savedHistory);
      // Branching lands on the cover every session (the reader re-enters through the front
      // matter and re-picks a witness), so it never restores to a scoped ball page with no
      // witness selected. Marks + solved ✓ still restore. Other titles resume their page.
      if (page != null && !branching) setPageNumber(page);
      if (savedNotebook) hydrateNotebook(savedNotebook);
      if (savedNotebook && savedNotebook.caseBoard) hydrateCaseBoard(savedNotebook.caseBoard);
    },
    [history, hydrateNotebook, hydrateCaseBoard, branching]
  );

  const { clearSession } = usePersistence({
    bookId: book.id,
    history: history.state,
    page: pageNumber,
    notebook: notebookState,
    onRestore,
  });

  const resetBook = useCallback(() => {
    history.clear();
    clearNotebook();
    clearCaseBoard();
    clearSession();
    const first = [...book.pages].sort((a, b) => a.pageNumber - b.pageNumber)[0];
    if (first) setPageNumber(first.pageNumber);
  }, [history, clearNotebook, clearCaseBoard, clearSession, book]);

  useEffect(() => {
    const onKey = (e) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) {
        e.preventDefault();
        history.undo();
      } else if ((k === 'z' && e.shiftKey) || k === 'y') {
        e.preventDefault();
        history.redo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [history]);

  /* While the reader is choosing their answer, a tap NOMINATES instead of marking.
     Swapping the handler at the seam — rather than checking a flag inside the tap
     handler — means marking is genuinely off, not merely ignored: there is no path
     from a tap to the marks reducer while armed, so nothing can slip through and
     no half-applied mark can survive a cancel. */
  // The base tap handler: nominate when armed (branching answer), otherwise mark.
  const baseTap = nomination.armed ? nomination.nominate : marks.applyTool;

  // Egg-aware tap: always run the base behaviour first (marking is never suppressed), then,
  // if this occurrence is the egg suspect, fire the wink — sound cue + a wobble on the tapped
  // word + a running "spotted N×" toast. Stable across renders (deps below) so SuspectRun
  // stays memoised. No-op for titles without `features.egg`.
  const onOccurrenceTap = useCallback(
    (occurrenceId, suspectId) => {
      baseTap(occurrenceId, suspectId);
      if (!egg || suspectId !== egg.suspectId) return;
      soundEngine.play(egg.cue || 'jimothy');
      // The tap also MARKS the word, so React re-renders this SuspectRun and rewrites its
      // className — which strips an imperatively-added class. Add the wobble AFTER that commit
      // lands. A short timeout clears both the microtask flush and a next-frame concurrent
      // commit; the subsequent toast re-render leaves the memoised SuspectRun untouched, so the
      // animation runs to completion.
      setTimeout(() => {
        const el = document.querySelector(`[data-occurrence-id="${occurrenceId}"]`);
        if (!el) return;
        el.classList.remove('egg-hit');
        void el.offsetWidth; // restart the animation on a re-tap
        el.classList.add('egg-hit');
        setTimeout(() => el.classList.remove('egg-hit'), 600);
      }, 50);
      const seen = eggSeenRef.current;
      seen.add(occurrenceId);
      const n = ++eggNRef.current;
      setEggToast({ n: seen.size, key: `t${n}` });
      // Fling the raccoon across the screen (a fresh key restarts it on a re-tap).
      if (egg.image) setEggBounce({ key: `b${n}` });
    },
    [baseTap, egg]
  );

  const renderRun = useMemo(
    () =>
      createMarkRenderRun({
        marks: marks.marks,
        applyTool: onOccurrenceTap,
        gestureRef: marks.gestureRef,
      }),
    [marks.marks, onOccurrenceTap, marks.gestureRef]
  );

  // Auto-dismiss the egg toast shortly after it appears (matches the CSS fade).
  useEffect(() => {
    if (!eggToast) return undefined;
    const t = setTimeout(() => setEggToast(null), 1900);
    return () => clearTimeout(t);
  }, [eggToast]);

  const currentChapter = book.chapters.find(
    (c) => pageNumber >= c.startPage && pageNumber <= c.endPage
  );
  const exclusionsEnabled = !!(book.features && book.features.exclusions);

  // "Show only remaining pages": when on, excluded pages drop out of the sequence so paging
  // and scrolling skip them (answers "don't make me scroll past pages I've ruled out").
  const [hideExcluded, setHideExcluded] = useState(false);
  const hiddenPages = useMemo(() => {
    if (!exclusionsEnabled || !hideExcluded) return null;
    const s = new Set();
    for (const p of book.pages) if (exclusions.isExcluded(p.pageNumber)) s.add(p.pageNumber);
    return s;
    // Re-derives whenever a region is added/removed (exclusions changes).
  }, [exclusionsEnabled, hideExcluded, book.pages, exclusions]);

  // Human label for the current page, used when flagging a bookmark ("Page 88", or a
  // front-matter title like "The Case").
  const currentPage = book.pages.find((p) => p.pageNumber === pageNumber);
  const currentPageLabel = currentPage?.label
    ? `Page ${currentPage.label}`
    : currentPage?.tocTitle || `Page ${pageNumber}`;

  // Lobby navigation targets: the first ball (body) page a picked witness lands on, and the
  // concealed finale page for the true-killer card.
  const firstBallPage = useMemo(() => {
    const body = book.pages
      .filter((p) => p.pageNumber >= 1 && p.pageNumber < 9000)
      .sort((a, b) => a.pageNumber - b.pageNumber)[0];
    return body ? body.pageNumber : 1;
  }, [book.pages]);
  const finalePageNumber = useMemo(() => {
    const fin = book.pages.find((p) => p.revealAfter && p.revealAfter.length);
    return fin ? fin.pageNumber : 9000;
  }, [book.pages]);
  const finaleLabel = useMemo(() => {
    const fin = book.pages.find((p) => p.revealAfter && p.revealAfter.length);
    return (fin && fin.tocTitle) || 'The Full Picture';
  }, [book.pages]);
  const accountChoicePageNumber = useMemo(() => {
    const p = book.pages.find((pp) => pp.accountChoice);
    return p ? p.pageNumber : firstBallPage;
  }, [book.pages, firstBallPage]);
  // Picking a witness on the choice page: scope the session and jump into its chapter (or the
  // finale). Leaving the choice page hides the lobby on its own.
  const enterWitness = useCallback(
    (id) => {
      setChoiceOpen(false);
      setSelectedWitness(id);
      setPageNumber(id === 'trueKiller' ? finalePageNumber : firstBallPage);
    },
    [firstBallPage, finalePageNumber]
  );
  const goToAccountChoice = useCallback(() => {
    // Clearing the witness re-conceals the chapter pages (the choice page is again the end of
    // the scroll); open the cards directly since the reader has already begun.
    setSelectedWitness(null);
    setPageNumber(accountChoicePageNumber);
    setChoiceOpen(true);
  }, [accountChoicePageNumber]);

  return (
    <WordSearchContext.Provider value={wordSearchValue}>
      {eggToast && (
        <div className="egg-toast" role="status" key={eggToast.key}>
          {egg && egg.label ? `You spotted ${egg.label} ×${eggToast.n}` : `Spotted ×${eggToast.n}`}
        </div>
      )}
      {eggBounce && egg && egg.image && (
        <JimothyBounce key={eggBounce.key} image={egg.image} onDone={clearEggBounce} />
      )}
      <PageReader
        book={visibleBook}
        pageNumber={pageNumber}
        onPageChange={setPageNumber}
        renderRun={renderRun}
        surfaceRef={paintSurfaceRef}
        halvesDivider={halvesDividerEnabled && halvesDivider}
        worksheet={worksheet}
        spoiler={spoiler}
        hiddenPages={hiddenPages}
        renderPageOverlay={
          exclusionsEnabled || notesEnabled || branching
            ? (page) => (
                <>
                  {exclusionsEnabled && (
                    <PageExcludedOverlay
                      regions={exclusions.covering(page.pageNumber)}
                      book={book}
                      onRestore={exclusions.removeRegion}
                    />
                  )}
                  {notesEnabled && (
                    <PageBookmarkTab
                      bookmark={notebook.bookmarkFor(page.pageNumber)}
                      onOpen={() => notebook.setOpen(true)}
                      variant={book.features && book.features.bookmarkStyle}
                    />
                  )}
                  {/* Inline launch into the account choice — an in-flow button below the
                      readable choice page (only before a witness is picked). */}
                  {branching && page.accountChoice && !selectedWitness && (
                    <div className="account-begin">
                      <button
                        type="button"
                        className="account-begin__btn"
                        onClick={() => setChoiceOpen(true)}
                      >
                        {(ak && ak.beginLabel) || 'Tap to Begin'}
                      </button>
                    </div>
                  )}
                </>
              )
            : null
        }
        headerLead={music ? <MusicButton musicOn={musicOn} setMusicOn={setMusicOn} /> : null}
        headerAccessory={
          <>
            {exclusionsEnabled && (
              <ExcludeMenu
                book={book}
                currentPage={pageNumber}
                currentChapter={currentChapter}
                list={exclusions.list}
                isPageExcluded={exclusions.isExcluded}
                isChapterExcluded={(id) =>
                  exclusions.list.some((r) => r.kind === 'chapter' && r.chapterId === id)
                }
                onExcludePage={exclusions.excludePage}
                onExcludeChapter={exclusions.excludeChapter}
                onExcludeRange={exclusions.excludeRange}
                onRemove={exclusions.removeRegion}
                hideExcluded={hideExcluded}
                onToggleHideExcluded={() => setHideExcluded((v) => !v)}
              />
            )}
            {caseBoardCfg && (
              <CaseBoardButton onClick={() => caseBoard.setOpen(true)} count={caseBoard.words.length} />
            )}
            <ClueButton
              onClick={() => clues.setOpen(true)}
              pinnedCount={clues.pinnedIds.length}
            />
            {listsEnabled && (
              <ListsButton
                onClick={() => lists.setOpen(true)}
                pinnedCount={lists.pinnedIds.length}
              />
            )}
            {notesEnabled && (
              <NotebookButton
                onClick={() => notebook.setOpen(true)}
                bookmarkCount={notebook.bookmarks.length}
              />
            )}
          </>
        }
        footerAccessory={
          <>
            <PinnedClues clues={visibleClues} pinnedIds={clues.pinnedIds} onUnpin={clues.unpin} />
            {listsEnabled && (
              <PinnedLists
                lists={namedLists}
                pinnedIds={lists.pinnedIds}
                onUnpin={lists.unpin}
                isStruck={lists.isStruck}
                onToggleStrike={lists.toggleStrike}
              />
            )}
            <div className="reader-launchbar">
              <div className="reader-launchbar__undo">
                <UndoRedoBar
                  onUndo={history.undo}
                  onRedo={history.redo}
                  canUndo={history.canUndo}
                  canRedo={history.canRedo}
                />
              </div>
              <div className="reader-launchbar__group">
                {!wordSearchBook && (
                  <MarkToolsButton
                    tool={marks.tool}
                    shape={marks.shape}
                    highlightColor={marks.highlightColor}
                    markColor={marks.markColor}
                    onOpen={() => setToolsOpen(true)}
                  />
                )}
                {solveEnabled && (
                  <SolveButton
                    onClick={() => {
                      if (branching) {
                        // Only a course/finale page has a target; elsewhere the button waits.
                        if (nomination.enabled) nomination.arm();
                      } else {
                        nomination.enabled ? nomination.arm() : setSolveOpen(true);
                      }
                    }}
                  />
                )}
                {branching && (
                  <LaunchButton
                    glyph={(ak && ak.boardGlyph) || '⌂'}
                    label={(ak && ak.boardLabel) || 'Accounts'}
                    onClick={goToAccountChoice}
                  />
                )}
                <LaunchButton glyph="⚙" label="Settings" onClick={() => setSettingsOpen(true)} />
                {howToPlayPage && (
                  <LaunchButton
                    glyph="?"
                    label="Docs"
                    onClick={() => setInstructionsOpen(true)}
                  />
                )}
              </div>
            </div>
          </>
        }
      />
      <ClueDrawer
        clues={visibleClues}
        open={clues.open}
        onClose={() => clues.setOpen(false)}
        pinnedIds={clues.pinnedIds}
        onTogglePin={clues.togglePin}
        bookId={book.id}
        briefing={activeBriefing}
      />
      {listsEnabled && (
        <ListsDrawer
          lists={namedLists}
          open={lists.open}
          onClose={() => lists.setOpen(false)}
          pinnedIds={lists.pinnedIds}
          onTogglePin={lists.togglePin}
          isStruck={lists.isStruck}
          onToggleStrike={lists.toggleStrike}
        />
      )}
      {notesEnabled && (
        <NotebookPanel
          open={notebook.open}
          onClose={() => notebook.setOpen(false)}
          currentPageLabel={currentPageLabel}
          currentColor={notebook.bookmarkFor(pageNumber)?.color || null}
          bookmarks={notebook.bookmarks}
          onToggleBookmark={(colorId) =>
            notebook.toggleBookmark(pageNumber, currentPageLabel, colorId)
          }
          onRemoveBookmark={notebook.removeBookmark}
          onNavigate={(p) => {
            notebook.setOpen(false);
            setPageNumber(p);
          }}
          pageNote={notebook.noteFor(pageNumber)}
          onPageNoteChange={(text) => notebook.setPageNote(pageNumber, text)}
          notedPages={notebook.pageNotes}
          scratch={notebook.scratch}
          onScratchChange={notebook.setScratch}
          lastDeleted={notebook.lastDeleted}
          onUndoDelete={notebook.undoDelete}
        />
      )}
      {caseBoardCfg && (
        <CaseBoardPanel
          board={caseBoard}
          config={caseBoardCfg}
          currentRegion={
            currentChapter && /^r-[a-z]$/.test(currentChapter.id)
              ? currentChapter.id.slice(2).toUpperCase()
              : 'A'
          }
          onCheck={(slots) => {
            setSolvePrefill(slots.join(' '));
            caseBoard.setOpen(false);
            setSolveOpen(true);
          }}
        />
      )}
      <BottomSheet open={toolsOpen} onClose={() => setToolsOpen(false)} title="Tools">
        <MarkToolbar
          tool={marks.tool}
          setTool={marks.setTool}
          highlightColor={marks.highlightColor}
          setHighlightColor={marks.setHighlightColor}
          markColor={marks.markColor}
          setMarkColor={marks.setMarkColor}
          shape={marks.shape}
          setShape={marks.setShape}
        />
      </BottomSheet>
      <BottomSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} title="Settings">
        <ThemeToggle theme={theme} setTheme={setTheme} />
        {soundFeature && <SoundToggle soundOn={soundOn} setSoundOn={setSoundOn} />}
        {music && <MusicToggle musicOn={musicOn} setMusicOn={setMusicOn} />}
        {halvesDividerEnabled && (
          <HalvesToggle on={halvesDivider} setOn={setHalvesDivider} />
        )}
        {howToPlayPage && (
          <div className="theme-toggle">
            <span className="theme-toggle__label">How to Play</span>
            <div className="theme-toggle__opts" role="group" aria-label="How to play">
              <button
                type="button"
                className="theme-toggle__btn is-active"
                onClick={() => {
                  setSettingsOpen(false);
                  setInstructionsOpen(true);
                }}
              >
                Open
              </button>
            </div>
          </div>
        )}
        <ResetControl
          markedCount={marks.markedCount}
          excludedCount={exclusions.count}
          notesCount={
            (notesEnabled
              ? notebook.bookmarks.length +
                Object.keys(notebook.pageNotes).length +
                (notebook.scratch.trim() ? 1 : 0)
              : 0) + (caseBoardCfg ? caseBoard.words.length : 0)
          }
          onReset={resetBook}
        />
      </BottomSheet>
      {instructionsOpen && howToPlayPage && (
        <InstructionsScreen onBack={() => setInstructionsOpen(false)}>
          {/* plainRenderRun, not the mark renderer — names in the instructions are prose,
              not tappable suspects. */}
          <PageContent
            page={howToPlayPage}
            suspects={book.suspects}
            renderRun={plainRenderRun}
            dir={0}
          />
        </InstructionsScreen>
      )}
      {/* Demo/reveal mode: when answerKey.demoReveal is set, tapping Solve opens straight
          into the reveal (skip the guess form) so an author can trigger the animation +
          reveal art without knowing the answer. Normal titles keep the guess flow. */}
      {solveEnabled && solveOpen && !branching && (
        <SolveScreen
          suspects={book.suspects}
          answerKey={book.answerKey}
          presetResult={book.answerKey.demoReveal ? 'correct' : null}
          initialGuess={solvePrefill}
          onBack={() => {
            setSolveOpen(false);
            setSolvePrefill('');
          }}
        />
      )}

      {/* Arm-then-tap answering. Each state is exclusive and one-shot, so there is
          never a moment where the reader could be armed AND confirming. */}
      {nomination.armed && (
        <SolveArmedBanner
          onCancel={nomination.cancel}
          noun={book.answerKey.nominateNoun || 'icon'}
        />
      )}
      {nomination.nominee && (
        <SolveConfirmSheet
          book={book}
          nominee={nomination.nominee}
          onConfirm={nomination.confirm}
          onBack={nomination.arm}
        />
      )}
      {nomination.result === 'wrong' && (
        <SolveWrongNotice answerKey={book.answerKey} onDismiss={nomination.dismiss} />
      )}
      {nomination.result === 'correct' && (
        <SolveScreen
          suspects={book.suspects}
          answerKey={book.answerKey}
          presetResult="correct"
          activePath={branching ? solvedSnap : null}
          // The solve that completes the case shows a Conclusion button (the finale gateway)
          // instead of just returning to the board.
          onConclude={usesConclusionButton && finaleUnlocked ? concludeToFinale : null}
          concludeLabel={(ak && ak.concludeLabel) || 'Conclusion'}
          onBack={() => {
            nomination.dismiss();
            // A solved account (or the finale) returns to the account-choice page, where the new
            // ✓ shows and the reader can pick the next witness. On the 3rd solve the surprise
            // overlays this.
            if (branching) goToAccountChoice();
          }}
        />
      )}

      {/* The case-closed payoff burst over the reveal page (all Parts solved). One-shot,
          auto-clears; only for titles that set answerKey.celebration. */}
      {finaleCelebrate && <ConfettiBurst variant={ak && ak.celebration} />}

      {/* The concealed finale's surprise. Held until the course's victory screen is gone
          (result cleared, no pending nominee) so the two don't stack. */}
      {showSurprise && !nomination.nominee && nomination.result !== 'correct' && (
        <div className="reader-surprise" role="dialog" aria-modal="true">
          <div className="reader-surprise__card">
            <p className="reader-surprise__eyebrow">
              {(ak.surprise && ak.surprise.eyebrow) || 'The accounts don’t agree'}
            </p>
            <p className="reader-surprise__title">
              {(ak.surprise && ak.surprise.title) || 'Three names. Three lies.'}
            </p>
            <p className="reader-surprise__body">
              {(ak.surprise && ak.surprise.body) ||
                'One thing all three witnesses missed has just surfaced! There is a fourth account! The TRUTH.'}
            </p>
            <button type="button" className="reader-surprise__btn" onClick={dismissSurprise}>
              {(ak.surprise && ak.surprise.button) || 'See the truth'}
            </button>
          </div>
        </div>
      )}

      {/* The account-choice cards, opened from the choice page's inline Tap to Begin button or
          the ⌂ Accounts button. z-index 55 keeps it below the surprise (60), which overlays it
          on the 3rd solve. */}
      {choiceOpen && onAccountChoicePage && !selectedWitness && (
        <BranchingLobby
          paths={ak.paths || []}
          solved={notebook.solvedPaths || {}}
          finaleUnlocked={finaleUnlocked}
          finaleLabel={finaleLabel}
          onBack={() => setChoiceOpen(false)}
          onPick={enterWitness}
          onPickFinale={() => enterWitness('trueKiller')}
          copy={(ak && ak.lobby) || {}}
        />
      )}
    </WordSearchContext.Provider>
  );
}
