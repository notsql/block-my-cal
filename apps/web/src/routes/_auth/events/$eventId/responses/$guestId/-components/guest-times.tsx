import { ResponseRow } from "@/components/booking/response-row";
import { slotRanges, timesByDay } from "@/components/booking/slot-days";
import { useFormat } from "@/components/use-format";

import type { EventDetail } from "../../../-components/event-detail";
import type { Team } from "../../../-components/people-types";
import type { Guest } from "../../../-components/schedule/guest-types";
import { MeetingHosts } from "../../../-components/schedule/meeting-hosts";
import { MeetingPlace } from "../../../-components/schedule/meeting-place";
import { MeetingSlot } from "../../../-components/schedule/meeting-slot";
import type { Meeting } from "../../../-components/schedule/meeting-types";
import { TeamNames } from "../../../-components/team-names";

// The guest's meeting, if they have one, then every time they said they could make.
export const GuestTimes = ({
  event,
  guest,
  meeting,
  teams,
}: {
  event: EventDetail;
  guest: Guest;
  meeting: Meeting | null;
  teams: Team[];
}) => {
  const format = useFormat();
  const { slotMinutes, timeZone } = event;
  const days = timesByDay(
    slotRanges(guest.slotStarts, slotMinutes),
    timeZone,
    format
  );

  return (
    <dl className="flex flex-col gap-5">
      {meeting === null ? null : (
        <ResponseRow label="Meeting">
          <div className="flex flex-col items-start gap-1">
            <MeetingSlot meeting={meeting} timeZone={timeZone} />
            <MeetingHosts hosts={meeting.hosts} />
            <MeetingPlace format={meeting.format} room={meeting.room} />
          </div>
        </ResponseRow>
      )}
      <ResponseRow label="Times picked">
        {days.length === 0 ? (
          <span className="text-muted-foreground">None yet</span>
        ) : (
          <ul className="flex flex-col gap-3">
            {days.map(({ day, label, times }) => (
              <li className="flex gap-3 tabular-nums" key={day}>
                <span className="w-20 shrink-0 font-medium">{label}</span>
                <ul
                  aria-label={label}
                  className="flex min-w-0 flex-1 flex-wrap gap-x-4 gap-y-1 sm:grid sm:grid-cols-2"
                >
                  {times.map((time) => (
                    <li className="whitespace-nowrap" key={time}>
                      {time}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </ResponseRow>
      {teams.length === 0 ? null : (
        <ResponseRow label="Teams">
          <TeamNames
            teamIds={meeting?.teamIds ?? guest.teamIds}
            teams={teams}
          />
        </ResponseRow>
      )}
    </dl>
  );
};
