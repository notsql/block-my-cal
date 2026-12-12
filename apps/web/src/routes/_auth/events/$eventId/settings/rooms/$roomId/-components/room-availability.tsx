import { buttonVariants } from "@bmc/ui/components/button";
import { Link } from "@tanstack/react-router";
import { ArrowLeftIcon } from "lucide-react";

import type { EventDetail } from "../../../../-components/event-detail";
import { AvailabilityEditor } from "../../../../availability/-components/availability-editor";
import type { Room } from "../../-components/room-types";

export const RoomAvailability = ({
  event,
  room,
}: {
  event: EventDetail;
  room: Room;
}) => (
  <section aria-labelledby="room-heading" className="flex flex-col gap-6">
    <div className="flex flex-col gap-3">
      <Link
        className={buttonVariants({
          className: "-ml-2.5 self-start",
          variant: "ghost",
        })}
        params={{ eventId: event.id }}
        to="/events/$eventId/settings/rooms"
      >
        <ArrowLeftIcon aria-hidden="true" />
        Rooms
      </Link>
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold" id="room-heading">
          {room.name}
        </h2>
        <p className="text-muted-foreground text-sm">
          Mark when this room can hold meetings; a room with no time marked is
          never booked. Times are in {event.timeZone}.
        </p>
      </div>
    </div>
    <AvailabilityEditor
      event={event}
      label={`Availability for ${room.name}`}
      owner={{ roomId: room.id }}
    />
  </section>
);
