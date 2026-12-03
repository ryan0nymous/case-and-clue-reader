/**
 * Dev-server half of the live text editor (src/modules/text-editor). Never part of a build:
 * vite.config.js registers it with apply: 'serve', so `vite build` never sees it.
 *
 * A title opts in by having pipelines/<bookId>/text_edits.json:
 *   { "export": "04_export_book.py", "edits": { "<edit key>": "<text>" } }
 * Saving merges the new edits into that file (the previous version goes to
 * data/edit-backups/<bookId>/), then runs the title's export script so the book.json is
 * rebuilt with the author's wording. The export script decides what each key means.
 *
 *   GET  /__text-edit/status?book=<id>   -> { enabled }
 *   POST /__text-edit/save  {book, edits} -> { ok, log } or { error }
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function editsFile(book) {
  if (!/^[a-z0-9-]+$/.test(book || '')) return null;
  const file = path.join(ROOT, 'pipelines', book, 'text_edits.json');
  return fs.existsSync(file) ? file : null;
}

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      try {
        resolve(JSON.parse(raw));
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

function runExport(script) {
  return new Promise((resolve) => {
    execFile('python', ['-I', script], { cwd: ROOT, timeout: 120000 }, (err, stdout, stderr) => {
      resolve({ ok: !err, log: `${stdout}${stderr}`.trim() });
    });
  });
}

async function save(req, res) {
  let body;
  try {
    body = await readBody(req);
  } catch {
    return send(res, 400, { error: 'The request was not valid JSON.' });
  }
  const file = editsFile(body.book);
  if (!file) return send(res, 404, { error: "This title isn't set up for live editing." });
  if (!body.edits || typeof body.edits !== 'object') return send(res, 400, { error: 'No edits sent.' });

  const current = JSON.parse(fs.readFileSync(file, 'utf8'));
  const backups = path.join(ROOT, 'data', 'edit-backups', body.book);
  fs.mkdirSync(backups, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  fs.copyFileSync(file, path.join(backups, `text_edits-${stamp}.json`));

  current.edits = { ...(current.edits || {}) };
  for (const [key, text] of Object.entries(body.edits)) {
    if (typeof text === 'string') current.edits[key] = text;
  }
  fs.writeFileSync(file, `${JSON.stringify(current, null, 2)}\n`, 'utf8');

  const script = path.join(path.dirname(file), current.export || 'export_book.py');
  const result = await runExport(script);
  if (!result.ok) return send(res, 500, { error: 'The book rebuild failed.', log: result.log });
  return send(res, 200, { ok: true, log: result.log });
}

export function textEditorServer() {
  return {
    name: 'text-editor-server',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__text-edit/status', (req, res) => {
        const book = new URL(req.url, 'http://x').searchParams.get('book');
        send(res, 200, { enabled: Boolean(editsFile(book)) });
      });
      server.middlewares.use('/__text-edit/save', (req, res) => {
        if (req.method !== 'POST') return send(res, 405, { error: 'Use POST.' });
        save(req, res).catch((e) => send(res, 500, { error: String(e && e.message) }));
      });
    },
  };
}
