import { cn } from "@bmc/ui/lib/utils";
import type { ReactNode } from "react";

import type { DayStates } from "./day-state";
import type { ColumnWidths } from "./grid-columns";
import { daysOverflow, daysSwipe } from "./grid-columns";
import type { DayStrip } from "./use-day-strip";
import { useShownDays } from "./use-shown-days";
import { useWeekGlide } from "./use-week-glide";
import { WeekRow } from "./week-row";

// On a phone, shows the grid two days at a time, as wide as its container. Headings inside a sideways
// scroller can't pin to the page, so a copy of them pins above it, under the week's days.
export const GridScroller = ({
  before,
  children,
  dayHeading,
  days,
  dayStates,
  headerTop,
  nextDays,
  onNextDays,
  onPreviousDays,
  opensAt,
  previousDays,
  strip,
  widths,
}: DayStrip & {
  children: ReactNode;
  // What the pinned copy shows for a day.
  dayHeading: (day: string, col: number) => ReactNode;
  days: string[];
  dayStates?: DayStates;
  headerTop: string;
  nextDays?: string[];
  onNextDays?: () => void;
  onPreviousDays?: () => void;
  // Which of `days` it starts at.
  opensAt: number;
  previousDays?: string[];
  // The grid's own, so the pinned copy lines up with it.
  widths: ColumnWidths;
}) => {
  const { firstShown, grid, handlers, headings, showDay } = useShownDays({
    before,
    days,
    onNextDays,
    onPreviousDays,
    opensAt,
    strip,
  });
  useWeekGlide(grid, days[0]);

  const overflows = daysOverflow(strip);
  const hasWeekRow = daysSwipe(days, { onNextDays, onPreviousDays });

  return (
    <div className="max-sm:@container sm:overflow-x-clip">
      <div className={cn("bg-background sticky z-20 sm:hidden", headerTop)}>
        {hasWeekRow ? (
          <WeekRow
            dayStates={dayStates}
            days={days}
            firstShown={firstShown}
            nextDays={nextDays}
            onNextDays={onNextDays}
            onPreviousDays={onPreviousDays}
            onShow={showDay}
            previousDays={previousDays}
          />
        ) : null}
        <div
          aria-hidden="true"
          className="overflow-x-hidden border-b"
          ref={headings}
        >
          {/* A table laid out like the grid's, so the columns and lines meet exactly. */}
          <table className="w-full table-fixed border-collapse select-none">
            <tbody>
              <tr>
                <td
                  className={cn(
                    "bg-background sticky left-0 z-10 p-0",
                    widths.time
                  )}
                />
                {strip.map((day, col) => (
                  <td
                    className={cn(
                      "border-l-grid-line h-10 truncate border-l p-0 text-center",
                      overflows && widths.phoneDay,
                      col === strip.length - 1 && "border-r-grid-line border-r"
                    )}
                    // biome-ignore lint/suspicious/noArrayIndexKey: keyed by column, so other days update it in place; taking it out makes a phone jump to the top.
                    key={col}
                  >
                    {dayHeading(day, col)}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <div
        className={cn(
          "max-sm:no-scrollbar max-sm:isolate max-sm:overflow-x-auto max-sm:overscroll-x-contain",
          // Days stop beside the time column, not under it.
          widths.phoneScrollPadding,
          overflows && "max-sm:snap-x max-sm:snap-mandatory"
        )}
        ref={grid}
        {...handlers}
      >
        {children}
      </div>
    </div>
  );
};
