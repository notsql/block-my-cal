import { formatDayHeading } from "@/lib/format";

import type { Team } from "../../-components/people-types";
import { MeetingRow } from "./meeting-row";
import type { Meeting } from "./meeting-types";

export const MeetingDay = ({
  canManage,
  day,
  meetings,
  onSelectedChange,
  selected,
  teams,
  timeZone,
}: {
  canManage: boolean;
  day: string;
  meetings: Meeting[];
  onSelectedChange: (meetingId: string, selected: boolean) => void;
  selected: Set<string>;
  teams: Team[];
  timeZone: string;
}) => (
  <section aria-labelledby={`day-${day}`} className="flex flex-col gap-2">
    <h3 className="text-muted-foreground text-sm font-medium" id={`day-${day}`}>
      {formatDayHeading(day)}
    </h3>
    <ul className="divide-y rounded-xl border">
      {meetings.map((meeting) => (
        <MeetingRow
          canManage={canManage}
          key={meeting.id}
          meeting={meeting}
          onSelectedChange={onSelectedChange}
          selected={selected.has(meeting.id)}
          teams={teams}
          timeZone={timeZone}
        />
      ))}
    </ul>
  </section>
);
