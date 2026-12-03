/**
 * Build a standalone app for ONE title.
 *
 *   node scripts/build-title.mjs <title-id>
 *   npm run build:title -- <title-id>
 *
 * <title-id> must match a book.json in public/content as `<title-id>.book.json`
 * (e.g. `the-fairground-thief` -> public/content/the-fairground-thief.book.json).
 * The output goes to dist/<title-id>/ so titles don't overwrite each other.
 *
 * The book path is injected at build time via Vite `define`, so App.jsx's
 * `import.meta.env.VITE_BOOK_PATH` is replaced literally — no shell env vars, works
 * the same on every OS. Everything else about the title (which controls/mechanics
 * appear) comes from that book.json's `features` block, not from code.
 */
import { readdir, rm, stat, readFile, writeFile } from 'node:fs/promises';
import { build } from 'vite';

async function main() {
  const titleId = process.argv[2];
  if (!titleId) {
    console.error('Usage: node scripts/build-title.mjs <title-id>');
    console.error('  e.g. node scripts/build-title.mjs the-fairground-thief');
    process.exit(1);
  }

  const bookPath = `/content/${titleId}.book.json`;
  const outDir = `dist/${titleId}`;

  await build({
    define: {
      'import.meta.env.VITE_BOOK_PATH': JSON.stringify(bookPath),
    },
    build: {
      outDir,
      emptyOutDir: true,
    },
  });

  // Vite copies ALL of public/content into the build. For an individually-sold title
  // that would leak every other title's book.json (and the catalog). Keep only this
  // title's own files: its book.json AND its sibling asset directory `<titleId>/`
  // (icon titles fetch per-page atlases from /content/<titleId>/pNNN.webp). Pruning
  // that directory would ship a book.json pointing at atlases that no longer exist.
  const contentDir = `${outDir}/content`;
  const bookFile = `${titleId}.book.json`;
  const keep = new Set([bookFile, titleId]);
  try {
    const files = await readdir(contentDir);
    const pruned = [];
    for (const f of files) {
      if (!keep.has(f)) {
        await rm(`${contentDir}/${f}`, { recursive: true, force: true });
        pruned.push(f);
      }
    }
    // Make sure the title's own book actually shipped.
    await stat(`${contentDir}/${bookFile}`);
    if (pruned.length) console.log(`Pruned other content: ${pruned.join(', ')}`);
  } catch (err) {
    console.error(
      `\nWARNING: could not confirm ${contentDir}/${bookFile} exists. ` +
        `Does public/content/${bookFile} exist?`
    );
    console.error(String(err.message || err));
    process.exit(1);
  }

  // White-label the shipped shell from the book's own name, so a client title never ships
  // the default "Case & Clue Reader" in the browser tab or the home-screen/PWA name. The
  // runtime also sets document.title (App.jsx), but the static <title> + manifest are read
  // before JS runs, so patch them here. `meta.brand` overrides; else the book's title.
  try {
    const bk = JSON.parse(await readFile(`${contentDir}/${bookFile}`, 'utf8'));
    const brand = (bk.meta && bk.meta.brand) || bk.title;
    if (brand) {
      const esc = (s) =>
        String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
      const idxPath = `${outDir}/index.html`;
      let html = await readFile(idxPath, 'utf8');
      html = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(brand)}</title>`);
      html = html.replace(
        /(<meta name="apple-mobile-web-app-title" content=")[^"]*(")/,
        `$1${esc(brand)}$2`
      );
      await writeFile(idxPath, html);
      // Manifest is optional (not every deploy ships it) — patch it if present.
      try {
        const manPath = `${outDir}/manifest.webmanifest`;
        const man = JSON.parse(await readFile(manPath, 'utf8'));
        man.name = brand;
        man.short_name = brand.length > 24 ? brand.slice(0, 24) : brand;
        await writeFile(manPath, JSON.stringify(man, null, 2));
      } catch {
        /* no manifest in output — fine */
      }
      console.log(`White-labeled shell -> "${brand}"`);
    }
  } catch (err) {
    console.error(`WARNING: could not white-label the shell: ${err.message}`);
  }

  console.log(`\nBuilt "${titleId}" (book: ${bookPath}) -> ${outDir}/`);
}

main();
