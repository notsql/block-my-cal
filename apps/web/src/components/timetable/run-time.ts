import type { Format } from "@/lib/format";

import type { CellRun } from "./cell-runs";

const MIN_TIMED_CELL = 30;

// A block's times, "09:00 – 10:00"; null when it is too short to hold any text.
export const runTime = (
  run: CellRun,
  {
    cell,
    formatTime,
    rows,
  }: { cell: number; formatTime: Format["formatTime"]; rows: number[] }
): string | null => {
  const startsAt = rows[run.firstRow];
  const lastStartsAt = rows[run.lastRow];

  if (startsAt === undefined || lastStartsAt === undefined) {
    return null;
  }

  if (run.firstRow === run.lastRow && cell < MIN_TIMED_CELL) {
    return null;
  }

  return `${formatTime(startsAt)} – ${formatTime(lastStartsAt + cell)}`;
};
