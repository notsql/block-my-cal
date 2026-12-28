import { Link } from "@tanstack/react-router";
import { ChevronLeftIcon } from "lucide-react";

import { BACK_LINK_CLASS } from "@/components/back-link-class";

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
        className={BACK_LINK_CLASS}
        params={{ eventId: event.id }}
        to="/events/$eventId/settings/rooms"
      >
        <ChevronLeftIcon aria-hidden="true" />
        Rooms
      </Link>
      <div className="flex flex-col gap-1">
        <h2 className="text-2xl font-semibold tracking-tight" id="room-heading">
          {room.name}
        </h2>
        <p className="text-muted-foreground text-sm">
          Mark when this room can hold meetings; a room with no time marked is
          never booked.
        </p>
      </div>
    </div>
    <AvailabilityEditor
      event={event}
      label={`Availability for ${room.name}`}
      owner={{ roomId: room.id }}
      underHeading
    />
  </section>
);
