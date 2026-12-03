/**
 * Build ONE title as a single self-contained .html file — all JS, CSS, and the book
 * JSON inlined — so a buyer can download it and open it straight from disk (file://),
 * fully offline, no server. This is the Etsy-style deliverable.
 *
 *   node scripts/build-single-file.mjs <title-id>
 *   npm run build:single -- <title-id>
 *
 * Needs public/content/<title-id>.book.json. Output: dist/<title-id>.html.
 *
 * How it works: a normal Vite build (forced to a single JS chunk), then we inline the
 * emitted <link rel=stylesheet> and <script src> into the HTML, inject the book as a
 * `window.__BOOK__` global (loadBook reads it instead of fetching), and drop the PWA
 * icon/manifest links that a lone file can't resolve.
 */
import { readFile, writeFile, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { build } from 'vite';

async function main() {
  const titleId = process.argv[2];
  if (!titleId) {
    console.error('Usage: node scripts/build-single-file.mjs <title-id>');
    process.exit(1);
  }

  const bookPath = `public/content/${titleId}.book.json`;
  let bookJson;
  try {
    bookJson = await readFile(bookPath, 'utf-8');
    JSON.parse(bookJson); // fail early if it isn't valid JSON
  } catch (err) {
    console.error(`Can't read a valid book at ${bookPath}: ${err.message}`);
    process.exit(1);
  }

  const tmp = `dist/.singlefile-${titleId}`;
  await build({
    base: './',
    define: {
      'import.meta.env.VITE_BOOK_PATH': JSON.stringify(`/content/${titleId}.book.json`),
    },
    build: {
      outDir: tmp,
      emptyOutDir: true,
      // Force one JS chunk so there are no inter-module URL imports left to inline.
      rollupOptions: { output: { inlineDynamicImports: true } },
    },
  });

  let html = await readFile(join(tmp, 'index.html'), 'utf-8');

  // NOTE: every replacement below uses a FUNCTION, not a string. A string replacement
  // would interpret "$&", "$'", "$`" etc. — and minified JS / book text contain "$" —
  // which silently splices HTML fragments into the asset. Function replacements insert
  // the value verbatim.

  // Inline stylesheets: <link rel="stylesheet" ... href="...css"> -> <style>…</style>
  for (const m of [...html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*>/g)]) {
    const href = (m[0].match(/href="([^"]+)"/) || [])[1];
    // External stylesheets (Google Fonts) stay linked; only local CSS is inlined.
    if (!href || /^https?:/i.test(href)) continue;
    const css = await readFile(join(tmp, href.replace(/^\//, '')), 'utf-8');
    html = html.replace(m[0], () => `<style>${css}</style>`);
  }

  // Inline the module script: <script type="module" src="...js"></script>
  for (const m of [...html.matchAll(/<script\b[^>]*type="module"[^>]*><\/script>/g)]) {
    const src = (m[0].match(/src="([^"]+)"/) || [])[1];
    if (!src) continue;
    let js = await readFile(join(tmp, src.replace(/^\//, '')), 'utf-8');
    // Defensive: a raw "</script>" inside the bundle would close this inline script
    // early. Escaping "</script" is safe (it can only occur inside a JS string/regex,
    // where the backslash is inert) and leaves already-escaped "<\/script" untouched.
    js = js.replace(/<\/script/gi, '<\\/script');
    html = html.replace(m[0], () => `<script type="module">${js}</script>`);
  }

  // Drop links a standalone file can't resolve (PWA manifest, app icons, favicon).
  html = html.replace(/<link\b[^>]*rel="manifest"[^>]*>\s*/g, '');
  html = html.replace(/<link\b[^>]*rel="apple-touch-icon"[^>]*>\s*/g, '');
  html = html.replace(/<link\b[^>]*rel="icon"[^>]*>\s*/g, '');

  // Set the <title> to the book's own title (falls back to titleId if absent).
  const bookTitle = JSON.parse(bookJson).title || titleId;
  html = html.replace(/<title>[^<]*<\/title>/, () => `<title>${bookTitle}</title>`);

  // Inject the book as a global BEFORE the (deferred) module script runs. Escape "<"
  // so nothing in the JSON can break out of the <script> element.
  const bookScript = `<script>window.__BOOK__=${bookJson.replace(/</g, '\\u003c')};</script>`;
  html = html.replace('</head>', () => `${bookScript}\n  </head>`);

  // Use the book's display title as the filename so it reads nicely in a buyer's
  // Downloads folder ("The Case and The Clue.html", not "the-case-and-the-clue.html").
  const outFile = `dist/${bookTitle}.html`;
  await writeFile(outFile, html, 'utf-8');
  await rm(tmp, { recursive: true, force: true });

  const kb = ((await stat(outFile)).size / 1024).toFixed(0);
  console.log(`\nSingle file -> ${outFile}  (${kb} KB, fully self-contained)`);
}

main();
