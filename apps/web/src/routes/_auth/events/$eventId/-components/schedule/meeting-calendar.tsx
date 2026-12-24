import { MemberRole } from "@bmc/models/event-member";
import { TimeFormat } from "@bmc/models/user";
import { cn } from "@bmc/ui/lib/utils";
import { useState } from "react";

import { hasNextPage, pageDays } from "@/components/timetable/grid-geometry";
import { useDaysPerPage } from "@/components/timetable/use-days-per-page";
import { WeekNav } from "@/components/timetable/week-nav";
import { useFormat } from "@/components/use-format";

import type { EventDetail } from "../event-detail";
import type { Team } from "../people-types";
import { calendarCells, cellKey } from "./calendar-cells";
import { meetingName } from "./filter-meetings";
import { MeetingBlock } from "./meeting-block";
import type { Meeting } from "./meeting-types";

const MINUTES_PER_HOUR = 60;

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
  const perPage = useDaysPerPage();
  const days = pageDays(event.startsOn, event.endsOn, page, perPage);
  const { byCell, cell, rows } = calendarCells(
    meetings,
    event.timeZone,
    event.slotMinutes
  );
  const canManage = event.role === MemberRole.Organiser;
  const hourly = MINUTES_PER_HOUR % cell === 0;

  const previous = () => {
    setPage((current) => Math.max(0, current - 1));
  };
  const next = () => {
    setPage((current) => current + 1);
  };

  return (
    <div className="flex flex-col gap-3">
      <WeekNav
        days={days}
        hasNext={hasNextPage(event.startsOn, event.endsOn, page, perPage)}
        hasPrevious={page > 0}
        onNext={next}
        onPrevious={previous}
      />
      <table
        aria-label="Meetings by day and time"
        className="w-full table-fixed border-collapse"
      >
        <thead>
          <tr>
            <th
              className={
                format.timeFormat === TimeFormat.TwelveHour ? "w-16" : "w-12"
              }
              scope="col"
            >
              <span className="sr-only">Time</span>
            </th>
            {days.map((day) => (
              <th
                className="text-muted-foreground truncate pb-2 text-xs font-medium tabular-nums"
                key={day}
                scope="col"
              >
                {format.formatDayHeading(day)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((start, row) => {
            const onHour = start % MINUTES_PER_HOUR === 0;
            const lastRow = row === rows.length - 1;

            return (
              <tr key={start}>
                <th
                  className="text-muted-foreground -translate-y-2 pr-2 text-right align-top text-xs font-normal tabular-nums"
                  scope="row"
                >
                  <span className={cn(hourly && !onHour && "sr-only")}>
                    {format.formatTime(start)}
                  </span>
                </th>
                {days.map((day, col) => (
                  <td
                    className={cn(
                      "border-l-grid-line h-9 border-t border-l p-0.5 align-top sm:h-12",
                      onHour ? "border-t-border" : "border-t-grid-line",
                      col === days.length - 1 && "border-r-grid-line border-r",
                      lastRow && "border-b"
                    )}
                    key={day}
                  >
                    <div className="flex flex-col gap-0.5">
                      {(byCell.get(cellKey(day, start)) ?? []).map(
                        (meeting) => (
                          <MeetingBlock
                            canManage={canManage}
                            key={meeting.id}
                            meeting={meeting}
                            name={meetingName(meeting, event.timeZone, format)}
                            teams={teams}
                          />
                        )
                      )}
                    </div>
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
