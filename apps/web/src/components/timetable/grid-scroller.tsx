import { cn } from "@bmc/ui/lib/utils";
import type { ReactNode } from "react";
import { useRef } from "react";

import type { DayStates } from "./day-state";
import type { ColumnWidths } from "./grid-columns";
import { daysOverflow, daysSwipe } from "./grid-columns";
import { useShownDays } from "./use-shown-days";
import { useSwipe } from "./use-swipe";
import { WeekRow } from "./week-row";

// On a phone, shows the grid two days at a time, as wide as its container. Headings inside a sideways
// scroller can't pin to the page, so a copy of them pins above it, under the week's days.
export const GridScroller = ({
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
  widths,
}: {
  children: ReactNode;
  // What the pinned copy shows for a day.
  dayHeading: (day: string, col: number) => ReactNode;
  days: string[];
  dayStates?: DayStates;
  headerTop: string;
  nextDays?: string[];
  onNextDays?: () => void;
  onPreviousDays?: () => void;
  // Which of the days it starts at.
  opensAt: number;
  previousDays?: string[];
  // The grid's own, so the pinned copy lines up with it.
  widths: ColumnWidths;
}) => {
  const {
    edges,
    firstShown,
    grid,
    headings,
    hold,
    onScroll,
    release,
    showDay,
  } = useShownDays(days, opensAt);
  const pinned = useRef<HTMLDivElement>(null);
  // Swipes are for phones, the only place the pinned days show.
  const swipeable = () => {
    if (
      pinned.current === null ||
      getComputedStyle(pinned.current).display === "none"
    ) {
      return { left: false, right: false };
    }

    return edges();
  };
  const swipeTo = (showDays: (() => void) | undefined) => () => {
    if (showDays === undefined) {
      return;
    }

    hold();
    showDays();
  };
  const swipe = useSwipe({
    firstDay: days[0],
    onLeft: swipeTo(onNextDays),
    onRight: swipeTo(onPreviousDays),
    swipeable,
  });
  const overflows = daysOverflow(days);
  const hasWeekRow = daysSwipe(days, { onNextDays, onPreviousDays });

  return (
    <div className="max-sm:@container">
      <div
        className={cn("bg-background sticky z-20 sm:hidden", headerTop)}
        ref={pinned}
      >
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
                {days.map((day, col) => (
                  <td
                    className={cn(
                      "border-l-grid-line h-10 truncate border-l p-0 text-center",
                      overflows && widths.phoneDay,
                      col === days.length - 1 && "border-r-grid-line border-r"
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
        onScroll={onScroll}
        ref={grid}
        {...swipe}
        onTouchStart={(event) => {
          release();
          swipe.onTouchStart(event);
        }}
      >
        {children}
      </div>
    </div>
  );
};
