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
import { Spinner } from "@bmc/ui/components/spinner";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import type { EventDetail } from "../../-components/event-detail";

export const DeleteEventDialog = ({
  event,
  onOpenChange,
  open,
}: {
  event: EventDetail;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const deleteEvent = useMutation(
    orpc.event.delete.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries({
          queryKey: orpc.event.list.key(),
        });
        toast.success(`${event.name} was deleted`);
        navigate({ to: "/events" });
      },
      onError: (error) => {
        toast.error(errorMessage(error, "Something went wrong. Try again."));
      },
    })
  );

  const confirm = () => {
    deleteEvent.mutate({ eventId: event.id });
  };

  return (
    <AlertDialog onOpenChange={onOpenChange} open={open}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {event.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            Its teams, availability, guests and meetings are deleted with it.
            This cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep event</AlertDialogCancel>
          <AlertDialogAction
            disabled={deleteEvent.isPending}
            onClick={confirm}
            variant="destructive"
          >
            {deleteEvent.isPending ? <Spinner /> : null}
            Delete {event.name}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
