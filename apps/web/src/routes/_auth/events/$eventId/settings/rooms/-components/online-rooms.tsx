import { buttonVariants } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";
import { Link } from "@tanstack/react-router";
import { VideoIcon } from "lucide-react";

import { SettingsEmpty } from "../../-components/settings-empty";
import { RoomRow } from "./room-row";
import type { Room } from "./room-types";

// An online event has nowhere to meet: says so, over the rooms it has but cannot use.
export const OnlineRooms = ({
  eventId,
  rooms,
}: {
  eventId: string;
  rooms: Room[];
}) => {
  const hasRooms = rooms.length > 0;
  const notice = (
    <SettingsEmpty
      action={
        <Link
          className={cn(buttonVariants({ variant: "outline" }))}
          params={{ eventId }}
          to="/events/$eventId/settings/interviews"
        >
          Change the format
        </Link>
      }
      className={cn(
        hasRooms &&
          "bg-muted/80 col-start-1 row-start-1 border-t-0 py-10 backdrop-blur-sm"
      )}
      hint="Online events don't use rooms. Switch to In person or Hybrid to use them."
      icon={VideoIcon}
      title="This event is online"
    />
  );

  if (!hasRooms) {
    return notice;
  }

  // Both in one cell, which is as tall as the taller of the two.
  return (
    <div className="grid grid-cols-1 border-t">
      <div className="col-start-1 row-start-1" inert>
        <ul className="divide-y">
          {rooms.map((room) => (
            <RoomRow key={room.id} room={room} />
          ))}
        </ul>
      </div>
      {notice}
    </div>
  );
};
