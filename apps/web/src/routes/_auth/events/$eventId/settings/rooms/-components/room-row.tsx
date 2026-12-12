import { Button, buttonVariants } from "@bmc/ui/components/button";
import { Link } from "@tanstack/react-router";
import { PencilIcon } from "lucide-react";
import { useState } from "react";

import { WithTooltip } from "@/components/with-tooltip";

import { DeleteRoomButton } from "./delete-room-button";
import { RenameRoomForm } from "./rename-room-form";
import type { Room } from "./room-types";

export const RoomRow = ({ room }: { room: Room }) => {
  const [renaming, setRenaming] = useState(false);
  const startRenaming = () => {
    setRenaming(true);
  };
  const stopRenaming = () => {
    setRenaming(false);
  };

  if (renaming) {
    return (
      <li className="px-4 py-3">
        <RenameRoomForm onDone={stopRenaming} room={room} />
      </li>
    );
  }

  return (
    <li className="flex items-center justify-between gap-3 py-2 pr-2 pl-4">
      <span className="truncate text-sm font-medium">{room.name}</span>
      <div className="flex shrink-0 gap-1">
        <Link
          aria-label={`Set availability for ${room.name}`}
          className={buttonVariants({ variant: "outline" })}
          params={{ eventId: room.eventId, roomId: room.id }}
          to="/events/$eventId/settings/rooms/$roomId"
        >
          Set availability
        </Link>
        <WithTooltip label={`Rename ${room.name}`}>
          <Button
            aria-label={`Rename ${room.name}`}
            onClick={startRenaming}
            size="icon"
            variant="ghost"
          >
            <PencilIcon aria-hidden="true" />
          </Button>
        </WithTooltip>
        <DeleteRoomButton room={room} />
      </div>
    </li>
  );
};
