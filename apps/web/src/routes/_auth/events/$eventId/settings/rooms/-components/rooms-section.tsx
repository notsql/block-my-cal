import { AddRoomDialog } from "./add-room-dialog";
import { RoomRow } from "./room-row";
import type { Room } from "./room-types";

export const RoomsSection = ({
  eventId,
  requireRoom,
  rooms,
}: {
  eventId: string;
  requireRoom: boolean;
  rooms: Room[];
}) => (
  <section aria-labelledby="rooms-heading" className="flex flex-col gap-4">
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
      <AddRoomDialog eventId={eventId} />
    </div>
    {rooms.length === 0 ? (
      <p className="text-muted-foreground rounded-xl border border-dashed px-4 py-6 text-center text-sm">
        No rooms yet.
      </p>
    ) : (
      <ul className="divide-y rounded-xl border">
        {rooms.map((room) => (
          <RoomRow key={room.id} room={room} />
        ))}
      </ul>
    )}
  </section>
);
