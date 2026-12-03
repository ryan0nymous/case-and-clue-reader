#!/usr/bin/env node
/* CLI wrapper around content-schema's validator.
 * Usage: node scripts/validate-book.mjs [path/to/book.json]
 * Defaults to public/content/the-case-and-the-clue.book.json. Exit code 1 on invalid/missing. */
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { validateBook } from '../src/modules/content-schema/validateBook.js';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const target = process.argv[2] || join(root, 'public', 'content', 'the-case-and-the-clue.book.json');

let raw;
try {
  raw = await readFile(target, 'utf8');
} catch {
  console.error(`✗ Could not read book file: ${target}`);
  process.exit(1);
}

let doc;
try {
  doc = JSON.parse(raw);
} catch (e) {
  console.error(`✗ ${target} is not valid JSON: ${e.message}`);
  process.exit(1);
}

const { valid, errors } = validateBook(doc);
if (valid) {
  console.log(`✓ ${target} is a valid book (${doc.pages.length} pages, ${doc.suspects.length} suspects).`);
  process.exit(0);
}
console.error(`✗ ${target} failed validation:`);
for (const e of errors) console.error(`  - ${e}`);
process.exit(1);
