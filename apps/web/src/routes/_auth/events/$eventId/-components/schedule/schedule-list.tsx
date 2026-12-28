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
  onSelect,
  onSelectedChange,
  options,
  rooms,
  rows,
  selected,
  selecting,
  showRoom,
  teams,
}: {
  canManage: boolean;
  event: EventDetail;
  members: Member[];
  onSelect: (guestId: string) => void;
  onSelectedChange: (guestId: string, selected: boolean) => void;
  options: Map<string, MeetingOptions>;
  rooms: Room[];
  rows: Row[];
  selected: Set<string>;
  selecting: boolean;
  showRoom: boolean;
  teams: Team[];
}) => (
  <ItemGroup
    aria-label="Guests"
    className="bg-card -mx-5 -mt-4 w-auto gap-0 border-b has-data-[size=sm]:gap-0 sm:-mx-8"
  >
    {rows.map((row) => (
      <GuestItem
        canManage={canManage}
        event={event}
        key={row.guest.id}
        members={members}
        onSelect={onSelect}
        onSelectedChange={onSelectedChange}
        options={row.meeting === null ? undefined : options.get(row.meeting.id)}
        rooms={rooms}
        row={row}
        selected={selected.has(row.guest.id)}
        selecting={selecting}
        showRoom={showRoom}
        teams={teams}
      />
    ))}
  </ItemGroup>
);
