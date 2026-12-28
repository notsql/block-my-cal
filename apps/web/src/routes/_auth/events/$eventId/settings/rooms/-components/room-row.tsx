import { Button, buttonVariants } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";
import { Link } from "@tanstack/react-router";
import { ChevronRightIcon, PencilIcon } from "lucide-react";
import { useState } from "react";

import { WithTooltip } from "@/components/with-tooltip";

import { useWideSettings } from "../../-components/use-wide-settings";
import { DeleteRoomButton } from "./delete-room-button";
import { RenameRoomForm } from "./rename-room-form";
import { RoomActionsMenu } from "./room-actions-menu";
import type { Room } from "./room-types";

export const RoomRow = ({ room }: { room: Room }) => {
  const [renaming, setRenaming] = useState(false);
  const wide = useWideSettings();
  const startRenaming = () => {
    setRenaming(true);
  };
  const stopRenaming = () => {
    setRenaming(false);
  };

  if (renaming) {
    return (
      <li className="px-5 py-3 sm:px-8">
        <RenameRoomForm onDone={stopRenaming} room={room} />
      </li>
    );
  }

  // On a phone the row itself opens the room's availability.
  if (!wide) {
    return (
      <li className="flex items-center gap-1 pr-3 sm:pr-6">
        <Link
          className="hover:bg-muted flex min-h-12 min-w-0 flex-1 items-center justify-between gap-3 py-2 pl-5 transition-colors sm:pl-8"
          params={{ eventId: room.eventId, roomId: room.id }}
          to="/events/$eventId/settings/rooms/$roomId"
        >
          <span className="truncate text-sm font-medium">{room.name}</span>
          <ChevronRightIcon
            aria-hidden="true"
            className="text-muted-foreground size-4 shrink-0"
          />
        </Link>
        <RoomActionsMenu onRename={startRenaming} room={room} />
      </li>
    );
  }

  return (
    <li className="flex items-center justify-between gap-3 py-3 pr-6 pl-8">
      <span className="truncate text-sm font-medium">{room.name}</span>
      <div className="flex shrink-0 gap-1">
        <Link
          aria-label={`Set availability for ${room.name}`}
          className={cn(buttonVariants({ variant: "outline" }))}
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
