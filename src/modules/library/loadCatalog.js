/**
 * Load the catalog manifest — the list of titles the app offers. Display metadata
 * (title, blurb, tier, cover accent, stats) lives here so the library can render
 * cards WITHOUT fetching each book.json; the full book is loaded only when opened.
 *
 * @returns {Promise<{ app: object, books: object[] }>}
 */
export async function loadCatalog(url = '/content/catalog.json') {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`Catalog request failed (${res.status}).`);
  const doc = await res.json();
  if (!doc || !Array.isArray(doc.books)) {
    throw new Error('Catalog is malformed: missing books[].');
  }
  return doc;
}
