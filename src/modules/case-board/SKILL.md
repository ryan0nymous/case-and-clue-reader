# Module: case-board — BUILT (first used by Lost for Words)

**Status:** built and browser-tested 2026-10-30 (headless, phone size): add words (duplicate
check), letter count + region filled in, traces added and removed, rule out / bring back, ten
slots filled in order, note revealed with its gaps, "Check my answer" opens Solve pre-filled and
solves, and the whole board survives a reload. **On-device iOS test still pending.**

## Responsibility

A record-keeping board for titles whose answer is several words in order. The reader:

1. types each missing word they find (letter count and region fill in automatically);
2. tags it with the traces they found (`Top`, `See · R`, `Caps · L`);
3. rules words out themselves;
4. places words into numbered answer slots (Word 1 = the first card in the case file);
5. optionally reveals the note with its gaps, which wraps the same slots in the sentence;
6. taps "Send to Solve", which opens Solve with the slots pre-filled.

**Design law (CLAUDE.md):** it never applies a Fact, matches a card, counts traces for the
reader, or says whether a word is right. Letter count and region were author-approved as pure
bookkeeping (2026-10-30). Anything that does deduction stays out.

## Wiring

- Gated by `features.caseBoard` plus a top-level `book.caseBoard`:
  `{ slots, total, revealText, note: ["text", {slot: 0}, " ", {slot: 3, suffix: "s"}, ...] }`.
  The exporter asserts that filling the gaps with the answer gives back the note exactly.
- `BookReader` shows a **BOARD** header button (Lost for Words turns `features.exclusions` off,
  so BOARD takes EXCLUDE's place), renders `CaseBoardPanel`, and passes the slots to
  `SolveScreen` as `initialGuess`.
- State (`useCaseBoard`) is saved inside the notebook record (`notebook.caseBoard`), so it
  persists, restores and resets with the reader's other progress. Reset counts board words.
- The drawer reuses the notebook shell (`notebook-*` classes in notes.css); `case-board.css`
  styles only its contents. Flat CSS, plain positioned element, no `<dialog>` (Safari 16 floor).
