export interface CellRun {
  // The rows the run covers, its last one included.
  firstRow: number;
  // Whether this cell is the top of its run.
  isFirst: boolean;
  lastRow: number;
}

// For each cell down a day, the unbroken run of marked cells it is in, if it is marked. Two that
// adjoin may be apart all the same, when what was marked in them is.
export const cellRuns = (
  marked: boolean[],
  joinsAbove?: boolean[]
): (CellRun | undefined)[] => {
  const runs: (CellRun | undefined)[] = [];
  let firstRow = 0;

  while (firstRow < marked.length) {
    if (!marked[firstRow]) {
      runs.push(undefined);
      firstRow += 1;
      continue;
    }

    let end = firstRow + 1;

    while (marked[end] && joinsAbove?.[end] !== false) {
      end += 1;
    }

    for (let row = firstRow; row < end; row += 1) {
      runs.push({ firstRow, isFirst: row === firstRow, lastRow: end - 1 });
    }

    firstRow = end;
  }

  return runs;
};
