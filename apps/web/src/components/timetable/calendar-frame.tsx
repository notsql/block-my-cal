import { cn } from "@bmc/ui/lib/utils";
import type { ReactNode } from "react";
import { Fragment } from "react";

import { useFormat } from "@/components/use-format";
import { toZonedClockTime } from "@/lib/zoned-clock-time";

import { CalendarFoot } from "./calendar-foot";
import type { CellLines } from "./cell-lines";
import type { DayStates } from "./day-state";
import { columnWidths, daysOverflow, daysSwipe } from "./grid-columns";
import { gridHours } from "./grid-hours";
import { GridScroller } from "./grid-scroller";
import { TimeLabel } from "./time-label";
import { useDayStrip } from "./use-day-strip";

const MINUTES_PER_HOUR = 60;

// Collapsed table borders scroll away from pinned cells, so the lines are drawn inside them.
// A phone pins a copy of the headings instead, so the grid's own take no room there.
const HEADING_CLASS =
  "bg-background sm:after:border-b-border sticky z-20 p-1 whitespace-nowrap max-sm:relative max-sm:top-auto max-sm:p-0 sm:after:absolute sm:after:inset-x-0 sm:after:bottom-0 sm:after:border-b";
const COLUMN_RULE =
  "sm:before:border-l-grid-line sm:before:absolute sm:before:inset-y-0 sm:before:left-0 sm:before:border-l";

export interface FrameDay {
  col: number;
  day: string;
  // The copy of the headings a phone pins, hidden from assistive tech.
  isPinnedCopy: boolean;
  isToday: boolean;
}

export interface FrameRow {
  row: number;
  // Short cells label the hours only.
  shown: boolean;
  time: string;
}

export interface FrameCell {
  col: number;
  day: string;
  lines: CellLines;
  row: number;
  start: number;
}

// A calendar's days across and hours down, whatever its cells hold. It fills its container,
// which draws the outer edges from sm up; a phone shows two days at a time.
export const CalendarFrame = ({
  cell,
  days,
  dayStates,
  headerTop,
  label,
  nextDays,
  onNextDays,
  onPreviousDays,
  opensOn,
  previousDays,
  renderCell,
  renderDay,
  renderTime = TimeLabel,
  rows,
  timeZone,
}: {
  cell: number;
  days: string[];
  // Dots for the week row a phone shows, by day.
  dayStates?: DayStates;
  // Where the day headings pin.
  headerTop: string;
  label: string;
  // The days `onNextDays` moves to, which a phone scrolls on into.
  nextDays?: string[];
  // Moves to the days after or before these, when there are any. On a phone, scrolling on to
  // them does so.
  onNextDays?: () => void;
  onPreviousDays?: () => void;
  // The day a phone scrolls to when the calendar first appears, if it is one of `days`.
  opensOn?: string;
  previousDays?: string[];
  // Draws the whole table cell, with `cellLinesClass` for its lines.
  renderCell: (place: FrameCell) => ReactNode;
  renderDay: (heading: FrameDay) => ReactNode;
  renderTime?: (heading: FrameRow) => ReactNode;
  rows: number[];
  timeZone: string;
}) => {
  const { formatRowTime, timeFormat } = useFormat();
  const { before, strip } = useDayStrip({ days, nextDays, previousDays });
  const opensAt = days.indexOf(opensOn ?? "");

  const [today] = toZonedClockTime(new Date(), timeZone).split("T");
  // Short cells label the hours only; the rest keep their time for screen readers.
  const hourly = MINUTES_PER_HOUR % cell === 0;
  const widths = columnWidths(hourly, timeFormat);
  const pansSideways = daysSwipe(days, { onNextDays, onPreviousDays });

  const pinnedDay = (day: string, col: number) =>
    renderDay({ col, day, isPinnedCopy: true, isToday: day === today });

  const endsAt = (rows.at(-1) ?? 0) + cell;

  return (
    <GridScroller
      before={before}
      dayHeading={pinnedDay}
      dayStates={dayStates}
      days={days}
      headerTop={headerTop}
      nextDays={nextDays}
      onNextDays={onNextDays}
      onPreviousDays={onPreviousDays}
      opensAt={Math.max(opensAt, 0)}
      previousDays={previousDays}
      strip={strip}
      widths={widths}
    >
      <table
        aria-label={label}
        className="grid-hours w-full table-fixed border-collapse select-none"
        // The hours set the height of a cell, which no utility can know beforehand.
        style={gridHours(cell, rows.length)}
      >
        <thead>
          <tr>
            <th
              className={cn(HEADING_CLASS, headerTop, widths.time)}
              scope="col"
            >
              <span className="sr-only">Time</span>
            </th>
            {strip.map((day, col) => (
              <th
                aria-current={day === today ? "date" : undefined}
                className={cn(
                  HEADING_CLASS,
                  COLUMN_RULE,
                  headerTop,
                  daysOverflow(strip) && widths.phoneDay
                )}
                // biome-ignore lint/suspicious/noArrayIndexKey: keyed by column, so other days update it in place; taking it out makes a phone jump to the top.
                key={col}
                scope="col"
              >
                <div className="flex h-8 items-center justify-center max-sm:not-focus-within:sr-only">
                  {renderDay({
                    col,
                    day,
                    isPinnedCopy: false,
                    isToday: day === today,
                  })}
                </div>
              </th>
            ))}
          </tr>
          {/* Room for the first time label, which sits on its line half above the row.
              It scrolls away, so the pinned headings stay compact. */}
          <tr>
            <td aria-hidden="true" className="h-3 p-0 max-sm:h-2" />
            {strip.map((_day, col) => (
              <td
                aria-hidden="true"
                className="border-l-grid-line max-sm:last:border-r-grid-line border-l p-0 max-sm:last:border-r"
                // biome-ignore lint/suspicious/noArrayIndexKey: keyed by column, so other days update it in place; taking it out makes a phone jump to the top.
                key={col}
              />
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((start, row) => {
            const onHour = start % MINUTES_PER_HOUR === 0;

            return (
              <tr key={start}>
                <th
                  // On a phone the background covers the days as they pass under it.
                  className="text-muted-foreground max-sm:bg-background relative p-0 text-right align-top text-xs font-normal tabular-nums max-sm:sticky max-sm:left-0 max-sm:z-20"
                  scope="row"
                >
                  {renderTime({
                    row,
                    shown: !hourly || onHour,
                    time: formatRowTime(start),
                  })}
                </th>
                {strip.map((day, col) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: keyed by column, so other days update it in place; taking it out makes a phone jump to the top.
                  <Fragment key={col}>
                    {renderCell({
                      col,
                      day,
                      lines: {
                        betweenHours: hourly && !onHour,
                        lastCol: col === strip.length - 1,
                        onHour,
                        pansSideways,
                      },
                      row,
                      start,
                    })}
                  </Fragment>
                ))}
              </tr>
            );
          })}
        </tbody>
        <CalendarFoot
          days={strip}
          time={!hourly || endsAt % MINUTES_PER_HOUR === 0 ? endsAt : undefined}
        />
      </table>
    </GridScroller>
  );
};
