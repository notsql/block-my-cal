import { cn } from "@bmc/ui/lib/utils";

import type { CellLines } from "@/components/timetable/cell-lines";
import { cellLinesClass } from "@/components/timetable/cell-lines";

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
  joinsAbove,
  level,
  lines,
  names,
  time,
}: {
  // Only said of the whole list, never of those left checked.
  everyoneFree: boolean;
  // Shaded the same as the cell above, so no line shows between them.
  joinsAbove: boolean;
  level: number;
  lines: CellLines;
  // Who is free.
  names: string[];
  // "Sat 09/01, 09:00 to 09:30".
  time: string;
}) => {
  const who = whoIsFree(names, everyoneFree);

  return (
    <td
      aria-label={`${time}, ${who}`}
      className={cn(
        cellLinesClass(lines),
        "p-0",
        freeShade(level),
        joinsAbove && "border-t-transparent"
      )}
      data-free-level={level}
      title={level === 0 ? undefined : who}
    >
      <div className="h-grid-cell" />
    </td>
  );
};
