/**
 * One title on the shelf. Cover art isn't available yet, so the "cover" is a
 * typographic tile tinted with the book's accent — swap in real art later by adding
 * a `cover` image URL to the catalog entry and rendering it here.
 */
export function BookCard({ book, progress, onOpen }) {
  const { title, author, tier, blurb, accent, stats } = book;
  const isPremium = tier === 'premium';
  const hasProgress = progress && (progress.marked > 0 || progress.excluded > 0);

  return (
    <button
      type="button"
      className="book-card"
      onClick={() => onOpen(book)}
      style={{ '--accent': accent || 'var(--color-accent)' }}
    >
      <div className="book-card__cover" aria-hidden="true">
        <span className="book-card__cover-title">{title}</span>
        <span className={`book-card__tier book-card__tier--${tier}`}>
          {isPremium ? 'Premium' : 'Free'}
        </span>
      </div>

      <div className="book-card__body">
        <h3 className="book-card__title">{title}</h3>
        {author && <p className="book-card__author">{author}</p>}
        {blurb && <p className="book-card__blurb">{blurb}</p>}

        {stats && (
          <ul className="book-card__stats">
            {stats.difficulty && <li>{stats.difficulty}</li>}
            {stats.pages != null && <li>{stats.pages} pages</li>}
            {stats.suspects != null && <li>{stats.suspects} suspects</li>}
          </ul>
        )}

        <span className="book-card__cta">
          {hasProgress ? `Resume · ${progress.marked} marked` : 'Start reading'}
          <span className="book-card__cta-arrow" aria-hidden="true">→</span>
        </span>
      </div>
    </button>
  );
}
