import { cn } from "@bmc/ui/lib/utils";
import { useCallback, useMemo, useRef, useState } from "react";

import { formatDayHeading, formatTime } from "@/lib/format";
import { fromZonedClockTime } from "@/lib/zoned-clock-time";

import type { CellHandlers } from "./grid-cell";
import { GridCell } from "./grid-cell";
import { movedPoint } from "./grid-keys";
import type { Range } from "./ranges";
import { isCovered } from "./ranges";
import type { Point } from "./use-drag-paint";
import { useDragPaint } from "./use-drag-paint";

const MINUTES_PER_HOUR = 60;

const pointKey = (point: Point): string => `${point.col}:${point.row}`;

export const AvailabilityGrid = ({
  blocks,
  cell,
  days,
  label,
  onChange,
  rows,
  timeZone,
}: {
  blocks: Range[];
  cell: number;
  days: string[];
  label: string;
  onChange: (blocks: Range[]) => void;
  rows: number[];
  timeZone: string;
}) => {
  const [focused, setFocused] = useState<Point>({ col: 0, row: 0 });
  const buttons = useRef(new Map<string, HTMLButtonElement>());

  const spans = useMemo(
    () =>
      days.map((day) =>
        rows.map((start) => ({
          startsAt: fromZonedClockTime(day, start, timeZone),
          endsAt: fromZonedClockTime(day, start + cell, timeZone),
        }))
      ),
    [cell, days, rows, timeZone]
  );
  const spanOf = useCallback(
    (point: Point): Range => {
      const span = spans[point.col]?.[point.row];

      if (span === undefined) {
        throw new Error(`No cell at ${pointKey(point)}`);
      }

      return span;
    },
    [spans]
  );
  const paint = useDragPaint({ blocks, onChange, spanOf });

  // Only one cell takes Tab; the arrow keys move between the rest.
  const handlers: CellHandlers = {
    onClick: (point, event) => {
      setFocused(point);
      paint.toggle(point, event);
    },
    onKeyDown: (from, event) => {
      const to = movedPoint(event.key, from, {
        cols: days.length,
        rows: rows.length,
      });

      if (to === undefined) {
        return;
      }

      event.preventDefault();
      setFocused(to);
      buttons.current.get(pointKey(to))?.focus();
    },
    onPointerDown: paint.start,
    onPointerEnter: paint.extend,
  };

  const registerButton =
    (point: Point) => (button: HTMLButtonElement | null) => {
      if (button === null) {
        buttons.current.delete(pointKey(point));
        return;
      }

      buttons.current.set(pointKey(point), button);
    };

  // Short cells label the hours only; the rest keep their time for screen readers.
  const hourly = MINUTES_PER_HOUR % cell === 0;

  return (
    <table
      aria-label={label}
      className="w-full table-fixed border-collapse select-none"
    >
      {/* The headings pin under the event bar: its 56px row, 36px tabs and 1px rule. */}
      <thead>
        <tr>
          <th className="bg-background sticky top-23.25 z-20 w-12" scope="col">
            <span className="sr-only">Time</span>
          </th>
          {days.map((day) => (
            <th
              className="text-muted-foreground bg-background sticky top-23.25 z-20 truncate py-2 text-xs font-medium tabular-nums"
              key={day}
              scope="col"
            >
              {formatDayHeading(day)}
            </th>
          ))}
        </tr>
        {/* Room for the first time label, which sits on its line half above the row.
            It scrolls away, so the pinned headings stay compact. */}
        <tr>
          <td className="h-3 p-0" colSpan={days.length + 1} />
        </tr>
      </thead>
      <tbody>
        {rows.map((start, row) => {
          const onHour = start % MINUTES_PER_HOUR === 0;

          return (
            <tr key={start}>
              <th
                className="text-muted-foreground -translate-y-2 pr-2 text-right align-top text-xs font-normal tabular-nums"
                scope="row"
              >
                <span className={cn(hourly && !onHour && "sr-only")}>
                  {formatTime(start)}
                </span>
              </th>
              {days.map((day, col) => (
                <GridCell
                  focusable={focused.col === col && focused.row === row}
                  free={isCovered(paint.preview, spanOf({ col, row }))}
                  handlers={handlers}
                  key={day}
                  label={`${formatDayHeading(day)}, ${formatTime(start)} to ${formatTime(start + cell)}`}
                  lastCol={col === days.length - 1}
                  lastRow={row === rows.length - 1}
                  onHour={onHour}
                  point={{ col, row }}
                  ref={registerButton({ col, row })}
                />
              ))}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
};
