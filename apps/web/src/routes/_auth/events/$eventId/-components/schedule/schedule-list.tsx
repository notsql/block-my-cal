import { ItemGroup } from "@bmc/ui/components/item";

import type { EventDetail } from "../event-detail";
import type { Member, Team } from "../people-types";
import { GuestItem } from "./guest-item";
import type { MeetingOptions } from "./meeting-types";
import type { Room } from "./room-types";
import type { ScheduleRow as Row } from "./schedule-rows";

// The guests on a phone: a list with no column headings, each row saying what it holds,
// filtered and sorted from the toolbar above it.
export const ScheduleList = ({
  canManage,
  event,
  members,
  options,
  rooms,
  rows,
  showRoom,
  teams,
}: {
  canManage: boolean;
  event: EventDetail;
  members: Member[];
  options: Map<string, MeetingOptions>;
  rooms: Room[];
  rows: Row[];
  showRoom: boolean;
  teams: Team[];
}) => (
  <ItemGroup
    aria-label="Guests"
    className="-mx-5 w-auto gap-0 border-y sm:-mx-8 md:mx-0"
  >
    {rows.map((row) => (
      <GuestItem
        canManage={canManage}
        event={event}
        key={row.guest.id}
        members={members}
        options={row.meeting === null ? undefined : options.get(row.meeting.id)}
        rooms={rooms}
        row={row}
        showRoom={showRoom}
        teams={teams}
      />
    ))}
  </ItemGroup>
);
