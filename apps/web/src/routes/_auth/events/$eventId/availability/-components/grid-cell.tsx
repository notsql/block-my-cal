import { Toggle } from "@bmc/ui/components/toggle";
import { cn } from "@bmc/ui/lib/utils";
import type { KeyboardEvent, MouseEvent, PointerEvent, Ref } from "react";

import type { Point } from "./use-drag-paint";

export interface CellHandlers {
  onClick: (point: Point, event: MouseEvent) => void;
  onKeyDown: (point: Point, event: KeyboardEvent) => void;
  onPointerDown: (point: Point, event: PointerEvent) => void;
  onPointerEnter: (point: Point) => void;
}

export const GridCell = ({
  focusable,
  free,
  handlers,
  label,
  lastCol,
  lastRow,
  onHour,
  point,
  ref,
}: {
  focusable: boolean;
  free: boolean;
  handlers: CellHandlers;
  label: string;
  lastCol: boolean;
  lastRow: boolean;
  onHour: boolean;
  point: Point;
  ref: Ref<HTMLButtonElement>;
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
        lastCol && "border-r-grid-line border-r",
        lastRow && "border-b"
      )}
    >
      <Toggle
        aria-label={label}
        className="aria-pressed:bg-primary aria-pressed:hover:bg-primary/85 flex h-6 w-full min-w-0 rounded-none px-0 transition-none focus-visible:relative focus-visible:z-10"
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
