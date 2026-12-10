import { MeetingStatus } from "@bmc/models/meeting";
import { Badge } from "@bmc/ui/components/badge";
import { cn } from "@bmc/ui/lib/utils";

import type { Team } from "../../-components/people-types";
import { TeamNames } from "../../-components/team-names";
import { meetingName, meetingTime, needsAttention } from "./filter-meetings";
import { MeetingActionsMenu } from "./meeting-actions-menu";
import { MeetingGuests } from "./meeting-guests";
import { MeetingHosts } from "./meeting-hosts";
import { MeetingPlace } from "./meeting-place";
import { MeetingSelect } from "./meeting-select";
import { MeetingStatusBadge } from "./meeting-status-badge";
import type { Meeting } from "./meeting-types";

export const MeetingRow = ({
  canManage,
  meeting,
  onSelectedChange,
  selected,
  teams,
  timeZone,
}: {
  canManage: boolean;
  meeting: Meeting;
  onSelectedChange: (meetingId: string, selected: boolean) => void;
  selected: boolean;
  teams: Team[];
  timeZone: string;
}) => {
  const name = meetingName(meeting, timeZone);
  const isCancelled = meeting.status === MeetingStatus.Cancelled;

  return (
    <li
      className={cn(
        "flex items-start gap-3 py-3 pr-2 pl-4",
        isCancelled && "text-muted-foreground"
      )}
      data-meeting={meeting.id}
    >
      {canManage ? (
        <MeetingSelect
          meeting={meeting}
          name={name}
          onSelectedChange={onSelectedChange}
          selected={selected}
        />
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-sm font-medium tabular-nums">
            {meetingTime(meeting, timeZone)}
          </span>
          <MeetingStatusBadge status={meeting.status} />
          {needsAttention(meeting) ? (
            <Badge variant="destructive">Needs attention</Badge>
          ) : null}
        </div>
        <MeetingGuests guests={meeting.guests} />
        <div className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <TeamNames teamIds={meeting.teamIds} teams={teams} />
          <MeetingHosts hosts={meeting.hosts} />
          <MeetingPlace format={meeting.format} room={meeting.room} />
        </div>
      </div>
      {canManage && !isCancelled ? (
        <MeetingActionsMenu meeting={meeting} name={name} />
      ) : null}
    </li>
  );
};
