/**
 * Prepare the Netlify deploy folder for the free DEMO single-file build.
 * Copies dist/The Case and The Clue.html -> dist/deploy-demo/index.html
 *
 * Netlify deploy prep for the free demo title; see the comments below for the
 * full reasoning on why this copies ONLY the one file (never the whole dist/, and never
 * the service worker: a cache-first SW pinning a visitor to their first-visit build
 * forever, invisibly, is the failure mode this avoids). This is a separate script rather
 * than a parameterized one on purpose: copy it per title rather than
 * reusing another title's verbatim, so each title's prep step stays
 * independently readable and editable without a shared abstraction to break.
 *
 * NOTE: this title ships with NO password gate (it is the free sampler), so unlike the
 * paid titles there is no SITE_PASSWORD to set and no redeploy-after-setting-it dance.
 * The edge function fails open when the variable is unset, which is exactly what we want
 * here. Do not set SITE_PASSWORD on this site.
 */
import { mkdir, copyFile, stat, readdir } from 'node:fs/promises';

const DIR = 'dist/deploy-demo';

/*
 * build-single-file.mjs names the output after the book's display title, and that file is
 * routinely renamed by hand before sharing. So resolve the source by pattern rather than
 * hardcoding it, and report loudly if the answer is ambiguous — publishing a stale build
 * because the name drifted would be silent and expensive.
 */
const candidates = (await readdir('dist'))
  .filter((f) => /case\s*and\s*the\s*clue/i.test(f) && f.toLowerCase().endsWith('.html'));

if (candidates.length === 0) {
  throw new Error('No "The Case and The Clue" .html in dist/ — run: node scripts/build-single-file.mjs the-case-and-the-clue');
}

const withTimes = await Promise.all(
  candidates.map(async (f) => ({ f, ...(await stat(`dist/${f}`)) })),
);
withTimes.sort((a, b) => b.mtimeMs - a.mtimeMs);
const [chosen, ...rest] = withTimes;

if (rest.length) {
  console.warn(`NOTE: ${withTimes.length} candidate builds in dist/; using the newest.`);
  for (const r of withTimes) {
    console.warn(`   ${r === chosen ? '->' : '  '} ${r.f}  (${Math.round(r.size / 1024)} KB, ${new Date(r.mtimeMs).toISOString()})`);
  }
}

await mkdir(DIR, { recursive: true });
await copyFile(`dist/${chosen.f}`, `${DIR}/index.html`);
console.log(`Prepared ${DIR}/index.html from "${chosen.f}"`);
console.log(`  ${Math.round(chosen.size / 1024)} KB, one file only (no service worker)`);
