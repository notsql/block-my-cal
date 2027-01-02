import { useContext } from "react";

import type {
  FrameCell,
  FrameDay,
} from "@/components/timetable/calendar-frame";
import { CalendarFrame } from "@/components/timetable/calendar-frame";
import { DayFace } from "@/components/timetable/day-face";
import { useTap } from "@/components/timetable/use-tap";
import { useFormat } from "@/components/use-format";

import type { Comparison } from "./compare-availability";
import type { ComparisonPerson } from "./comparison-person";
import { EveryoneCell } from "./everyone-cell";
import { EveryoneTooltip } from "./everyone-tooltip";
import { SetHoveredSlotContext } from "./hovered-slot";
import type { TappedSlot, TappedSlotStore } from "./tapped-slot";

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
  tappedSlot,
  timeZone,
}: {
  // Who is free in each cell, by the calendar's columns.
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
  tappedSlot: TappedSlotStore;
  timeZone: string;
}) => {
  const { formatDayHeading, formatTime } = useFormat();
  const setHoveredSlot = useContext(SetHoveredSlotContext);
  const tap = useTap(days[0]);

  // Asks the press before the click, as some browsers call a tap's own click a mouse's.
  const clickSlot = (slot: TappedSlot, isAnyoneFree: boolean) => {
    if (!tap.isTap()) {
      return;
    }

    if (!isAnyoneFree) {
      tappedSlot.clear();
      return;
    }

    tappedSlot.toggle(slot);
  };

  const renderCell = ({ col, day, lines, row, start }: FrameCell) => {
    const comparison = byDay[col];
    const level = comparison?.levels[row] ?? 0;
    const free = people.filter((_, index) => comparison?.people[index]?.[row]);
    const slot = { day, start };

    return (
      <EveryoneCell
        everyoneFree={
          comparison?.everyone[row] === true && shown.every(Boolean)
        }
        free={free}
        joinsAbove={level > 0 && level === comparison?.levels[row - 1]}
        level={level}
        lines={lines}
        onClick={() => clickSlot(slot, free.length > 0)}
        onHoverChange={(isHovered) =>
          setHoveredSlot(isHovered ? { col, row } : null)
        }
        onPointerDown={tap.start}
        onPointerMove={tap.follow}
        slot={slot}
        tappedSlot={tappedSlot}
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
