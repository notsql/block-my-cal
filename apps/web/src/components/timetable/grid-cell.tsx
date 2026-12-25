import { Toggle } from "@bmc/ui/components/toggle";
import { cn } from "@bmc/ui/lib/utils";
import type {
  KeyboardEvent,
  MouseEvent,
  PointerEvent,
  ReactNode,
  Ref,
} from "react";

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
  lastCol,
  lastRow,
  onHour,
  pansSideways = false,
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
  lastCol: boolean;
  lastRow: boolean;
  onHour: boolean;
  // On a phone, a sideways swipe scrolls the days instead of painting.
  pansSideways?: boolean;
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
        "border-l-grid-line border-t border-l p-0",
        onHour ? "border-t-border" : "border-t-grid-line",
        // The fill runs under the softened lines, which would otherwise show the white page.
        blockTime && "border-t-primary bg-primary",
        joinsAbove && "border-t-primary-foreground/25 bg-primary",
        // From sm up the box around the grid draws its outer edges.
        lastCol && "max-sm:border-r-grid-line max-sm:border-r",
        lastRow && "max-sm:border-b",
        // The last day has no room to its right, so it never comes to rest on the left.
        pansSideways && !lastCol && "max-sm:snap-start"
      )}
    >
      {blockTime}
      <Toggle
        aria-disabled={unavailable || undefined}
        aria-label={label}
        className={cn(
          "aria-pressed:bg-primary aria-pressed:hover:bg-primary aria-disabled:bg-foreground/10 aria-disabled:hover:bg-foreground/10 flex h-6 w-full min-w-0 touch-none rounded-none px-0 transition-none focus-visible:relative focus-visible:z-10 aria-disabled:cursor-not-allowed pointer-coarse:h-9",
          // The margins keep a focused cell clear of the pinned headings and the save bar.
          pansSideways &&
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
