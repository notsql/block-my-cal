import { useState } from "react";

import type { CellRun } from "./cell-runs";
import type { Range } from "./ranges";
import type { Point } from "./use-drag-paint";

export interface Block {
  col: number;
  run: CellRun;
}

const pointStarting = (spans: Range[][], start: number): Point | null => {
  for (const [col, daySpans] of spans.entries()) {
    const row = daySpans.findIndex(
      ({ startsAt }) => startsAt.getTime() === start
    );

    if (row !== -1) {
      return { col, row };
    }
  }

  return null;
};

// The one marked block a finger has chosen, known by when one of its cells starts. It is let go
// for good once that cell is not marked or not shown.
export const useSelectedBlock = (
  spans: Range[][],
  runs: (CellRun | undefined)[][]
) => {
  const [start, setStart] = useState<number | null>(null);
  const point = start === null ? null : pointStarting(spans, start);
  const run = point === null ? undefined : runs[point.col]?.[point.row];

  if (start !== null && run === undefined) {
    setStart(null);
  }

  const selected: Block | null =
    point === null || run === undefined ? null : { col: point.col, run };

  return {
    deselect: () => setStart(null),
    select: ({ col, row }: Point) =>
      setStart(spans[col]?.[row]?.startsAt.getTime() ?? null),
    selected,
  };
};
