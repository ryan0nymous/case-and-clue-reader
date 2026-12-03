# Module: text-editor — BUILT (dev server only)

**Status:** built and browser-verified 2026-10-29 on Lost for Words: story, How to Play
(including bold-lead lines), Clues page cards and Laws (the Clues drawer follows), drawer
briefing, solve-screen intro, wrong-answer text, win heading, afterword paragraphs and
signature. A production build contains none of it (checked by grepping the bundle).

Modelled on the author's Impeccable Path editor (`scripts/edit_server.py` + `editor.js` in that
project): click text, type, Save; the source file stays the source of truth; backups kept.

## Responsibility

Let the author rewrite a title's own wording in place, in the real reader, then save it back
to the title's pipeline so every later rebuild keeps it. Never ships: the reader only mounts
it when `import.meta.env.DEV`, and the save endpoint is a Vite plugin with `apply: 'serve'`.

Not editable on purpose: dictionary entries / suspect grids (reference text and puzzle data),
input placeholders, chapter titles, and branching-path endings.

## How a title opts in

Create `pipelines/<bookId>/text_edits.json`:

```json
{ "export": "04_export_book.py", "edits": {} }
```

and have that export script apply `edits` last (see `apply_text_edits` in
`pipelines/lost-for-words/04_export_book.py`). Without the file the editor stays hidden,
so every other title's dev server is unchanged.

## Edit keys (what the reader sends)

| Key | Text |
| --- | --- |
| `<blockId>` | a block's `text` (heading, subtitle, author, paragraph, epigraph, clue-callout) |
| `<blockId>.<n>` | run `n` of a block with `runs` (text / strong / emphasis runs only) |
| `clueBriefing.intro` | the Clues drawer's briefing |
| `answerKey.<field>` | guessIntro, wrongGuessText, victoryHeading, victorySub, signature |
| `answerKey.afterword.<n>` | paragraph `n` of the afterword (empty removes it) |

The export script owns what a key means, so it can keep derived copies in step (Lost for
Words rebuilds the drawer's cards and Laws from the Clues page edits).

## Flow

1. `TextEditorProvider` (in `App.jsx`, dev only) asks `GET /__text-edit/status?book=<id>`.
2. `editable(ed, key, text)` turns text into a contentEditable span; unsaved edits live in
   `pending` and in localStorage (`text-editor-draft:<id>`), so a reload loses nothing.
3. Save / Ctrl+S → `POST /__text-edit/save` (`scripts/text-editor-server.mjs`): back up
   the edits file to `data/edit-backups/<id>/`, merge, run the export with `python -I`.
4. The app reloads the book.json in place (same id: marks, page and undo history stay).

Keys: Enter or Esc finishes a line, Ctrl+S saves, Alt+E toggles editing/reading. Typing
keys don't reach the reader, so arrows and Ctrl+Z act on the text. The bar warns (doesn't
block) on em dashes, semicolons, ellipses and exclamation marks, per the author's prose
rules, and shows any WARNING lines the export prints.

**Spaces at run joins (fixed 2026-10-31):** the editor collapses repeated spaces but never trims.
A paragraph with a bold lead-in or small capitals is edited run by run, and the space at each
join belongs to one run; trimming had glued "The goal.Forty" and "See LOCKET" together.
