import { cn } from "@bmc/ui/lib/utils";
import type { ReactNode } from "react";
import { useRef } from "react";

import { useFormat } from "@/components/use-format";

import { columnWidths, daysOverflow, daysSwipe } from "./grid-columns";
import { useShownDays } from "./use-shown-days";
import { useSwipe } from "./use-swipe";
import { WeekRow } from "./week-row";

// On a phone, runs the grid edge to edge, two days at a time. Headings inside a sideways
// scroller can't pin to the page, so a copy of them pins above it, under the week's days.
export const GridScroller = ({
  children,
  days,
  headerTop,
  nextDays,
  onNextDays,
  onPreviousDays,
  opensAtEnd,
  previousDays,
}: {
  children: ReactNode;
  days: string[];
  headerTop: string;
  nextDays?: string[];
  onNextDays?: () => void;
  onPreviousDays?: () => void;
  // Starts at the last days instead of the first.
  opensAtEnd: boolean;
  previousDays?: string[];
}) => {
  const { formatDayHeading, timeFormat } = useFormat();
  const { edges, firstShown, grid, headings, onScroll, showDay } = useShownDays(
    days.length,
    opensAtEnd
  );
  const pinned = useRef<HTMLDivElement>(null);
  // Swipes are for phones, the only place the pinned days show. Elsewhere a finger paints.
  const swipeable = () => {
    if (
      pinned.current === null ||
      getComputedStyle(pinned.current).display === "none"
    ) {
      return { left: false, right: false };
    }

    return edges();
  };
  const swipe = useSwipe({
    onLeft: onNextDays,
    onRight: onPreviousDays,
    swipeable,
  });
  const overflows = daysOverflow(days);
  const hasWeekRow = daysSwipe(days, { onNextDays, onPreviousDays });
  const widths = columnWidths(timeFormat);

  return (
    <div className="max-sm:@container max-sm:-mx-5">
      <div
        className={cn("bg-background sticky z-20 sm:hidden", headerTop)}
        ref={pinned}
      >
        {hasWeekRow ? (
          <WeekRow
            days={days}
            firstShown={firstShown}
            nextDays={nextDays}
            onNextDays={onNextDays}
            onPreviousDays={onPreviousDays}
            onShow={showDay}
            previousDays={previousDays}
          />
        ) : null}
        <div aria-hidden="true" className="overflow-x-hidden" ref={headings}>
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
                      "text-muted-foreground border-l-grid-line truncate border-l py-2 text-center text-xs font-medium tabular-nums",
                      overflows && widths.phoneDay,
                      col === days.length - 1 && "border-r-grid-line border-r"
                    )}
                    key={day}
                  >
                    {formatDayHeading(day)}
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
      >
        {children}
      </div>
    </div>
  );
};
