import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { PageContent } from './PageContent.jsx';
import { TocMenu } from './TocMenu.jsx';
import { renderRun as defaultRenderRun } from './renderRun.jsx';
import './page-reader.css';

/** Rendered pages kept in the DOM at once. A page is ~440 tappable words, so this
 *  caps the live DOM at ~2,200 spans — enough to scroll smoothly, small enough for
 *  the old iOS target. */
const MAX_WINDOW = 5;
/** Distance (px) from an edge at which we grow the window. */
const EDGE = 700;

/**
 * Paginated + continuously scrollable reader.
 *
 * Two navigation models at once, deliberately:
 *   - CONTINUOUS SCROLL: pages flow into one another; the header page number updates
 *     as you scroll past each boundary.
 *   - SWIPE / TOC: jump a whole page (or chapter) at a time.
 *
 * Windowing WITHOUT scrollTop writes (the key design point). Only MAX_WINDOW pages are
 * mounted. Growing/trimming BELOW the viewport is free — it never moves the content above,
 * so the reading position is untouched. The hard part is content ABOVE the viewport: Safari
 * has no scroll anchoring, so historically we compensated by writing `scrollTop` after each
 * change. But on iOS, writing scrollTop while any scroll/momentum is live FLINGS the view,
 * and the fling emits scroll events that drive another compensation — a self-sustaining loop
 * that rapid-fires the reader to a far page (observed on "throw, catch, hold").
 *
 * So we do NOT write scrollTop at all. Instead a TOP SPACER reserves the exact pixel height
 * of the pages trimmed above the window. Trimming a page above removes ~1,000px of real DOM
 * and adds the same height to the spacer, so nothing below moves; prepending it back removes
 * that height from the spacer as the real page mounts. `scrollTop` is never touched by us, so
 * there is nothing for iOS to fling. This makes window management invisible and safe at any
 * time — no finger tracking, no velocity probe, no "settled" gate needed.
 */
export function PageReader({
  book,
  pageNumber,
  onPageChange,
  renderRun = defaultRenderRun,
  worksheet = null,
  headerAccessory = null,
  headerLead = null,
  footerAccessory = null,
  renderPageOverlay = null,
  tocFooter = null,
  onOpenInstructions = null,
  surfaceRef = null,
  halvesDivider = false,
  spoiler = null,
  hiddenPages = null, // optional Set of pageNumbers to omit from the sequence (hide-excluded)
}) {
  const pages = useMemo(() => {
    const sorted = [...book.pages].sort((a, b) => a.pageNumber - b.pageNumber);
    // Filter out reader-hidden pages (e.g. excluded ones) so paging + scroll skip them.
    // Never let it empty the book — front/back matter are never hidden, so this is safe.
    return hiddenPages && hiddenPages.size
      ? sorted.filter((p) => !hiddenPages.has(p.pageNumber))
      : sorted;
  }, [book, hiddenPages]);

  const found = pages.findIndex((p) => p.pageNumber === pageNumber);
  // When the current page was just hidden (excluded + "hide excluded" on), fall back to the
  // NEAREST still-visible page — NOT index 0, which would fling the reader to page 1. The
  // snap-to-nearest effect below then syncs `pageNumber` to match, so state and view agree.
  const index =
    found >= 0
      ? found
      : pages.reduce(
          (best, p, i) =>
            Math.abs(p.pageNumber - pageNumber) <
            Math.abs(pages[best].pageNumber - pageNumber)
              ? i
              : best,
          0
        );
  const page = pages[index];

  // If the current page just became hidden (excluded + hide toggled on while viewing it),
  // snap to the nearest still-visible page so state and view agree.
  useEffect(() => {
    if (pages.length && !pages.some((p) => p.pageNumber === pageNumber)) {
      const nearest = pages.reduce(
        (best, p) =>
          Math.abs(p.pageNumber - pageNumber) < Math.abs(best.pageNumber - pageNumber) ? p : best,
        pages[0]
      );
      onPageChange(nearest.pageNumber);
    }
  }, [pages, pageNumber, onPageChange]);
  const chapter = useMemo(
    () => book.chapters.find((c) => c.id === page.chapterId),
    [book, page]
  );

  const [dir, setDir] = useState(0);
  const [win, setWin] = useState(() => ({ lo: index, hi: index }));
  // Height (px) reserved at the top of the scroll content for pages trimmed ABOVE the window.
  const [spacerH, setSpacerH] = useState(0);

  const scrollRef = useRef(null);
  const sections = useRef(new Map());

  // Merge the internal scroll ref with an optional external surface ref (mark-system's
  // swipe-to-mark binds native pointer listeners to this node).
  const setScrollNode = useCallback(
    (node) => {
      scrollRef.current = node;
      if (typeof surfaceRef === 'function') surfaceRef(node);
    },
    [surfaceRef]
  );
  const winRef = useRef(win);
  const scrollDriven = useRef(false); // page changed by scrolling, not by a jump
  const spacerHRef = useRef(0); // live mirror of spacerH
  const heights = useRef(new Map()); // pageNumber -> last measured section height (for the spacer)
  const lastRun = useRef(0); // throttle for the scroll handler
  winRef.current = win;

  /**
   * Change the rendered window. The ONLY compensation is the top spacer: when `lo` moves
   * DOWN (pages trimmed off the top) we add their measured heights to the spacer; when `lo`
   * moves UP (pages prepended) we subtract them. `hi` changes (below the viewport) need no
   * compensation. scrollTop is never written, so a window change never moves the viewport
   * and never flings iOS.
   */
  const setWindow = useCallback(
    (next) => {
    const prev = winRef.current;
    let sp = spacerHRef.current;
    if (next.lo > prev.lo) {
      // Trimmed above: reserve each departing page's height in the spacer.
      for (let i = prev.lo; i < next.lo; i++) {
        const pn = pages[i].pageNumber;
        const node = sections.current.get(pn);
        const h = node ? node.offsetHeight : heights.current.get(pn) || 0;
        heights.current.set(pn, h);
        sp += h;
      }
    } else if (next.lo < prev.lo) {
      // Prepended above: release the reserved height as the real pages mount.
      for (let i = next.lo; i < prev.lo; i++) {
        sp -= heights.current.get(pages[i].pageNumber) || 0;
      }
      if (sp < 0) sp = 0;
    }
    spacerHRef.current = sp;
    setSpacerH(sp);
    winRef.current = next;
    setWin(next);
    },
    [pages]
  );

  // A jump (swipe / TOC / restore) collapses the window to that page and scrolls to its
  // top — spacer resets to 0 (we're at the top of the jumped page, nothing reserved above).
  // Scroll-driven changes must NOT do this, or reading would fight itself.
  useLayoutEffect(() => {
    if (scrollDriven.current) {
      scrollDriven.current = false;
      return;
    }
    winRef.current = { lo: index, hi: index };
    setWin({ lo: index, hi: index });
    spacerHRef.current = 0;
    setSpacerH(0);
    const el = scrollRef.current;
    if (el) el.scrollTop = 0;
  }, [pageNumber, index]);

  // Keep the measured height of every rendered page fresh, so the spacer reserves the right
  // amount when a page is later trimmed, and releases the right amount when prepended.
  useLayoutEffect(() => {
    sections.current.forEach((node, pn) => {
      if (node) heights.current.set(pn, node.offsetHeight);
    });
  }, [win, spacerH]);

  // Fill: the window only grows on scroll, but a window shorter than the viewport can't BE
  // scrolled — so top up DOWNWARD until content overflows (e.g. a short title page).
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const { lo, hi } = winRef.current;
    if (
      el.scrollHeight <= el.clientHeight + 8 &&
      hi < pages.length - 1 &&
      hi - lo + 1 < MAX_WINDOW
    ) {
      setWindow({ lo, hi: hi + 1 });
    }
  }, [win, pages.length, setWindow]);

  // Window management: run on each (throttled) scroll. Because nothing here writes scrollTop,
  // it's safe to append/prepend/trim freely — no "settled" gate, no finger tracking.
  const syncToScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;

    // Which page is the reader on? Whichever crosses the "reading line".
    const line = el.getBoundingClientRect().top + el.clientHeight * 0.3;
    let current = null;
    sections.current.forEach((node, pn) => {
      if (!node) return;
      const r = node.getBoundingClientRect();
      if (r.top <= line && r.bottom > line) current = pn;
    });
    if (current != null && current !== pageNumber) {
      scrollDriven.current = true;
      onPageChange(current);
    }

    let { lo, hi } = winRef.current;
    let changed = false;

    // Forward buffer: append a page below as the reader nears the bottom.
    if (el.scrollHeight - (el.scrollTop + el.clientHeight) < EDGE && hi < pages.length - 1) {
      hi += 1;
      changed = true;
    }

    // Backward buffer: prepend a page above as the reader nears the top of the REAL content.
    // The content begins at scrollTop === spacer height (the spacer reserves the trimmed pages
    // above it), so "near the top" is `scrollTop - spacer < EDGE`, NOT `scrollTop < EDGE` — the
    // latter is deep inside the blank spacer and would let the reader scroll into emptiness.
    //
    // Only reclaim a page whose height is ACTUALLY RESERVED IN THE SPACER right now, i.e.
    // `spacer >= its height`. Prepending consumes that reserved height (the page becomes real
    // again), so the content below stays put. Merely having measured the page once is NOT enough:
    // after a jump (TOC/arrow) the spacer is 0 but earlier pages may still be in `heights` from a
    // previous visit — prepending one of those would insert its full height with nothing to offset
    // it (the `sp < 0 -> 0` clamp swallows the deficit), shoving the current page down and snapping
    // the view back to that earlier page. Gating on the spacer prevents it; Prev/TOC reaches pages
    // that aren't currently reserved.
    const prevH = lo > 0 ? heights.current.get(pages[lo - 1].pageNumber) : undefined;
    if (
      el.scrollTop - spacerHRef.current < EDGE &&
      lo > 0 &&
      prevH != null &&
      spacerHRef.current >= prevH
    ) {
      lo -= 1;
      changed = true;
    }

    // Trim back to MAX_WINDOW. Trimming above is absorbed by the spacer; below is free.
    const anchorPn = current != null ? current : pageNumber;
    const cur = pages.findIndex((p) => p.pageNumber === anchorPn);
    while (hi - lo + 1 > MAX_WINDOW) {
      if (cur - lo > hi - cur) lo += 1;
      else hi -= 1;
      changed = true;
    }

    if (changed) setWindow({ lo, hi });
  }, [pageNumber, onPageChange, pages, setWindow]);

  const handleScroll = useCallback(() => {
    const now = performance.now();
    if (now - lastRun.current >= 50) {
      lastRun.current = now;
      syncToScroll();
    }
  }, [syncToScroll]);

  const goPrev = useCallback(() => {
    if (index > 0) {
      setDir(-1);
      onPageChange(pages[index - 1].pageNumber);
    }
  }, [index, pages, onPageChange]);

  const goNext = useCallback(() => {
    if (index < pages.length - 1) {
      setDir(1);
      onPageChange(pages[index + 1].pageNumber);
    }
  }, [index, pages, onPageChange]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowRight') goNext();
      else if (e.key === 'ArrowLeft') goPrev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goPrev, goNext]);

  const rendered = pages.slice(win.lo, win.hi + 1);
  // Animate only a jump (window collapsed to one page). While scrolling, newly appended
  // pages must not animate in.
  const animDir = rendered.length === 1 ? dir : 0;

  return (
    <div
      className={[
        'reader',
        book.features && book.features.flowText ? 'reader--flow' : '',
        book.features && book.features.chipGrid ? 'reader--chips' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <header className="reader__header">
        <TocMenu
          book={book}
          pages={pages}
          currentPage={page.pageNumber}
          currentChapter={chapter}
          onNavigate={(target) => {
            setDir(target >= page.pageNumber ? 1 : -1);
            onPageChange(target);
          }}
          onOpenInstructions={onOpenInstructions}
          footer={tocFooter}
        />
        {/* Right group: page-step + host chrome (exclude/clues). Kept as one flex
            cluster so the header is just [chapter | right group], and the chapter
            label truncates instead of colliding with these on a narrow screen. */}
        <div className="reader__headerright">
          {/* Lead slot: sits between the chapter menu and the page-step buttons (e.g. the
              music toggle), so a persistent control is reachable without crowding the
              tool cluster on the far right. */}
          {headerLead}
          {/* Per-page jump. Continuous scroll still works; these let a reader step a
              whole page at a time instead of scrolling several screens. Swipe is no
              longer bound to navigation — it's reserved for marking. */}
          <div className="reader__pagenav">
            <button
              type="button"
              className="reader__pagestep"
              onClick={goPrev}
              disabled={index === 0}
              aria-label="Previous page"
            >
              ‹
            </button>
            {/* Current page only (no "/200" total) — keeps the header compact so the
                chapter label has room. Only INTEGER body pages (1..8999) show a printed
                number; front matter (<=0), back matter (>=9000) and the interleaved
                story/opener pages (fractional page numbers, e.g. 44.3 — an ordering
                device that sits a prose page between grids 44 and 45 without taking a
                folio) show their label instead, so a reader never sees "44.3". */}
            <span className="reader__pageno" aria-live="polite">
              {Number.isInteger(page.pageNumber) && page.pageNumber > 0 && page.pageNumber < 9000 ? (
                <span className="reader__pageno-cur">{page.pageNumber}</span>
              ) : (
                <span className="reader__pageno-tot">{page.label || '—'}</span>
              )}
            </span>
            <button
              type="button"
              className="reader__pagestep"
              onClick={goNext}
              disabled={index === pages.length - 1}
              aria-label="Next page"
            >
              ›
            </button>
          </div>
          {headerAccessory}
        </div>
      </header>

      <div className="reader__scroll" ref={setScrollNode} onScroll={handleScroll}>
        {/* Reserves the pixel height of pages trimmed ABOVE the window, so trimming/prepending
            them never moves the content below and we never have to write scrollTop. */}
        {spacerH > 0 && (
          <div className="reader__spacer" style={{ height: spacerH }} aria-hidden="true" />
        )}
        {rendered.map((p) => (
          <section
            key={p.pageNumber}
            data-page={p.pageNumber}
            className="reader-section"
            ref={(node) => {
              if (node) sections.current.set(p.pageNumber, node);
              else sections.current.delete(p.pageNumber);
            }}
          >
            {/* Page boundaries stay visible on purpose: this puzzle's clues are
                arithmetic on page numbers, so a reader must always know which page a
                word sits on, even mid-scroll. Omitted only for the book's genuine
                first page — keyed on identity, NOT :first-child, which changes as the
                window slides and would shift the view on every prepend. */}
            {p.pageNumber !== pages[0].pageNumber && (
              <div className="reader-pagebreak" aria-hidden="true">
                <span className="reader-pagebreak__num">
                  {Number.isInteger(p.pageNumber) && p.pageNumber > 0 && p.pageNumber < 9000
                    ? p.pageNumber
                    : p.label || ''}
                </span>
              </div>
            )}
            <div className="reader-page-wrap">
              <PageContent
                page={p}
                suspects={book.suspects}
                renderRun={renderRun}
                dir={p.pageNumber === page.pageNumber ? animDir : 0}
                halvesDivider={halvesDivider}
                worksheet={worksheet}
                chipGrid={!!(book.features && book.features.chipGrid)}
                spoilerRevealed={!p.spoiler || !spoiler || !!spoiler.revealed[p.pageNumber]}
                onRevealSpoiler={spoiler ? () => spoiler.reveal(p.pageNumber) : null}
              />
              {renderPageOverlay && renderPageOverlay(p)}
            </div>
          </section>
        ))}
      </div>

      {/* Slot for persistent chrome that must survive page turns (pinned clues,
          mark toolbar). It's a positioned container so a slot child can float ITSELF
          above the footer, over the page, instead of taking up reading height. */}
      <div className="reader__footer">{footerAccessory}</div>
    </div>
  );
}

