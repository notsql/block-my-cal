import { GuestStatus } from "@bmc/models/guest";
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
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";

import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import { guestCount } from "./guest-count";
import type { Guest } from "./guest-types";
import { useRefreshGuests } from "./use-refresh-guests";

// A guest who was sent a meeting hears that it is off; a draft was never theirs to know.
const hasSentMeeting = (guest: Guest): boolean =>
  guest.status === GuestStatus.Sent || guest.status === GuestStatus.Accepted;

// Removes the guests, each with their own request, after one confirmation.
export const RemoveGuestsDialog = ({
  guests,
  onOpenChange,
  onRemoved,
  open,
}: {
  guests: Guest[];
  onOpenChange: (open: boolean) => void;
  // The list is asked for again only once this is done.
  onRemoved?: () => Promise<void> | void;
  open: boolean;
}) => {
  const refresh = useRefreshGuests();
  const count = guestCount(guests.length);
  const removeGuest = useMutation(orpc.guest.remove.mutationOptions());
  const removeAll = useMutation({
    mutationFn: async (removing: Guest[]) =>
      await Promise.all(
        removing.map(
          async ({ eventId, id }) =>
            await removeGuest.mutateAsync({ eventId, guestId: id })
        )
      ),
    onSuccess: async () => {
      onOpenChange(false);
      toast.success(`${count} removed`);
      await onRemoved?.();
    },
    onError: (error) => {
      toast.error(errorMessage(error, "We couldn't remove every guest."));
    },
    // Some may have gone even when one failed.
    onSettled: async () => {
      await refresh();
    },
  });
  const confirm = () => {
    removeAll.mutate(guests);
  };

  return (
    <AlertDialog onOpenChange={onOpenChange} open={open}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove {count}?</AlertDialogTitle>
          <AlertDialogDescription>
            {guests.some(hasSentMeeting)
              ? "Any sent meeting is cancelled, and we email them that it is cancelled. Their links stop working."
              : "Their bookings and links stop working. Any draft meeting for them is dropped."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>
            {guests.length === 1 ? "Keep guest" : "Keep guests"}
          </AlertDialogCancel>
          <AlertDialogAction
            disabled={removeAll.isPending}
            onClick={confirm}
            variant="destructive"
          >
            {removeAll.isPending ? <Spinner /> : null}
            {guests.length === 1 ? "Remove guest" : "Remove guests"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
