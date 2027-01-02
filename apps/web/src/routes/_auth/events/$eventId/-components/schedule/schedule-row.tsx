import { isInAll } from "@bmc/models/event-member";
import { TableCell, TableRow } from "@bmc/ui/components/table";

import { useFormat } from "@/components/use-format";

import type { EventDetail } from "../event-detail";
import type { Member, Team } from "../people-types";
import { createdDay } from "./created-day";
import { meetingName, needsAttention } from "./filter-meetings";
import { GuestActionsMenu } from "./guest-actions-menu";
import { GuestCell } from "./guest-cell";
import { GuestSelect } from "./guest-select";
import { GuestStatusBadge } from "./guest-status-badge";
import { HostGuestMenu } from "./host-guest-menu";
import { MeetingActionsMenu } from "./meeting-actions-menu";
import type { MeetingOptions } from "./meeting-types";
import { PanelCell } from "./panel-cell";
import { RoomCell } from "./room-cell";
import type { Room } from "./room-types";
import type { ScheduleRow as Row } from "./schedule-rows";
import { openSeats, rowState } from "./schedule-rows";
import { useOpenGuest } from "./use-open-guest";
import { WaitingSlot } from "./waiting-slot";
import { WarningIcon } from "./warning-icon";
import { WhenCell } from "./when-cell";

export const ScheduleRow = ({
  canManage,
  event,
  hasMenus,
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
  // Whether the table has a column for the rows' menus.
  hasMenus: boolean;
  members: Member[];
  onSelectedChange: (guestId: string, selected: boolean) => void;
  // What the meeting could change to; undefined until loaded, or for hosts.
  options: MeetingOptions | undefined;
  rooms: Room[];
  row: Row;
  selected: boolean;
  showRoom: boolean;
  teams: Team[];
}) => {
  const format = useFormat();
  const { guest, meeting } = row;
  const openGuest = useOpenGuest(guest);
  const name =
    meeting === null ? null : meetingName(meeting, event.timeZone, format);
  const empty =
    meeting === null ? 0 : openSeats(meeting, members, event.hostsPerTeam);
  // Options are judged against the other meetings, so a host or room missing from them
  // is taken elsewhere at this meeting's time.
  // Freeness is known only for hosts on the meeting's teams; one picked by hand from
  // another team gets no warning.
  const servesMeeting = (memberId: string): boolean =>
    members.some(
      (member) =>
        member.id === memberId &&
        (isInAll(member) ||
          member.teamIds.some((id) => meeting?.teamIds.includes(id)))
    );
  const isHostBusy = (memberId: string): boolean =>
    options !== undefined &&
    servesMeeting(memberId) &&
    !options.hostIds.includes(memberId);
  const room = meeting?.room ?? null;
  const roomBusy =
    options !== undefined &&
    room !== null &&
    !options.roomIds.includes(room.id);
  // A flag with nothing busy or empty to point at still gets a dot, beside the status.
  const unexplained =
    meeting !== null &&
    needsAttention(meeting) &&
    empty === 0 &&
    !roomBusy &&
    !meeting.hosts.some(({ memberId }) => isHostBusy(memberId));

  const manageMenu =
    meeting === null || name === null ? (
      <GuestActionsMenu guest={guest} />
    ) : (
      <MeetingActionsMenu guestId={guest.id} meeting={meeting} name={name} />
    );
  const menu = canManage ? manageMenu : <HostGuestMenu guest={guest} />;

  return (
    <TableRow
      className="data-[state=selected]:bg-selection cursor-pointer *:first:pl-6 *:last:pr-6"
      data-meeting={meeting?.id}
      data-state={rowState(selected)}
      onClick={openGuest}
    >
      {canManage ? (
        <TableCell className="w-8">
          <GuestSelect
            guest={guest}
            onSelectedChange={onSelectedChange}
            selected={selected}
          />
        </TableCell>
      ) : null}
      <GuestCell guest={guest} meeting={meeting} teams={teams} />
      <TableCell className="text-muted-foreground tabular-nums">
        {createdDay(guest, event.timeZone, format)}
      </TableCell>
      <TableCell>
        {meeting === null || name === null ? (
          <WaitingSlot picked={guest.times.length} />
        ) : (
          <WhenCell
            canManage={canManage}
            event={event}
            meeting={meeting}
            name={name}
            suggested={options?.startsAts ?? []}
          />
        )}
      </TableCell>
      <TableCell>
        {meeting === null || name === null ? null : (
          <PanelCell
            canManage={canManage}
            empty={empty}
            isHostBusy={isHostBusy}
            meeting={meeting}
            members={members}
            name={name}
            options={options}
            teams={teams}
          />
        )}
      </TableCell>
      {showRoom ? (
        <TableCell>
          {meeting === null || name === null ? null : (
            <RoomCell
              busy={roomBusy}
              canManage={canManage}
              event={event}
              free={options?.roomIds}
              meeting={meeting}
              name={name}
              rooms={rooms}
            />
          )}
        </TableCell>
      ) : null}
      <TableCell>
        <span className="flex h-7 items-center gap-1">
          <GuestStatusBadge status={guest.status} />
          {unexplained ? <WarningIcon label="Needs attention" /> : null}
        </span>
      </TableCell>
      {hasMenus ? (
        <TableCell className="w-px">
          <span className="flex justify-end">{menu}</span>
        </TableCell>
      ) : null}
    </TableRow>
  );
};
