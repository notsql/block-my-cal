import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@bmc/ui/components/alert-dialog";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { editCache } from "@/lib/edit-cache";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import type { Room } from "./room-types";
import { useRefreshRooms } from "./use-refresh-rooms";

export const DeleteRoomDialog = ({
  onOpenChange,
  open,
  room,
}: {
  onOpenChange: (open: boolean) => void;
  open: boolean;
  room: Room;
}) => {
  const queryClient = useQueryClient();
  const refresh = useRefreshRooms();
  const deleteRoom = useMutation(
    orpc.room.delete.mutationOptions({
      onMutate: async ({ roomId }) =>
        await editCache<Room[]>(
          queryClient,
          orpc.room.list.key({ input: { eventId: room.eventId } }),
          (rooms) => rooms.filter(({ id }) => id !== roomId)
        ),
      onError: (error, _removal, undo) => {
        undo?.();
        toast.error(errorMessage(error, "We couldn't delete the room."));
      },
      onSettled: refresh,
    })
  );
  const confirm = () => {
    deleteRoom.mutate({ eventId: room.eventId, roomId: room.id });
  };

  return (
    <AlertDialog onOpenChange={onOpenChange} open={open}>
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
