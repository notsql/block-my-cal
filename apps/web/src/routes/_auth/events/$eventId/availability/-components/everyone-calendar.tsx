import { useContext } from "react";

import type {
  FrameCell,
  FrameDay,
} from "@/components/timetable/calendar-frame";
import { CalendarFrame } from "@/components/timetable/calendar-frame";
import { DayFace } from "@/components/timetable/day-face";
import { useFormat } from "@/components/use-format";

import type { Comparison } from "./compare-availability";
import type { ComparisonPerson } from "./comparison-person";
import { EveryoneCell } from "./everyone-cell";
import { EveryoneTooltip } from "./everyone-tooltip";
import { SetHoveredSlotContext } from "./hovered-slot";

const renderDay = ({ day, isToday }: FrameDay) => (
  <DayFace day={day} isToday={isToday} />
);

// Everyone's times on the event's days, shaded by how many of them are free.
export const EveryoneCalendar = ({
  byDay,
  cell,
  days,
  nextDays,
  onNextDays,
  onPreviousDays,
  opensOn,
  people,
  previousDays,
  rows,
  shown,
  timeZone,
}: {
  // Who is free in each cell, by day.
  byDay: Comparison[];
  cell: number;
  days: string[];
  nextDays?: string[];
  onNextDays?: () => void;
  onPreviousDays?: () => void;
  opensOn: string;
  people: ComparisonPerson[];
  previousDays?: string[];
  rows: number[];
  // Whether each person is on show, in the order of `people`.
  shown: boolean[];
  timeZone: string;
}) => {
  const { formatDayHeading, formatTime } = useFormat();
  const setHoveredSlot = useContext(SetHoveredSlotContext);

  const renderCell = ({ col, day, lines, row, start }: FrameCell) => {
    const comparison = byDay[col];
    const level = comparison?.levels[row] ?? 0;
    const free = people.filter((_, index) => comparison?.people[index]?.[row]);

    return (
      <EveryoneCell
        everyoneFree={
          comparison?.everyone[row] === true && shown.every(Boolean)
        }
        free={free}
        joinsAbove={level > 0 && level === comparison?.levels[row - 1]}
        level={level}
        lines={lines}
        onHoverChange={(isHovered) =>
          setHoveredSlot(isHovered ? { col, row } : null)
        }
        time={`${formatDayHeading(day)}, ${formatTime(start)} to ${formatTime(start + cell)}`}
      />
    );
  };

  return (
    <EveryoneTooltip>
      <CalendarFrame
        cell={cell}
        days={days}
        headerTop="top-23.25 sm:top-0"
        label="Everyone's availability"
        nextDays={nextDays}
        onNextDays={onNextDays}
        onPreviousDays={onPreviousDays}
        opensOn={opensOn}
        previousDays={previousDays}
        renderCell={renderCell}
        renderDay={renderDay}
        rows={rows}
        timeZone={timeZone}
      />
    </EveryoneTooltip>
  );
};
