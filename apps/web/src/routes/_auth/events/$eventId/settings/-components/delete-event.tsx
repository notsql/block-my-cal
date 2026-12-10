import { MemberRole } from "@bmc/models/event-member";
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
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@bmc/ui/components/item";
import { Spinner } from "@bmc/ui/components/spinner";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

import { orpc } from "@/utils/orpc";

import type { EventDetail } from "../../-components/event-detail";

// Organisers only: the API refuses hosts, so they never see the button.
export const DeleteEvent = ({ event }: { event: EventDetail }) => {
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
        toast.error(error.message);
      },
    })
  );

  if (event.role !== MemberRole.Organiser) {
    return null;
  }

  const confirm = () => {
    deleteEvent.mutate({ eventId: event.id });
  };

  return (
    <section aria-labelledby="danger-heading" className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold" id="danger-heading">
        Delete event
      </h2>
      <Item className="border-destructive/30" variant="outline">
        <ItemContent>
          <ItemTitle>Delete this event for everyone</ItemTitle>
          <ItemDescription>
            Everyone with a sent meeting still to come is told it is cancelled.
            This cannot be undone.
          </ItemDescription>
        </ItemContent>
        <ItemActions>
          <AlertDialog>
            <AlertDialogTrigger render={<Button variant="destructive" />}>
              Delete event
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete {event.name}?</AlertDialogTitle>
                <AlertDialogDescription>
                  Its teams, availability, guests and meetings are deleted with
                  it. This cannot be undone.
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
        </ItemActions>
      </Item>
    </section>
  );
};
