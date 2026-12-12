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
import { Spinner } from "@bmc/ui/components/spinner";
import { useMutation } from "@tanstack/react-query";
import { UserMinusIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import type { Guest } from "./guest-types";
import { useRefreshGuests } from "./use-refresh-guests";

// A guest who was sent a meeting hears that it is off; a draft was never theirs to know.
const hasSentMeeting = (guest: Guest): boolean =>
  guest.status === GuestStatus.Sent || guest.status === GuestStatus.Accepted;

const plural = new Intl.PluralRules("en-GB");

const guestCount = (count: number): string =>
  plural.select(count) === "one" ? "1 guest" : `${count} guests`;

// Removes the ticked guests, each with their own request, after one confirmation.
export const RemoveGuestsDialog = ({
  guests,
  onRemoved,
}: {
  guests: Guest[];
  onRemoved: () => void;
}) => {
  const [open, setOpen] = useState(false);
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
    onSuccess: () => {
      setOpen(false);
      onRemoved();
      toast.success(`${count} removed`);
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
    <AlertDialog onOpenChange={setOpen} open={open}>
      <AlertDialogTrigger
        render={<Button disabled={guests.length === 0} variant="outline" />}
      >
        <UserMinusIcon aria-hidden="true" />
        {guests.length === 0 ? "Remove guests" : `Remove ${count}`}
      </AlertDialogTrigger>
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
