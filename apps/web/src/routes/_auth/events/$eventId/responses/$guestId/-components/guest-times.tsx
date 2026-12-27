import { rangesByDay, slotRanges } from "@/components/booking/slot-days";
import { useFormat } from "@/components/use-format";

import type { EventDetail } from "../../../-components/event-detail";
import type { Team } from "../../../-components/people-types";
import type { Guest } from "../../../-components/schedule/guest-types";
import { MeetingHosts } from "../../../-components/schedule/meeting-hosts";
import { MeetingPlace } from "../../../-components/schedule/meeting-place";
import { MeetingSlot } from "../../../-components/schedule/meeting-slot";
import type { Meeting } from "../../../-components/schedule/meeting-types";
import { ScheduleNote } from "../../../-components/schedule/schedule-note";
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
  const days = rangesByDay(
    slotRanges(guest.slotStarts, slotMinutes),
    timeZone,
    format
  );

  return (
    <>
      <dl className="flex flex-col gap-4 text-sm">
        {meeting === null ? null : (
          <div className="flex flex-col gap-1">
            <dt className="font-medium">Meeting</dt>
            <dd className="flex flex-col items-start gap-1.5">
              <MeetingSlot meeting={meeting} timeZone={timeZone} />
              <MeetingHosts hosts={meeting.hosts} />
              <MeetingPlace format={meeting.format} room={meeting.room} />
            </dd>
          </div>
        )}
        <div className="flex flex-col gap-1">
          <dt className="font-medium">Times picked</dt>
          <dd>
            {days.length === 0 ? (
              <p className="text-muted-foreground">None yet</p>
            ) : (
              <ul className="flex flex-col gap-1">
                {days.map(({ day, label, times }) => (
                  <li className="flex gap-3 tabular-nums" key={day}>
                    <span className="w-20 shrink-0">{label}</span>
                    <span className="text-muted-foreground">{times}</span>
                  </li>
                ))}
              </ul>
            )}
          </dd>
        </div>
        {teams.length === 0 ? null : (
          <div className="flex flex-col gap-1">
            <dt className="font-medium">Teams</dt>
            <dd>
              <TeamNames
                teamIds={meeting?.teamIds ?? guest.teamIds}
                teams={teams}
              />
            </dd>
          </div>
        )}
      </dl>
      <ScheduleNote timeZone={timeZone} />
    </>
  );
};
