import { EventFormat } from "@bmc/models/event";
import { Link } from "@tanstack/react-router";

import { SettingsBack } from "../../-components/settings-back";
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
      <p className="text-muted-foreground rounded-xl border border-dashed px-4 py-6 text-center text-sm">
        No rooms yet.
      </p>
    );
  }

  return (
    <ul className="divide-y rounded-xl border">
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
    <section aria-labelledby="rooms-heading" className="flex flex-col gap-4">
      <SettingsBack eventId={event.id} />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div className="flex flex-col gap-1">
          <h2
            className="text-2xl font-semibold tracking-tight"
            id="rooms-heading"
          >
            Rooms
          </h2>
          <p className="text-muted-foreground text-sm">
            Each room holds one meeting at a time, and only during the time you
            mark for it.{" "}
            {requireRoom
              ? "Guests are only offered times when a room is free."
              : "When no room is free, the meeting is drafted without one."}
          </p>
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
        </div>
        {wide ? <AddRoomDialog disabled={online} event={event} /> : null}
      </div>
      {wide ? (
        <RoomList disabled={online} rooms={rooms} />
      ) : (
        // A phone runs the list edge to edge, with adding a room as its last row.
        <ul className="-mx-5 divide-y border-y">
          {rooms.map((room) => (
            <RoomRow disabled={online} key={room.id} room={room} />
          ))}
          <li>
            <AddRoomDialog asRow disabled={online} event={event} />
          </li>
        </ul>
      )}
    </section>
  );
};
