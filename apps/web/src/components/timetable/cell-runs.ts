export interface CellRun {
  // The rows the run covers, its last one included.
  firstRow: number;
  // Whether this cell is the top of its run.
  isFirst: boolean;
  lastRow: number;
}

// For each cell down a day, the unbroken run of marked cells it is in, if it is marked.
export const cellRuns = (marked: boolean[]): (CellRun | undefined)[] => {
  const runs: (CellRun | undefined)[] = [];
  let firstRow = 0;

  while (firstRow < marked.length) {
    if (!marked[firstRow]) {
      runs.push(undefined);
      firstRow += 1;
      continue;
    }

    const gap = marked.indexOf(false, firstRow);
    const end = gap === -1 ? marked.length : gap;

    for (let row = firstRow; row < end; row += 1) {
      runs.push({ firstRow, isFirst: row === firstRow, lastRow: end - 1 });
    }

    firstRow = end;
  }

  return runs;
};
