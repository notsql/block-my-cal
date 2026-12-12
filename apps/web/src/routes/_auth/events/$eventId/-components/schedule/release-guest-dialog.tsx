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

import type { Meeting, MeetingGuest } from "./meeting-types";
import { useRefreshMeetings } from "./use-refresh-meetings";

export const ReleaseGuestDialog = ({
  guest,
  meeting,
  onClose,
}: {
  guest: MeetingGuest | null;
  meeting: Meeting;
  onClose: () => void;
}) => {
  const refresh = useRefreshMeetings();
  const release = useMutation(
    orpc.meeting.release.mutationOptions({
      onSuccess: async () => {
        await refresh();
        toast.success(`${guest?.name ?? "Guest"} released`);
        onClose();
      },
      onError: (error) => {
        toast.error(errorMessage(error, "We couldn't release the guest."));
      },
    })
  );
  const confirm = () => {
    if (guest === null) {
      return;
    }

    release.mutate({
      eventId: meeting.eventId,
      meetingId: meeting.id,
      guestId: guest.id,
    });
  };
  const handleOpenChange = (open: boolean) => {
    if (!open) {
      onClose();
    }
  };

  return (
    <AlertDialog onOpenChange={handleOpenChange} open={guest !== null}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Release {guest?.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            They leave this meeting, and we email them a new link to choose
            another time.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep guest</AlertDialogCancel>
          <AlertDialogAction
            disabled={release.isPending}
            onClick={confirm}
            variant="destructive"
          >
            {release.isPending ? <Spinner /> : null}
            Release guest
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
