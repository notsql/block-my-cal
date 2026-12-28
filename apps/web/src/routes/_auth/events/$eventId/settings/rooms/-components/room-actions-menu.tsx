import { Button } from "@bmc/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@bmc/ui/components/dropdown-menu";
import { EllipsisVerticalIcon, PencilIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";

import { DeleteRoomDialog } from "./delete-room-dialog";
import type { Room } from "./room-types";

// The phone's actions for a room, folded into one menu so the name keeps the row.
export const RoomActionsMenu = ({
  onRename,
  room,
}: {
  onRename: () => void;
  room: Room;
}) => {
  const [confirming, setConfirming] = useState(false);

  const ask = () => {
    setConfirming(true);
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              aria-label={`Room actions, ${room.name}`}
              size="icon"
              variant="ghost"
            />
          }
        >
          <EllipsisVerticalIcon aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-36">
          <DropdownMenuItem onClick={onRename}>
            <PencilIcon aria-hidden="true" />
            Rename
          </DropdownMenuItem>
          <DropdownMenuItem onClick={ask} variant="destructive">
            <Trash2Icon aria-hidden="true" />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <DeleteRoomDialog
        onOpenChange={setConfirming}
        open={confirming}
        room={room}
      />
    </>
  );
};
