import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@bmc/ui/components/alert-dialog";
import { Button } from "@bmc/ui/components/button";
import { useMutation } from "@tanstack/react-query";
import { Trash2Icon } from "lucide-react";
import { toast } from "sonner";

import { WithTooltip } from "@/components/with-tooltip";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import type { Room } from "./room-types";
import { useRefreshRooms } from "./use-refresh-rooms";

export const DeleteRoomButton = ({ room }: { room: Room }) => {
  const refresh = useRefreshRooms();
  const deleteRoom = useMutation(
    orpc.room.delete.mutationOptions({
      onSuccess: refresh,
      onError: (error) => {
        toast.error(errorMessage(error, "We couldn't delete the room."));
      },
    })
  );
  const confirm = () => {
    deleteRoom.mutate({ eventId: room.eventId, roomId: room.id });
  };

  return (
    <AlertDialog>
      <WithTooltip label={`Delete ${room.name}`}>
        <AlertDialogTrigger
          render={
            <Button
              aria-label={`Delete ${room.name}`}
              size="icon"
              variant="ghost"
            />
          }
        >
          <Trash2Icon aria-hidden="true" />
        </AlertDialogTrigger>
      </WithTooltip>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {room.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            Its availability goes with it. A room with meetings booked in it
            cannot be deleted.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep room</AlertDialogCancel>
          <AlertDialogAction onClick={confirm} variant="destructive">
            Delete room
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
