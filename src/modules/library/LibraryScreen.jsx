import { useEffect, useState } from 'react';
import { summarizeSession } from '../persistence/index.js';
import { BookCard } from './BookCard.jsx';

/**
 * The main menu / shelf. Free titles first (they're the funnel), then premium.
 * Reads saved progress per book so cards can offer Resume — persistence is keyed by
 * book id, so each title keeps its own session independently.
 */
export function LibraryScreen({ catalog, onOpenBook, onOpenInstructions }) {
  const [progress, setProgress] = useState({});

  useEffect(() => {
    let cancelled = false;
    Promise.all(
      catalog.books.map((b) =>
        summarizeSession(b.id).then((s) => [b.id, s]).catch(() => [b.id, null])
      )
    ).then((entries) => {
      if (!cancelled) setProgress(Object.fromEntries(entries));
    });
    return () => {
      cancelled = true;
    };
  }, [catalog]);

  const free = catalog.books.filter((b) => b.tier !== 'premium');
  const premium = catalog.books.filter((b) => b.tier === 'premium');

  return (
    <main className="library">
      <header className="library__header">
        <h1 className="library__wordmark">{catalog.app?.name || 'Case & Clue Reader'}</h1>
        {catalog.app?.tagline && <p className="library__tagline">{catalog.app.tagline}</p>}
        <button type="button" className="library__help" onClick={onOpenInstructions}>
          How to play
        </button>
      </header>

      <div className="library__scroll">
        {free.length > 0 && (
          <section className="library__section">
            <h2 className="library__section-title">Free to play</h2>
            <div className="library__grid">
              {free.map((b) => (
                <BookCard key={b.id} book={b} progress={progress[b.id]} onOpen={onOpenBook} />
              ))}
            </div>
          </section>
        )}

        {premium.length > 0 && (
          <section className="library__section">
            <h2 className="library__section-title">Full cases</h2>
            <div className="library__grid">
              {premium.map((b) => (
                <BookCard key={b.id} book={b} progress={progress[b.id]} onOpen={onOpenBook} />
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
