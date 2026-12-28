import { EventFormat } from "@bmc/models/event";
import { DoorOpenIcon } from "lucide-react";
import type { ReactNode } from "react";

import { SettingsCard } from "../../-components/settings-card";
import { SettingsEmpty } from "../../-components/settings-empty";
import { SettingsHeader } from "../../-components/settings-header";
import { useWideSettings } from "../../-components/use-wide-settings";
import { AddRoomDialog } from "./add-room-dialog";
import { OnlineRooms } from "./online-rooms";
import { RoomRow } from "./room-row";
import type { Room, RoomEvent } from "./room-types";

export const RoomsSection = ({
  event,
  requireRoom,
  rooms,
}: {
  event: RoomEvent;
  requireRoom: boolean;
  rooms: Room[];
}) => {
  const wide = useWideSettings();
  const isEmpty = rooms.length === 0;

  const page = (action: ReactNode, list: ReactNode) => (
    <section aria-labelledby="rooms-heading" className="flex flex-1 flex-col">
      <SettingsCard className={isEmpty ? "flex-1" : undefined}>
        <SettingsHeader
          action={action}
          description={`Each room holds one meeting at a time, and only during the time you mark for it. ${
            requireRoom
              ? "Guests are only offered times when a room is free."
              : "When no room is free, the meeting is drafted without one."
          }`}
          eventId={event.id}
          id="rooms-heading"
          title="Rooms"
        />
        {list}
      </SettingsCard>
    </section>
  );

  if (event.format === EventFormat.Online) {
    return page(null, <OnlineRooms eventId={event.id} rooms={rooms} />);
  }

  return (
    <AddRoomDialog asRow={!(wide || isEmpty)} event={event}>
      {(addButton) =>
        page(
          wide && !isEmpty ? addButton : null,
          isEmpty ? (
            <SettingsEmpty
              action={addButton}
              hint="Add the rooms your meetings can use, then mark when each one is free."
              icon={DoorOpenIcon}
              title="No rooms yet"
            />
          ) : (
            <ul className="divide-y border-t">
              {rooms.map((room) => (
                <RoomRow key={room.id} room={room} />
              ))}
              {/* A phone has adding a room as the list's last row. */}
              {wide ? null : <li>{addButton}</li>}
            </ul>
          )
        )
      }
    </AddRoomDialog>
  );
};
