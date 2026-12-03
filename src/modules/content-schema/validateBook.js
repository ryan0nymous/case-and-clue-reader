/**
 * Hand-rolled structural + referential-integrity validator for a book document.
 *
 * Deliberately dependency-free (no ajv) to keep the bundle small and avoid any
 * transitive code that might use post-ES2021 syntax on iOS 16.6. This checks the
 * things a JSON Schema alone can't easily express — cross-references between
 * pages, suspects, clues, chapters, and occurrences.
 *
 * @param {unknown} book
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateBook(book) {
  const errors = [];
  const err = (msg) => errors.push(msg);

  if (typeof book !== 'object' || book === null) {
    return { valid: false, errors: ['Book must be a non-null object.'] };
  }

  const required = ['schemaVersion', 'id', 'title', 'chapters', 'pages', 'suspects', 'clues', 'answerKey'];
  for (const key of required) {
    if (!(key in book)) err(`Missing required top-level field: "${key}".`);
  }

  if (book.schemaVersion !== '1.0') {
    err(`Unsupported schemaVersion "${book.schemaVersion}" (expected "1.0").`);
  }

  const chapters = Array.isArray(book.chapters) ? book.chapters : [];
  const pages = Array.isArray(book.pages) ? book.pages : [];
  const suspects = Array.isArray(book.suspects) ? book.suspects : [];
  const clues = Array.isArray(book.clues) ? book.clues : [];

  // --- uniqueness maps ---
  const chapterIds = collectUnique(chapters, 'id', 'chapter', err);
  const suspectIds = collectUnique(suspects, 'id', 'suspect', err);
  collectUnique(clues, 'id', 'clue', err);

  const pageNumbers = new Set();
  for (const p of pages) {
    if (pageNumbers.has(p.pageNumber)) err(`Duplicate page number: ${p.pageNumber}.`);
    pageNumbers.add(p.pageNumber);
  }

  // --- chapters ---
  for (const c of chapters) {
    if (c.endPage < c.startPage) {
      err(`Chapter "${c.id}" has endPage (${c.endPage}) before startPage (${c.startPage}).`);
    }
  }

  // --- pages reference valid chapters and fall in range ---
  // Front matter (pageNumber <= 0) and back matter (pageNumber >= 9000) belong to no
  // chapter; only body pages (1..8999) must.
  for (const p of pages) {
    const isFrontOrBackMatter = p.pageNumber <= 0 || p.pageNumber >= 9000;
    if (isFrontOrBackMatter) {
      if (p.chapterId) {
        err(`Front/back-matter page ${p.pageNumber} must not have a chapterId (got "${p.chapterId}").`);
      }
      continue;
    }
    if (!p.chapterId) {
      err(`Body page ${p.pageNumber} is missing chapterId.`);
      continue;
    }
    if (!chapterIds.has(p.chapterId)) {
      err(`Page ${p.pageNumber} references unknown chapterId "${p.chapterId}".`);
      continue;
    }
    const c = chapters.find((ch) => ch.id === p.chapterId);
    if (p.pageNumber < c.startPage || p.pageNumber > c.endPage) {
      err(`Page ${p.pageNumber} is outside its chapter "${c.id}" range (${c.startPage}-${c.endPage}).`);
    }
  }

  // --- occurrence ids unique + suspect-ref integrity within runs ---
  const occurrenceIds = new Set();
  for (const p of pages) {
    for (const b of p.blocks || []) {
      if (b.type === 'suspect-list-item' && b.suspectId && !suspectIds.has(b.suspectId)) {
        err(`Block "${b.id}" (page ${p.pageNumber}) references unknown suspectId "${b.suspectId}".`);
      }

      // suspect-registry lists delegates by id, in printed order.
      if (Array.isArray(b.suspectIds)) {
        for (const sid of b.suspectIds) {
          if (!suspectIds.has(sid)) {
            err(`Registry block "${b.id}" references unknown suspectId "${sid}".`);
          }
        }
        // The killer must never be listed — that would give the puzzle away.
        if (book.answerKey && b.suspectIds.includes(book.answerKey.killerSuspectId)) {
          err(
            `Registry block "${b.id}" lists the killer ("${book.answerKey.killerSuspectId}") — ` +
              `this would reveal the solution.`
          );
        }
      }

      // Compact suspect-grid: `words` are indices into suspects[]. occurrenceIds are
      // derived (p{page}-w{i}) so they're unique by construction; validate the indices.
      if (Array.isArray(b.words)) {
        if (b.type !== 'suspect-grid') {
          err(`Block "${b.id}" (page ${p.pageNumber}) uses compact "words" but is type "${b.type}" (expected suspect-grid).`);
        }
        b.words.forEach((idx, i) => {
          if (!Number.isInteger(idx) || idx < 0 || idx >= suspects.length) {
            err(`Block "${b.id}" (page ${p.pageNumber}) word ${i} has out-of-range suspect index ${idx}.`);
          }
        });
      }
      // Compact suspect-icon-grid: `cells` are [row, col, suspectIndex] triples.
      // occurrenceIds derive from POSITION (p{page}-r{row}-c{col}), so duplicate
      // coordinates are the failure to catch — two cells claiming one square would
      // silently share a mark, and the clues address the grid by coordinate.
      if (Array.isArray(b.cells)) {
        if (b.type !== 'suspect-icon-grid') {
          err(`Block "${b.id}" (page ${p.pageNumber}) uses compact "cells" but is type "${b.type}" (expected suspect-icon-grid).`);
        }
        if (!b.atlas) err(`Icon-grid block "${b.id}" (page ${p.pageNumber}) is missing "atlas".`);
        const seenCells = new Set();
        b.cells.forEach((cell, i) => {
          if (!Array.isArray(cell) || cell.length !== 3) {
            err(`Block "${b.id}" (page ${p.pageNumber}) cell ${i} is not a [row, col, suspectIndex] triple.`);
            return;
          }
          const [row, col, idx] = cell;
          if (!Number.isInteger(idx) || idx < 0 || idx >= suspects.length) {
            err(`Block "${b.id}" (page ${p.pageNumber}) cell ${i} has out-of-range suspect index ${idx}.`);
          }
          const at = `${row},${col}`;
          if (seenCells.has(at)) {
            err(`Block "${b.id}" (page ${p.pageNumber}) has two cells at row ${row}, col ${col}.`);
          }
          seenCells.add(at);
        });
      }

      // Compact dictionary page: `entries[].s` are indices into suspects[]; occurrenceIds
      // derive as p{page}-e{i}, unique by construction.
      if (b.type === 'dictionary') {
        if (!Array.isArray(b.entries)) {
          err(`Dictionary block "${b.id}" (page ${p.pageNumber}) is missing "entries".`);
        } else {
          b.entries.forEach((e, i) => {
            if (!Number.isInteger(e.s) || e.s < 0 || e.s >= suspects.length) {
              err(`Dictionary block "${b.id}" (page ${p.pageNumber}) entry ${i} has out-of-range suspect index ${e.s}.`);
            }
            if (!Array.isArray(e.senses) || e.senses.length === 0) {
              err(`Dictionary block "${b.id}" (page ${p.pageNumber}) entry ${i} has no senses.`);
            }
          });
        }
      }

      for (const r of b.runs || []) {
        if (r.type !== 'suspect-ref') continue;
        if (!r.suspectId) err(`suspect-ref run in block "${b.id}" is missing suspectId.`);
        else if (!suspectIds.has(r.suspectId)) {
          err(`suspect-ref run in block "${b.id}" references unknown suspectId "${r.suspectId}".`);
        }
        if (!r.occurrenceId) {
          err(`suspect-ref run in block "${b.id}" is missing occurrenceId.`);
        } else if (occurrenceIds.has(r.occurrenceId)) {
          err(`Duplicate occurrenceId "${r.occurrenceId}".`);
        } else {
          occurrenceIds.add(r.occurrenceId);
        }
      }
    }
  }

  // --- clue references ---
  for (const cl of clues) {
    const a = cl.affects || {};
    for (const sid of a.suspectIds || []) {
      if (!suspectIds.has(sid)) err(`Clue "${cl.id}" affects unknown suspectId "${sid}".`);
    }
    for (const cid of a.chapterIds || []) {
      if (!chapterIds.has(cid)) err(`Clue "${cl.id}" affects unknown chapterId "${cid}".`);
    }
  }

  // --- answer key ---
  if (book.answerKey && !suspectIds.has(book.answerKey.killerSuspectId)) {
    err(`answerKey.killerSuspectId "${book.answerKey?.killerSuspectId}" is not a known suspect.`);
  }

  return { valid: errors.length === 0, errors };
}

function collectUnique(items, key, label, err) {
  const seen = new Set();
  for (const item of items) {
    const id = item?.[key];
    if (id === undefined) {
      err(`A ${label} is missing "${key}".`);
      continue;
    }
    if (seen.has(id)) err(`Duplicate ${label} ${key}: "${id}".`);
    seen.add(id);
  }
  return seen;
}
