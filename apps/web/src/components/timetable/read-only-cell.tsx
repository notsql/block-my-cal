import { cn } from "@bmc/ui/lib/utils";

import { BlockTime } from "./block-time";
import type { CellLines } from "./cell-lines";
import { cellLinesClass } from "./cell-lines";
import type { CellRun } from "./cell-runs";

// A cell that looks like the editor's, but takes no clicks, drags or keys.
export const ReadOnlyCell = ({
  label,
  lines,
  run,
  time,
}: {
  label: string;
  lines: CellLines;
  // The block it is in, if it is free.
  run: CellRun | undefined;
  // The block's times, unless it is too short for them.
  time: string | null;
}) => (
  <td
    aria-label={`${label}, ${run === undefined ? "not free" : "free"}`}
    className={cn(
      cellLinesClass(lines),
      "p-0",
      run !== undefined && "bg-primary",
      run?.isFirst === true && "border-t-primary",
      run?.isFirst === false && "border-t-primary-foreground/25"
    )}
  >
    {run?.isFirst && time !== null ? (
      <BlockTime oneCell={run.firstRow === run.lastRow} time={time} />
    ) : null}
    <div className="h-grid-cell" />
  </td>
);
