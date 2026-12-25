import { Toggle } from "@bmc/ui/components/toggle";
import { cn } from "@bmc/ui/lib/utils";
import type {
  KeyboardEvent,
  MouseEvent,
  PointerEvent,
  ReactNode,
  Ref,
} from "react";

import type { CellLines } from "./cell-lines";
import { cellLinesClass } from "./cell-lines";
import type { Point } from "./use-drag-paint";

export interface CellHandlers {
  onClick: (point: Point, event: MouseEvent) => void;
  onKeyDown: (point: Point, event: KeyboardEvent) => void;
  onPointerDown: (point: Point, event: PointerEvent) => void;
  onPointerEnter: (point: Point) => void;
}

export const GridCell = ({
  blockTime,
  focusable,
  free,
  handlers,
  joinsAbove = false,
  label,
  lines,
  point,
  ref,
  tint,
  unavailable = false,
}: {
  // The times of the block that starts here, drawn over the cell.
  blockTime?: ReactNode;
  focusable: boolean;
  free: boolean;
  handlers: CellHandlers;
  // Part of the same block as the cell above, so the line between them softens.
  joinsAbove?: boolean;
  label: string;
  // Where these pan sideways, a swipe on a phone scrolls the days instead of painting.
  lines: CellLines;
  point: Point;
  ref: Ref<HTMLButtonElement>;
  // The resting fill of a cell that can be picked.
  tint?: string;
  // Not on offer: still reachable by the arrow keys, but never pressed.
  unavailable?: boolean;
}) => {
  const handleClick = (event: MouseEvent) => {
    handlers.onClick(point, event);
  };
  const handleKeyDown = (event: KeyboardEvent) => {
    handlers.onKeyDown(point, event);
  };
  const handlePointerDown = (event: PointerEvent) => {
    handlers.onPointerDown(point, event);
  };
  const handlePointerEnter = () => {
    handlers.onPointerEnter(point);
  };

  return (
    <td
      className={cn(
        cellLinesClass(lines),
        "p-0",
        // The fill runs under the softened lines, which would otherwise show the white page.
        blockTime && "border-t-primary bg-primary",
        joinsAbove && "border-t-primary-foreground/25 bg-primary"
      )}
    >
      {blockTime}
      <Toggle
        aria-disabled={unavailable || undefined}
        aria-label={label}
        className={cn(
          "aria-pressed:bg-primary aria-pressed:hover:bg-primary aria-disabled:bg-foreground/10 aria-disabled:hover:bg-foreground/10 flex h-6 w-full min-w-0 touch-none rounded-none px-0 transition-none focus-visible:relative focus-visible:z-10 aria-disabled:cursor-not-allowed pointer-coarse:h-9",
          // The margins keep a focused cell clear of the pinned headings and the save bar.
          lines.pansSideways &&
            "max-sm:touch-pan-x max-sm:scroll-mt-48 max-sm:scroll-mb-20",
          tint
        )}
        data-col={point.col}
        data-row={point.row}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        onPointerDown={handlePointerDown}
        onPointerEnter={handlePointerEnter}
        pressed={free}
        ref={ref}
        tabIndex={focusable ? 0 : -1}
      />
    </td>
  );
};
