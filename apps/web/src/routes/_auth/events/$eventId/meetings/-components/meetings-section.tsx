import { MemberRole } from "@bmc/models/event-member";
import { useState } from "react";

import type { EventDetail } from "../../-components/event-detail";
import type { Team } from "../../-components/people-types";
import {
  filterCounts,
  filterMeetings,
  groupByDay,
  MeetingFilter,
  sendableIds,
} from "./filter-meetings";
import { MeetingDay } from "./meeting-day";
import { MeetingFilterSelect } from "./meeting-filter-select";
import type { Meeting } from "./meeting-types";
import { SendBar } from "./send-bar";

const EMPTY_CLASS =
  "text-muted-foreground rounded-xl border border-dashed px-4 py-6 text-center text-sm";

export const MeetingsSection = ({
  event,
  meetings,
  teams,
}: {
  event: EventDetail;
  meetings: Meeting[];
  teams: Team[];
}) => {
  const [filter, setFilter] = useState<MeetingFilter>(MeetingFilter.All);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const canManage = event.role === MemberRole.Organiser;
  const sendable = sendableIds(meetings);
  // A meeting sent, flagged or gone since it was ticked drops out of the selection.
  const selectedIds = sendable.filter((id) => selected.has(id));
  const days = groupByDay(filterMeetings(meetings, filter), event.timeZone);

  const changeSelected = (meetingId: string, isSelected: boolean) => {
    setSelected((current) => {
      const next = new Set(current);

      if (isSelected) {
        next.add(meetingId);
      } else {
        next.delete(meetingId);
      }

      return next;
    });
  };
  const selectAll = () => {
    setSelected(new Set(sendable));
  };
  const clear = () => {
    setSelected(new Set());
  };

  return (
    <section aria-labelledby="meetings-heading" className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold" id="meetings-heading">
            Meetings
          </h2>
          <p className="text-muted-foreground text-sm">
            {canManage
              ? "Guests and hosts hear about a meeting only once it is sent."
              : "The meetings you are on."}{" "}
            Times are in {event.timeZone}.
          </p>
        </div>
        {meetings.length === 0 ? null : (
          <MeetingFilterSelect
            counts={filterCounts(meetings)}
            onChange={setFilter}
            value={filter}
          />
        )}
      </div>

      {meetings.length === 0 ? (
        <p className={EMPTY_CLASS}>No meetings yet.</p>
      ) : null}
      {meetings.length > 0 && days.length === 0 ? (
        <p className={EMPTY_CLASS}>No meetings match.</p>
      ) : null}
      {days.map(({ day, meetings: dayMeetings }) => (
        <MeetingDay
          canManage={canManage}
          day={day}
          key={day}
          meetings={dayMeetings}
          onSelectedChange={changeSelected}
          selected={selected}
          teams={teams}
          timeZone={event.timeZone}
        />
      ))}

      {canManage && sendable.length > 0 ? (
        <SendBar
          eventId={event.id}
          onClear={clear}
          onSelectAll={selectAll}
          selectedIds={selectedIds}
          sendableCount={sendable.length}
        />
      ) : null}
    </section>
  );
};
