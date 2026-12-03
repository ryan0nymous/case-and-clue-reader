import { validateBook } from './validateBook.js';

/**
 * Fetch a book JSON document and validate it before returning.
 * Throws with a readable message if the fetch fails or validation fails, so the
 * UI never renders against a malformed book.
 *
 * @param {string} url  Path to the book JSON (e.g. '/content/the-killer-isnt-name.book.json').
 * @returns {Promise<object>} the validated book document.
 */
export async function loadBook(url) {
  // Single-file build: the book is injected as a global (window.__BOOK__) so nothing
  // is fetched — the .html works offline / from file:// with no network at all.
  if (typeof globalThis !== 'undefined' && globalThis.__BOOK__) {
    const doc = globalThis.__BOOK__;
    const { valid, errors } = validateBook(doc);
    if (!valid) {
      throw new Error(`Inlined book failed schema validation:\n- ${errors.join('\n- ')}`);
    }
    return doc;
  }

  let res;
  try {
    res = await fetch(url, { cache: 'no-cache' });
  } catch (e) {
    throw new Error(`Could not fetch book at ${url}: ${e.message}`);
  }
  if (!res.ok) {
    throw new Error(`Book request failed (${res.status}) for ${url}.`);
  }

  let doc;
  try {
    doc = await res.json();
  } catch (e) {
    throw new Error(`Book at ${url} is not valid JSON: ${e.message}`);
  }

  const { valid, errors } = validateBook(doc);
  if (!valid) {
    throw new Error(`Book failed schema validation:\n- ${errors.join('\n- ')}`);
  }
  return doc;
}
