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
  onPointerMove: (event: PointerEvent) => void;
}

export const GridCell = ({
  blockTime,
  endHandle,
  focusable,
  free,
  handlers,
  isPainting = false,
  joinsAbove = false,
  label,
  lines,
  point,
  ref,
  startHandle,
  tint,
  unavailable = false,
}: {
  // The times of the block that starts here, drawn over the cell.
  blockTime?: ReactNode;
  // What drags the end of the block that ends here.
  endHandle?: ReactNode;
  focusable: boolean;
  free: boolean;
  handlers: CellHandlers;
  // Being dragged out: a paler fill, which sets to solid once let go.
  isPainting?: boolean;
  // Part of the same block as the cell above, so there is no line between them.
  joinsAbove?: boolean;
  label: string;
  lines: CellLines;
  point: Point;
  ref: Ref<HTMLButtonElement>;
  // What drags the start of the block that starts here.
  startHandle?: ReactNode;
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
        // One solid block, whatever cells it covers.
        (blockTime || joinsAbove) &&
          (isPainting
            ? "border-t-painting max-sm:border-t-painting bg-painting"
            : "border-t-primary max-sm:border-t-primary bg-primary transition-colors duration-300")
      )}
    >
      {blockTime}
      {startHandle}
      <Toggle
        aria-disabled={unavailable || undefined}
        aria-label={label}
        className={cn(
          "aria-pressed:bg-primary aria-pressed:hover:bg-primary aria-disabled:bg-foreground/10 aria-disabled:hover:bg-foreground/10 h-grid-cell flex w-full min-w-0 touch-manipulation rounded-none px-0 transition-none focus-visible:relative focus-visible:z-10 aria-disabled:cursor-not-allowed",
          free && !isPainting && "transition-colors duration-300",
          isPainting &&
            "aria-pressed:bg-painting aria-pressed:hover:bg-painting",
          // The fill runs on over the line a phone leaves out, or a gap would show there.
          lines.betweenHours &&
            "max-sm:relative max-sm:before:absolute max-sm:before:inset-x-0 max-sm:before:-top-px max-sm:before:h-px max-sm:before:bg-inherit",
          // The margins keep a focused cell clear of the pinned headings and the save bar.
          lines.pansSideways && "max-sm:scroll-mt-48 max-sm:scroll-mb-20",
          tint
        )}
        data-col={point.col}
        data-row={point.row}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        onPointerDown={handlePointerDown}
        onPointerEnter={handlePointerEnter}
        onPointerMove={handlers.onPointerMove}
        pressed={free}
        ref={ref}
        tabIndex={focusable ? 0 : -1}
      />
      {endHandle}
    </td>
  );
};
