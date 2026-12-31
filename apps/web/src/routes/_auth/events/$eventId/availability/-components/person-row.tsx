import { cn } from "@bmc/ui/lib/utils";

import { cellRuns } from "@/components/timetable/cell-runs";
import { useFormat } from "@/components/use-format";

import { cellLine } from "./hour-columns";
import { NameHeading } from "./name-heading";

// One person's day, each stretch of free time a single bar.
export const PersonRow = ({
  cell,
  free,
  name,
  starts,
}: {
  cell: number;
  // Null if they have marked no times on any day.
  free: boolean[] | null;
  name: string;
  starts: number[];
}) => {
  const { formatTime } = useFormat();
  const heading = (
    <NameHeading className="bg-card border-b-grid-line z-10 h-10" name={name} />
  );

  if (free === null) {
    return (
      <tr>
        {heading}
        <td
          className="border-b-grid-line text-muted-foreground border-b p-0"
          colSpan={starts.length}
        >
          {/* Beside the name however far the hours have scrolled. */}
          <span className="sticky left-28 inline-block px-3 sm:left-48">
            No availability marked
          </span>
        </td>
      </tr>
    );
  }

  const runs = cellRuns(free);

  return (
    <tr>
      {heading}
      {starts.map((start, index) => {
        const run = runs[index];

        return (
          <td
            aria-label={`${name}, ${formatTime(start)} to ${formatTime(start + cell)}, ${run === undefined ? "not free" : "free"}`}
            className={cn("border-b-grid-line border-b p-0", cellLine(start))}
            key={start}
          >
            {run === undefined ? null : (
              <div
                className={cn(
                  "bg-primary h-7",
                  // Over the line between two cells, so the bar has no gaps.
                  run.isFirst ? "rounded-l-sm" : "-ml-px",
                  index === run.lastRow && "rounded-r-sm"
                )}
              />
            )}
          </td>
        );
      })}
    </tr>
  );
};
