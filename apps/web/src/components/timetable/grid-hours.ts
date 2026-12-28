import type { CSSProperties } from "react";

const MINUTES_PER_HOUR = 60;
// As many hours as a calendar shows at once; any more scroll.
const HOURS_ON_SCREEN = 12;

type GridHours = CSSProperties &
  Record<"--cell-hours" | "--grid-hours" | "--grid-total-hours", number>;

// What the grid-cell and grid-foot heights in globals.css work from.
export const gridHours = (cell: number, rowCount: number): GridHours => {
  const cellHours = cell / MINUTES_PER_HOUR;
  const totalHours = cellHours * Math.max(rowCount, 1);

  return {
    "--cell-hours": cellHours,
    "--grid-hours": Math.min(totalHours, HOURS_ON_SCREEN),
    "--grid-total-hours": totalHours,
  };
};
