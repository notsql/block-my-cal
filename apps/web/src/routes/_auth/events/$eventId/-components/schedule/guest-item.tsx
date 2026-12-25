import { isInAll } from "@bmc/models/event-member";
import { Item, ItemActions } from "@bmc/ui/components/item";
import { useId } from "react";

import { useFormat } from "@/components/use-format";

import type { EventDetail } from "../event-detail";
import type { Member, Team } from "../people-types";
import { meetingName, needsAttention } from "./filter-meetings";
import { GuestActionsMenu } from "./guest-actions-menu";
import { GuestStatusBadge } from "./guest-status-badge";
import { GuestSummary } from "./guest-summary";
import { MeetingActionsMenu } from "./meeting-actions-menu";
import type { MeetingOptions } from "./meeting-types";
import { Middot } from "./middot";
import { PanelCell } from "./panel-cell";
import { RoomCell } from "./room-cell";
import type { Room } from "./room-types";
import type { ScheduleRow as Row } from "./schedule-rows";
import { openSeats } from "./schedule-rows";
import { WaitingSlot } from "./waiting-slot";
import { WarningIcon } from "./warning-icon";
import { WhenCell } from "./when-cell";

// A guest as a row of the phone's list: who they are and their status on top, their
// meeting under them as one flowing line.
export const GuestItem = ({
  canManage,
  event,
  members,
  options,
  rooms,
  row,
  showRoom,
  teams,
}: {
  canManage: boolean;
  event: EventDetail;
  members: Member[];
  // What the meeting could change to; undefined until loaded, or for hosts.
  options: MeetingOptions | undefined;
  rooms: Room[];
  row: Row;
  showRoom: boolean;
  teams: Team[];
}) => {
  const nameId = useId();
  const format = useFormat();
  const { guest, meeting } = row;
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

  return (
    <Item
      aria-labelledby={nameId}
      className="border-b-border flex-wrap items-start gap-x-3 gap-y-1 rounded-none border-x-0 border-t-0 px-5 py-3 last:border-b-0 sm:px-8 md:px-0"
      data-meeting={meeting?.id}
      role="listitem"
      size="sm"
    >
      <GuestSummary
        guest={guest}
        meeting={meeting}
        nameId={nameId}
        teams={teams}
      />
      <ItemActions className="gap-1">
        <span className="flex h-7 items-center gap-1">
          <GuestStatusBadge status={guest.status} />
          {unexplained ? <WarningIcon label="Needs attention" /> : null}
        </span>
        {canManage ? (
          <span className="-mr-2 flex w-8 justify-end md:mr-0">
            {meeting === null || name === null ? (
              <GuestActionsMenu guest={guest} />
            ) : (
              <MeetingActionsMenu meeting={meeting} name={name} />
            )}
          </span>
        ) : null}
      </ItemActions>
      {meeting === null || name === null ? (
        // On a line of its own, where a meeting's time would be; gone when nothing is picked.
        <div className="basis-full empty:hidden">
          <WaitingSlot picked={guest.slotStarts.length} />
        </div>
      ) : (
        // The meeting under the guest: when and where on one line, the panel on the next.
        <div className="flex basis-full flex-wrap items-center gap-x-2 gap-y-1">
          <WhenCell
            canManage={canManage}
            event={event}
            meeting={meeting}
            name={name}
            suggested={options?.startsAts ?? []}
          />
          {showRoom ? (
            <>
              <Middot />
              <RoomCell
                busy={roomBusy}
                canManage={canManage}
                event={event}
                free={options?.roomIds}
                meeting={meeting}
                name={name}
                rooms={rooms}
              />
            </>
          ) : null}
          <div className="basis-full">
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
          </div>
        </div>
      )}
    </Item>
  );
};
