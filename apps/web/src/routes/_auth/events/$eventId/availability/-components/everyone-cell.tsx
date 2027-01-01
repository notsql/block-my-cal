import { cn } from "@bmc/ui/lib/utils";

import type { CellLines } from "@/components/timetable/cell-lines";
import { cellLinesClass } from "@/components/timetable/cell-lines";
import type { CellRun } from "@/components/timetable/cell-runs";

import type { ComparisonPerson } from "./comparison-person";
import { personColour } from "./person-colour";

const whoIsFree = (names: string[], everyoneFree: boolean): string => {
  if (everyoneFree) {
    return "everyone free";
  }

  return names.length === 0 ? "nobody free" : `free: ${names.join(", ")}`;
};

// One cell of everyone's calendar: a lane for each person checked, filled for whoever is free.
export const EveryoneCell = ({
  checked,
  isTinted,
  lines,
  people,
  row,
  runs,
  time,
}: {
  // Whether each person is on show, in the order of `people`.
  checked: boolean[];
  // Everyone checked who has marked times is free.
  isTinted: boolean;
  lines: CellLines;
  people: ComparisonPerson[];
  row: number;
  // The free time each person's cell is part of, in the order of `people`.
  runs: (CellRun | undefined)[];
  // "Sat 09/01, 09:00 to 09:30".
  time: string;
}) => {
  const names = people
    .filter((_, index) => runs[index] !== undefined)
    .map(({ name }) => name);
  // Only said of the whole list, never of those left checked.
  const everyoneFree = isTinted && checked.every(Boolean);

  return (
    <td
      aria-label={`${time}, ${whoIsFree(names, everyoneFree)}`}
      className={cn(
        cellLinesClass(lines),
        "p-0",
        isTinted && "bg-overlap-tint"
      )}
    >
      <div className="h-grid-cell flex px-1">
        {people.map(({ id, name }, index) => {
          if (!checked[index]) {
            return null;
          }

          const run = runs[index];

          return (
            <div className="relative max-w-4 min-w-0 flex-1" key={id}>
              {run === undefined ? null : (
                <div
                  className={cn(
                    // The gaps are part of the lane, so they narrow with it.
                    "absolute inset-x-1/12",
                    // Over the lines between cells, so the bar has no gaps.
                    run.isFirst ? "top-0 rounded-t-sm" : "-top-px",
                    row === run.lastRow
                      ? "bottom-0 rounded-b-sm"
                      : "-bottom-px",
                    personColour(index)
                  )}
                  title={name}
                />
              )}
            </div>
          );
        })}
      </div>
    </td>
  );
};
