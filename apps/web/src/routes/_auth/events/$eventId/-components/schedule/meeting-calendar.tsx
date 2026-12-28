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
  pageWithDay,
} from "@/components/timetable/grid-geometry";
import { useFormat } from "@/components/use-format";
import { isLocalTimeZone } from "@/lib/is-local-time-zone";
import { toZonedClockTime } from "@/lib/zoned-clock-time";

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
  isFlat = false,
  meetings,
  teams,
}: {
  event: EventDetail;
  // Part of the schedule's sheet, rather than a card of its own.
  isFlat?: boolean;
  meetings: Meeting[];
  teams: Team[];
}) => {
  const format = useFormat();
  const today = toZonedClockTime(new Date(), event.timeZone).slice(0, 10);
  const [page, setPage] = useState(() =>
    pageWithDay(event.startsOn, event.endsOn, today, DAYS_PER_PAGE)
  );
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
  const { byCell, cell, rows } = calendarCells(meetings, event);
  const canManage = event.role === MemberRole.Organiser;

  const showNext = () => {
    setPage(page + 1);
  };
  const showPrevious = () => {
    setPage(page - 1);
  };

  const renderCell = ({ day, lines, start }: FrameCell) => (
    <td className={cn(cellLinesClass(lines), "p-0 align-top")}>
      {/* The height is the box's, as a cell's own would count its lines in. */}
      <div className="min-h-grid-cell flex flex-col gap-px p-px">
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
      // With no time zone under it, the calendar is the foot of the sheet.
      className={cn(isLocalTimeZone(event.timeZone) && "rounded-b-xl")}
      isFlat={isFlat}
      toolbar={
        <CalendarToolbar
          className="max-sm:-mt-4"
          days={days}
          hasNext={hasNext}
          hasPrevious={hasPrevious}
          onNext={showNext}
          onPrevious={showPrevious}
        />
      }
    >
      <CalendarFrame
        cell={cell}
        days={days}
        headerTop="top-23.25 sm:top-0"
        label="Meetings by day and time"
        nextDays={hasNext ? daysOn(page + 1) : undefined}
        onNextDays={hasNext ? showNext : undefined}
        onPreviousDays={hasPrevious ? showPrevious : undefined}
        opensOn={today}
        previousDays={hasPrevious ? daysOn(page - 1) : undefined}
        renderCell={renderCell}
        renderDay={renderDay}
        rows={rows}
        timeZone={event.timeZone}
      />
    </CalendarPanel>
  );
};
