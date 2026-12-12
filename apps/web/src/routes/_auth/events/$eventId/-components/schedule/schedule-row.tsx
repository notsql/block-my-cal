import { Badge } from "@bmc/ui/components/badge";
import { TableCell, TableRow } from "@bmc/ui/components/table";

import type { EventDetail } from "../event-detail";
import type { Member, Team } from "../people-types";
import { TeamNames } from "../team-names";
import { meetingName, needsAttention } from "./filter-meetings";
import { GuestStatusBadge } from "./guest-status-badge";
import { InterviewerCell } from "./interviewer-cell";
import { MeetingActionsMenu } from "./meeting-actions-menu";
import { MeetingSelect } from "./meeting-select";
import type { MeetingOptions } from "./meeting-types";
import { RemoveGuestButton } from "./remove-guest-button";
import { RoomCell } from "./room-cell";
import type { Room } from "./room-types";
import type { ScheduleRow as Row } from "./schedule-rows";
import { interviewerHeading } from "./schedule-rows";
import { WhenCell } from "./when-cell";

export const ScheduleRow = ({
  canManage,
  event,
  interviewers,
  members,
  onSelectedChange,
  options,
  rooms,
  row,
  selected,
  showRoom,
  teams,
}: {
  canManage: boolean;
  event: EventDetail;
  interviewers: number;
  members: Member[];
  onSelectedChange: (meetingId: string, selected: boolean) => void;
  // What the meeting could change to; undefined until loaded, or for hosts.
  options: MeetingOptions | undefined;
  rooms: Room[];
  row: Row;
  selected: boolean;
  showRoom: boolean;
  teams: Team[];
}) => {
  const { guest, meeting } = row;
  const name = meeting === null ? null : meetingName(meeting, event.timeZone);
  // A panel's seats are positions, so each column is its seat number.
  const seats = Array.from({ length: interviewers }, (_, index) => ({
    host: meeting?.hosts[index] ?? null,
    seat: index + 1,
  }));

  return (
    <TableRow data-meeting={meeting?.id}>
      {canManage ? (
        <TableCell className="w-8">
          {meeting === null || name === null ? null : (
            <MeetingSelect
              meeting={meeting}
              name={name}
              onSelectedChange={onSelectedChange}
              selected={selected}
            />
          )}
        </TableCell>
      ) : null}
      <th className="px-2 py-2 text-left font-normal" scope="row">
        <span className="block font-medium">{guest.name}</span>
        <span className="text-muted-foreground block text-xs">
          {guest.email}
        </span>
      </th>
      <TableCell>
        {meeting === null || name === null ? null : (
          <WhenCell
            canManage={canManage}
            event={event}
            meeting={meeting}
            name={name}
            suggested={options?.startsAts ?? []}
          />
        )}
      </TableCell>
      <TableCell className="text-muted-foreground">
        <TeamNames teamIds={meeting?.teamIds ?? guest.teamIds} teams={teams} />
      </TableCell>
      {seats.map(({ host, seat }) => (
        <TableCell key={seat}>
          {host === null || meeting === null || name === null ? null : (
            <InterviewerCell
              canManage={canManage}
              free={options?.hostIds}
              host={host}
              label={interviewerHeading(seat, interviewers)}
              meeting={meeting}
              meetingName={name}
              members={members}
            />
          )}
        </TableCell>
      ))}
      {showRoom ? (
        <TableCell className="text-muted-foreground">
          {meeting === null || name === null ? null : (
            <RoomCell
              canManage={canManage}
              free={options?.roomIds}
              meeting={meeting}
              name={name}
              rooms={rooms}
            />
          )}
        </TableCell>
      ) : null}
      <TableCell>
        <span className="flex items-center gap-1">
          <GuestStatusBadge status={guest.status} />
          {meeting !== null && needsAttention(meeting) ? (
            <Badge variant="destructive">Needs attention</Badge>
          ) : null}
        </span>
      </TableCell>
      {canManage ? (
        <TableCell className="w-px">
          <span className="flex justify-end">
            {meeting === null || name === null ? null : (
              <MeetingActionsMenu meeting={meeting} name={name} />
            )}
            <RemoveGuestButton guest={guest} />
          </span>
        </TableCell>
      ) : null}
    </TableRow>
  );
};
