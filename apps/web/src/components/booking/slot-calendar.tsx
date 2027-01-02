import { AvailabilityGrid } from "@/components/timetable/availability-grid";
import { CalendarToolbar } from "@/components/timetable/calendar-toolbar";
import type { DayStates } from "@/components/timetable/day-state";
import {
  addDays,
  DAYS_PER_PAGE,
  hasNextPage,
  pageDays,
} from "@/components/timetable/grid-geometry";
import type { Range } from "@/components/timetable/ranges";
import { useWideTimetable } from "@/components/timetable/use-wide-timetable";

import { CalendarBox } from "./calendar-box";
import { DayStrip } from "./day-strip";

// The page asked for, or the last one there is: a change of teams or zone can leave fewer days.
const lastPageAtMost = (
  firstDay: string,
  lastDay: string,
  page: number
): number => {
  let shown = 0;

  while (shown < page && hasNextPage(firstDay, lastDay, shown, DAYS_PER_PAGE)) {
    shown += 1;
  }

  return shown;
};

// Every day from the first to the last, free or not.
const daysBetween = (firstDay: string, lastDay: string): string[] => {
  const days: string[] = [];

  for (let day = firstDay; day <= lastDay; day = addDays(day, 1)) {
    days.push(day);
  }

  return days;
};

// The offered times a week at a time, under the strip of every date when there is room for it.
export const SlotCalendar = ({
  blocks,
  cell,
  dayStates,
  interviewMinutes,
  offered,
  onChange,
  onPageChange,
  page,
  span: { firstDay, lastDay, rows },
  timeZone,
  tint,
}: {
  blocks: Range[];
  cell: number;
  dayStates: DayStates;
  interviewMinutes: number;
  offered: Range[];
  onChange: (blocks: Range[]) => void;
  onPageChange: (page: number) => void;
  // The page last asked for, kept by the parent while other times load.
  page: number;
  span: { firstDay: string; lastDay: string; rows: number[] };
  timeZone: string;
  // The resting fill of free times.
  tint: string;
}) => {
  const wide = useWideTimetable();
  const shownPage = lastPageAtMost(firstDay, lastDay, page);
  const daysOn = (at: number): string[] =>
    pageDays(firstDay, lastDay, at, DAYS_PER_PAGE);
  const days = daysOn(shownPage);
  const allDays = daysBetween(firstDay, lastDay);
  const hasNext = hasNextPage(firstDay, lastDay, shownPage, DAYS_PER_PAGE);
  const hasPrevious = shownPage > 0;

  const showDay = (day: string) => {
    onPageChange(Math.floor(allDays.indexOf(day) / DAYS_PER_PAGE));
  };
  const showNext = () => {
    onPageChange(shownPage + 1);
  };
  const showPrevious = () => {
    onPageChange(shownPage - 1);
  };

  return (
    <>
      {wide && allDays.length > DAYS_PER_PAGE ? (
        <DayStrip
          dayStates={dayStates}
          days={allDays}
          onPick={showDay}
          shownDays={days}
        />
      ) : null}
      <CalendarBox>
        {/* Pinned with the day headings from sm up, so paging stays in reach down a long
            day. A phone scrolls for that, and keeps the height for the grid. */}
        <div className="bg-card sm:sticky sm:top-0 sm:z-30">
          <CalendarToolbar
            className="px-4"
            days={days}
            hasNext={hasNext}
            hasPrevious={hasPrevious}
            onNext={showNext}
            onPrevious={showPrevious}
          />
        </div>
        <div className="grid-room-guest">
          <AvailabilityGrid
            blocks={blocks}
            cell={cell}
            dayStates={dayStates}
            days={days}
            // Right under the toolbar: its 36px buttons, 24px padding and 1px rule.
            headerTop="top-0 sm:top-15.25"
            interviewMinutes={interviewMinutes}
            label="Times you can meet"
            nextDays={hasNext ? daysOn(shownPage + 1) : undefined}
            offered={offered}
            onChange={onChange}
            onNextDays={hasNext ? showNext : undefined}
            onPreviousDays={hasPrevious ? showPrevious : undefined}
            previousDays={hasPrevious ? daysOn(shownPage - 1) : undefined}
            rows={rows}
            timeZone={timeZone}
            tint={tint}
          />
        </div>
      </CalendarBox>
    </>
  );
};
