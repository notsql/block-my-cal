import { TooltipTrigger } from "@bmc/ui/components/tooltip";
import { cn } from "@bmc/ui/lib/utils";
import type { PointerEvent } from "react";
import { useSyncExternalStore } from "react";

import type { CellLines } from "@/components/timetable/cell-lines";
import { cellLinesClass } from "@/components/timetable/cell-lines";

import type { ComparisonPerson } from "./comparison-person";
import { freeShade } from "./free-shade";
import type { TappedSlot, TappedSlotStore } from "./tapped-slot";
import { isSameSlot } from "./tapped-slot";

const whoIsFree = (names: string[], everyoneFree: boolean): string => {
  if (everyoneFree) {
    return "everyone free";
  }

  return names.length === 0 ? "nobody free" : `free: ${names.join(", ")}`;
};

// One cell of everyone's calendar, darker the more of the people compared are free.
export const EveryoneCell = ({
  everyoneFree,
  free,
  joinsAbove,
  level,
  lines,
  onClick,
  onHoverChange,
  onPointerDown,
  onPointerMove,
  slot,
  tappedSlot,
  time,
}: {
  // Only said of the whole list, never of those left checked.
  everyoneFree: boolean;
  free: ComparisonPerson[];
  // Shaded the same as the cell above, so no line shows between them.
  joinsAbove: boolean;
  level: number;
  lines: CellLines;
  onClick: () => void;
  // The mouse has come over the cell, or left it.
  onHoverChange: (isHovered: boolean) => void;
  onPointerDown: (event: PointerEvent) => void;
  onPointerMove: (event: PointerEvent) => void;
  slot: TappedSlot;
  tappedSlot: TappedSlotStore;
  // "Sat 09/01, 09:00 to 09:30".
  time: string;
}) => {
  const isTapped = useSyncExternalStore(tappedSlot.subscribe, () =>
    isSameSlot(tappedSlot.get(), slot)
  );
  const names = free.map(({ name }) => name);

  const changeHover = (event: PointerEvent, isHovered: boolean) => {
    // A tap has no hover to end, so it would leave the cell hovered.
    if (event.pointerType === "mouse") {
      onHoverChange(isHovered);
    }
  };

  const cell = (
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: a tap stands in for a mouse's hover, and the cell's name already says who is free.
    // biome-ignore lint/a11y/useKeyWithClickEvents: as above, so the keyboard has nothing to gain.
    <td
      aria-label={`${time}, ${whoIsFree(names, everyoneFree)}`}
      className={cn(
        cellLinesClass(lines),
        "p-0 in-data-fading:transition-colors in-data-fading:duration-200",
        freeShade(level),
        joinsAbove && "border-t-transparent",
        free.length > 0 && "hover:inset-ring-foreground hover:inset-ring-2",
        isTapped && "inset-ring-foreground inset-ring-2"
      )}
      data-free-level={level}
      onClick={onClick}
      onPointerDown={onPointerDown}
      onPointerEnter={(event) => changeHover(event, true)}
      onPointerLeave={(event) => changeHover(event, false)}
      onPointerMove={onPointerMove}
    >
      <div className="h-grid-cell" />
    </td>
  );

  return (
    <TooltipTrigger
      delay={300}
      // Rather than left out, which would swap the cell for a new one that cannot fade.
      disabled={free.length === 0}
      payload={{ people: free, time }}
      render={cell}
    />
  );
};
