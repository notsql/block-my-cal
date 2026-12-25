import { MemberRole } from "@bmc/models/event-member";
import { cn } from "@bmc/ui/lib/utils";
import { useState } from "react";

import type {
  FrameCell,
  FrameDay,
} from "@/components/timetable/calendar-frame";
import { CalendarFrame } from "@/components/timetable/calendar-frame";
import { CalendarPanel } from "@/components/timetable/calendar-panel";
import { CalendarToolbar } from "@/components/timetable/calendar-toolbar";
import { cellLinesClass } from "@/components/timetable/cell-lines";
import { DayFace } from "@/components/timetable/day-face";
import {
  DAYS_PER_PAGE,
  hasNextPage,
  pageDays,
} from "@/components/timetable/grid-geometry";
import { useFormat } from "@/components/use-format";

import type { EventDetail } from "../event-detail";
import type { Team } from "../people-types";
import { calendarCells, cellKey } from "./calendar-cells";
import { meetingName } from "./filter-meetings";
import { MeetingBlock } from "./meeting-block";
import type { Meeting } from "./meeting-types";

const renderDay = ({ day, isToday }: FrameDay) => (
  <DayFace day={day} isToday={isToday} />
);

// The event's days across, its hours down, each meeting in the cell it starts in.
export const MeetingCalendar = ({
  event,
  meetings,
  teams,
}: {
  event: EventDetail;
  meetings: Meeting[];
  teams: Team[];
}) => {
  const format = useFormat();
  const [page, setPage] = useState(0);
  const daysOn = (at: number): string[] =>
    pageDays(event.startsOn, event.endsOn, at, DAYS_PER_PAGE);
  const days = daysOn(page);
  const hasNext = hasNextPage(
    event.startsOn,
    event.endsOn,
    page,
    DAYS_PER_PAGE
  );
  const hasPrevious = page > 0;
  const { byCell, cell, rows } = calendarCells(
    meetings,
    event.timeZone,
    event.slotMinutes
  );
  const canManage = event.role === MemberRole.Organiser;

  const showNext = () => {
    setPage(page + 1);
  };
  const showPrevious = () => {
    setPage(page - 1);
  };

  const renderCell = ({ day, lines, start }: FrameCell) => (
    <td className={cn(cellLinesClass(lines), "h-9 p-0.5 align-top sm:h-12")}>
      <div className="flex flex-col gap-0.5">
        {(byCell.get(cellKey(day, start)) ?? []).map((meeting) => (
          <MeetingBlock
            canManage={canManage}
            key={meeting.id}
            meeting={meeting}
            name={meetingName(meeting, event.timeZone, format)}
            teams={teams}
          />
        ))}
      </div>
    </td>
  );

  return (
    <CalendarPanel
      toolbar={
        <CalendarToolbar
          className="max-sm:border-t"
          days={days}
          hasNext={hasNext}
          hasPrevious={hasPrevious}
          onNext={showNext}
          onPrevious={showPrevious}
        />
      }
      underHeading
    >
      <CalendarFrame
        cell={cell}
        days={days}
        headerTop="top-23.25 sm:top-0"
        label="Meetings by day and time"
        nextDays={hasNext ? daysOn(page + 1) : undefined}
        onNextDays={hasNext ? showNext : undefined}
        onPreviousDays={hasPrevious ? showPrevious : undefined}
        previousDays={hasPrevious ? daysOn(page - 1) : undefined}
        renderCell={renderCell}
        renderDay={renderDay}
        rows={rows}
        timeZone={event.timeZone}
      />
    </CalendarPanel>
  );
};
