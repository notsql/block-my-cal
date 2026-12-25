import { SettingsBack } from "../../-components/settings-back";
import { useWideSettings } from "../../-components/use-wide-settings";
import { AddRoomDialog } from "./add-room-dialog";
import { RoomRow } from "./room-row";
import type { Room, RoomEvent } from "./room-types";

const RoomList = ({ rooms }: { rooms: Room[] }) => {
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
        <RoomRow key={room.id} room={room} />
      ))}
    </ul>
  );
};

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

  return (
    <section aria-labelledby="rooms-heading" className="flex flex-col gap-4">
      <SettingsBack eventId={event.id} />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold" id="rooms-heading">
            Rooms
          </h2>
          <p className="text-muted-foreground text-sm">
            Each room holds one meeting at a time, and only during the time you
            mark for it.{" "}
            {requireRoom
              ? "Guests are only offered times when a room is free."
              : "When no room is free, the meeting is drafted without one."}
          </p>
        </div>
        {wide ? <AddRoomDialog event={event} /> : null}
      </div>
      {wide ? (
        <RoomList rooms={rooms} />
      ) : (
        // A phone runs the list edge to edge, with adding a room as its last row.
        <ul className="-mx-5 divide-y border-y">
          {rooms.map((room) => (
            <RoomRow key={room.id} room={room} />
          ))}
          <li>
            <AddRoomDialog asRow event={event} />
          </li>
        </ul>
      )}
    </section>
  );
};
