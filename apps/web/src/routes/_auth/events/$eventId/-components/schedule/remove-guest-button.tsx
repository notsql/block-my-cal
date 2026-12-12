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
  AlertDialogTrigger,
} from "@bmc/ui/components/alert-dialog";
import { Button } from "@bmc/ui/components/button";
import { useMutation } from "@tanstack/react-query";
import { UserMinusIcon } from "lucide-react";
import { toast } from "sonner";

import { WithTooltip } from "@/components/with-tooltip";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import type { Guest } from "./guest-types";
import { useRefreshGuests } from "./use-refresh-guests";

// A guest who was sent a meeting hears that it is off; a draft was never theirs to know.
const hasSentMeeting = (guest: Guest): boolean =>
  guest.status === GuestStatus.Sent || guest.status === GuestStatus.Accepted;

export const RemoveGuestButton = ({ guest }: { guest: Guest }) => {
  const refresh = useRefreshGuests();
  const removeGuest = useMutation(
    orpc.guest.remove.mutationOptions({
      onSuccess: async () => {
        await refresh();
        toast.success(`${guest.name} removed`);
      },
      onError: (error) => {
        toast.error(errorMessage(error, "We couldn't remove the guest."));
      },
    })
  );
  const confirm = () => {
    removeGuest.mutate({ eventId: guest.eventId, guestId: guest.id });
  };

  return (
    <AlertDialog>
      <WithTooltip label={`Remove ${guest.name}`}>
        <AlertDialogTrigger
          render={
            <Button
              aria-label={`Remove ${guest.name}`}
              size="icon"
              variant="ghost"
            />
          }
        >
          <UserMinusIcon aria-hidden="true" />
        </AlertDialogTrigger>
      </WithTooltip>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove {guest.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            {hasSentMeeting(guest)
              ? "Their meeting is cancelled, and we email them that it is cancelled. Their link stops working."
              : "Their booking and link stop working. Any draft meeting for them is dropped."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep guest</AlertDialogCancel>
          <AlertDialogAction onClick={confirm} variant="destructive">
            Remove guest
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
