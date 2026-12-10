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
import { toast } from "sonner";

import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import { useRefreshBooking } from "./use-refresh-booking";

export const CancelBookingButton = ({
  hasMeeting,
  token,
}: {
  hasMeeting: boolean;
  token: string;
}) => {
  const refresh = useRefreshBooking();
  const cancel = useMutation(
    orpc.guestBooking.cancel.mutationOptions({
      onSuccess: async () => {
        await refresh();
        toast.success("Booking cancelled");
      },
      onError: (error) => {
        toast.error(errorMessage(error, "We couldn't cancel your booking."));
      },
    })
  );
  const confirm = () => {
    cancel.mutate({ token });
  };

  return (
    <AlertDialog>
      <AlertDialogTrigger render={<Button variant="outline" />}>
        Cancel booking
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Cancel your booking?</AlertDialogTitle>
          <AlertDialogDescription>
            {hasMeeting
              ? "You leave the meeting you were sent, and we email you to confirm."
              : "Your times are withdrawn and you won't be given a meeting."}{" "}
            This cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep booking</AlertDialogCancel>
          <AlertDialogAction
            disabled={cancel.isPending}
            onClick={confirm}
            variant="destructive"
          >
            {cancel.isPending ? <Spinner /> : null}
            Cancel booking
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
