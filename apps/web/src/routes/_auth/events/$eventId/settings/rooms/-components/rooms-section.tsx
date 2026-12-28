import { EventFormat } from "@bmc/models/event";
import { Link } from "@tanstack/react-router";
import { SettingsCard } from "../../-components/settings-card";
import { SettingsHeader } from "../../-components/settings-header";
import { useWideSettings } from "../../-components/use-wide-settings";
import { AddRoomDialog } from "./add-room-dialog";
import { RoomRow } from "./room-row";
import type { Room, RoomEvent } from "./room-types";

const RoomList = ({
  disabled,
  rooms,
}: {
  disabled: boolean;
  rooms: Room[];
}) => {
  if (rooms.length === 0) {
    return (
      <p className="text-muted-foreground border-t px-5 py-10 text-center sm:px-8">
        No rooms yet.
      </p>
    );
  }

  return (
    <ul className="divide-y border-t">
      {rooms.map((room) => (
        <RoomRow disabled={disabled} key={room.id} room={room} />
      ))}
    </ul>
  );
};

// Greyed out for an online event, which has nowhere to meet.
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
  const online = event.format === EventFormat.Online;

  return (
    <section aria-labelledby="rooms-heading">
      <SettingsCard>
        <SettingsHeader
          action={
            wide ? <AddRoomDialog disabled={online} event={event} /> : null
          }
          description={`Each room holds one meeting at a time, and only during the time you mark for it. ${
            requireRoom
              ? "Guests are only offered times when a room is free."
              : "When no room is free, the meeting is drafted without one."
          }`}
          eventId={event.id}
          id="rooms-heading"
          title="Rooms"
        >
          {online ? (
            <p className="text-sm">
              This event is online, so it doesn't use rooms.{" "}
              <Link
                className="underline underline-offset-4"
                params={{ eventId: event.id }}
                to="/events/$eventId/settings/interviews"
              >
                Change the format
              </Link>{" "}
              to In person or Hybrid to use them.
            </p>
          ) : null}
        </SettingsHeader>
        {wide ? (
          <RoomList disabled={online} rooms={rooms} />
        ) : (
          // A phone runs the list edge to edge, with adding a room as its last row.
          <ul className="divide-y border-t">
            {rooms.map((room) => (
              <RoomRow disabled={online} key={room.id} room={room} />
            ))}
            <li>
              <AddRoomDialog asRow disabled={online} event={event} />
            </li>
          </ul>
        )}
      </SettingsCard>
    </section>
  );
};
