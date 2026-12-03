import { useCallback, useMemo, useState } from 'react';

/**
 * Arm-then-tap answering, for titles where the answer is a PLACE rather than a
 * name (book.answerKey.answerCell). A picture-icon book has no roster to type
 * from — every cell is an icon — so the reader nominates the cell itself.
 *
 * THE WHOLE POINT IS THAT IT CANNOT MISFIRE. Tapping is the game: it is how every
 * mark is made, thousands of times a session. So nominating is not a gesture
 * layered on top of tapping — it is a one-shot mode:
 *
 *   idle -> (press Solve) -> armed -> (one tap) -> confirming -> result -> idle
 *
 * Three properties keep it out of the way. It is only ever entered by a deliberate
 * button press. It self-cancels after exactly one tap. And while armed, marking is
 * off — BookReader swaps `applyTool` for `nominate` in the renderRun, so a tap is
 * never ambiguous about what it will do rather than being disambiguated after the
 * fact.
 *
 * The confirmation step is not just a safety rail: a 10-column grid lands at
 * ~36-60px per cell, under Apple's 44px target, and there is nowhere to expand a
 * hit area into because every neighbour is another live cell. Accuracy only truly
 * matters for this one interaction, so it gets a sheet showing the icon enlarged
 * with its coordinates, and the reader confirms before the guess is spent.
 */
export function useSolveNomination({
  answerCell = null,
  answerSuspectId = null,
  accusedMap = null,
} = {}) {
  const [armed, setArmed] = useState(false);
  const [nominee, setNominee] = useState(null); // { page, row, col, occurrenceId, suspectId }
  const [result, setResult] = useState(null); // null | 'correct' | 'wrong'
  // On a correct branching guess, WHICH suspect was named (so the reader can look up the
  // account/true-killer it resolves to). Cleared whenever a new guess begins.
  const [correctSuspectId, setCorrectSuspectId] = useState(null);

  // Three match modes:
  //   answerCell      — the answer is a PLACE (icon title): match page/row/col.
  //   answerSuspectId — a single WHO (the branching finale: the true killer).
  //   accusedMap      — a SET of whos -> account ids (the branching ball pages): tapping
  //                     any accused solves THAT account. `accusedMap` can change per page.
  const enabled = !!(answerCell || answerSuspectId || accusedMap);

  const arm = useCallback(() => {
    setResult(null);
    setNominee(null);
    setCorrectSuspectId(null);
    setArmed(true);
  }, []);

  const cancel = useCallback(() => {
    setArmed(false);
    setNominee(null);
  }, []);

  // Reads the cell out of the occurrenceId rather than being handed coordinates,
  // because the tap arrives through the same renderRun seam a mark would, and that
  // only carries the id. Format is p{page}-r{row}-c{col}, 0-indexed.
  const nominate = useCallback((occurrenceId, suspectId) => {
    // Two grid encodings reach this seam:
    //   p{page}-r{row}-c{col}  — icon grid: the answer is a PLACE, so carry coordinates.
    //   p{page}-w{index}       — word/chip grid (e.g. Cinecide): the answer is a NAME, so
    //                            there are no meaningful row/col; carry the suspectId only.
    const rc = /^p(\d+)-r(\d+)-c(\d+)$/.exec(occurrenceId || '');
    const w = /^p(\d+)-w(\d+)$/.exec(occurrenceId || '');
    if (!rc && !w) return;
    setArmed(false); // one shot: disarm the moment a cell is taken
    setNominee({
      occurrenceId,
      suspectId, // for suspect-match (branching finale, word-grid titles)
      page: Number(rc ? rc[1] : w[1]),
      row: rc ? Number(rc[2]) + 1 : null, // reader-facing coordinates are 1-indexed,
      col: rc ? Number(rc[3]) + 1 : null, // matching the numbers printed in the book
    });
  }, []);

  const confirm = useCallback(() => {
    if (!nominee) return;
    let hit;
    if (accusedMap) hit = !!accusedMap[nominee.suspectId];
    else if (answerSuspectId) hit = nominee.suspectId === answerSuspectId;
    else
      hit =
        !!answerCell &&
        nominee.page === answerCell.page &&
        nominee.row === answerCell.row &&
        nominee.col === answerCell.col;
    setResult(hit ? 'correct' : 'wrong');
    if (hit) setCorrectSuspectId(nominee.suspectId);
    setNominee(null);
  }, [nominee, answerCell, answerSuspectId, accusedMap]);

  const dismiss = useCallback(() => setResult(null), []);

  return useMemo(
    () => ({
      enabled, armed, nominee, result, correctSuspectId,
      arm, cancel, nominate, confirm, dismiss,
    }),
    [enabled, armed, nominee, result, correctSuspectId, arm, cancel, nominate, confirm, dismiss]
  );
}
