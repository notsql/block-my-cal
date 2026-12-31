import { cn } from "@bmc/ui/lib/utils";

import { cellSpans } from "@/components/timetable/cell-spans";
import type { Range } from "@/components/timetable/ranges";
import { useFormat } from "@/components/use-format";

import { compareAvailability } from "./compare-availability";
import type { ComparisonPerson } from "./comparison-person";
import { EveryoneRow } from "./everyone-row";
import { cellLine, hourColumns } from "./hour-columns";
import { PersonRow } from "./person-row";

const HEADING_CLASS =
  "bg-card border-b-border sticky top-0 h-9 border-b p-0 text-left";

// One day of everyone's times: a row each, with the hours across.
export const ComparisonTable = ({
  blocks,
  cell,
  day,
  people,
  starts,
  timeZone,
}: {
  // Each person's saved times, in the order of `people`.
  blocks: Range[][];
  cell: number;
  day: string;
  people: ComparisonPerson[];
  starts: number[];
  timeZone: string;
}) => {
  const { formatRowTime } = useFormat();
  const spans = cellSpans({ cell, days: [day], rows: starts, timeZone }).flat();
  const comparison = compareAvailability(blocks, spans);

  const { markedCount } = comparison;
  const someMarked = markedCount > 0 && markedCount < people.length;

  return (
    <section
      aria-label="Times by person"
      className="h-phone-comparison focus-visible:ring-ring/50 isolate overflow-auto overscroll-x-contain outline-none focus-visible:ring-3 focus-visible:ring-inset sm:h-full"
      // biome-ignore lint/a11y/noNoninteractiveTabindex: nothing inside takes focus, so the keyboard could not scroll it otherwise.
      tabIndex={0}
    >
      <table
        aria-label="Everyone's availability"
        className="w-full border-separate border-spacing-0 text-sm"
      >
        <thead>
          <tr>
            <th
              className={cn(
                HEADING_CLASS,
                "border-r-border left-0 z-30 border-r"
              )}
              scope="col"
            >
              <span className="sr-only">Person</span>
            </th>
            {hourColumns(starts, cell).map(({ shown, span, start }) => (
              <th
                className={cn(
                  HEADING_CLASS,
                  "text-muted-foreground z-20 text-xs font-normal whitespace-nowrap tabular-nums",
                  cellLine(start)
                )}
                colSpan={span}
                key={start}
                scope="col"
              >
                <span className={shown ? "px-1" : "sr-only"}>
                  {formatRowTime(start)}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <EveryoneRow
            cell={cell}
            free={comparison.everyone}
            note={
              someMarked
                ? `${markedCount} of ${people.length} have marked times`
                : undefined
            }
            starts={starts}
          />
          {people.map(({ id, name }, index) => (
            <PersonRow
              cell={cell}
              free={comparison.people[index] ?? null}
              key={id}
              name={name}
              starts={starts}
            />
          ))}
        </tbody>
      </table>
    </section>
  );
};
