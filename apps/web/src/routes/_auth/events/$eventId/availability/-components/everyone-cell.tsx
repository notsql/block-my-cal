import { TooltipTrigger } from "@bmc/ui/components/tooltip";
import { cn } from "@bmc/ui/lib/utils";
import type { PointerEvent } from "react";

import type { CellLines } from "@/components/timetable/cell-lines";
import { cellLinesClass } from "@/components/timetable/cell-lines";

import type { ComparisonPerson } from "./comparison-person";
import { freeShade } from "./free-shade";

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
  onHoverChange,
  time,
}: {
  // Only said of the whole list, never of those left checked.
  everyoneFree: boolean;
  free: ComparisonPerson[];
  // Shaded the same as the cell above, so no line shows between them.
  joinsAbove: boolean;
  level: number;
  lines: CellLines;
  // The mouse has come over the cell, or left it.
  onHoverChange: (isHovered: boolean) => void;
  // "Sat 09/01, 09:00 to 09:30".
  time: string;
}) => {
  const names = free.map(({ name }) => name);

  const changeHover = (event: PointerEvent, isHovered: boolean) => {
    // A tap has no hover to end, so it would leave the cell hovered.
    if (event.pointerType === "mouse") {
      onHoverChange(isHovered);
    }
  };

  const cell = (
    <td
      aria-label={`${time}, ${whoIsFree(names, everyoneFree)}`}
      className={cn(
        cellLinesClass(lines),
        "p-0",
        freeShade(level),
        joinsAbove && "border-t-transparent",
        free.length > 0 && "hover:inset-ring-foreground hover:inset-ring-2"
      )}
      data-free-level={level}
      onPointerEnter={(event) => changeHover(event, true)}
      onPointerLeave={(event) => changeHover(event, false)}
    >
      <div className="h-grid-cell" />
    </td>
  );

  if (free.length === 0) {
    return cell;
  }

  return (
    <TooltipTrigger
      delay={300}
      payload={{ people: free, time }}
      render={cell}
    />
  );
};
