import { MeetingStatus } from "@bmc/models/meeting";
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

import type { Meeting } from "./meeting-types";
import { useRefreshMeetings } from "./use-refresh-meetings";
import { useShowMeetingStatus } from "./use-show-meeting-status";

export const CancelMeetingDialog = ({
  meeting,
  onOpenChange,
  open,
}: {
  meeting: Meeting;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}) => {
  const refresh = useRefreshMeetings();
  const showStatus = useShowMeetingStatus();
  const cancel = useMutation(
    orpc.meeting.cancel.mutationOptions({
      onMutate: async ({ eventId, meetingId }) =>
        await showStatus(eventId, [meetingId], MeetingStatus.Cancelled),
      onSuccess: () => {
        onOpenChange(false);
        toast.success("Meeting cancelled");
      },
      onError: (error, _cancelling, undo) => {
        undo?.();
        toast.error(errorMessage(error, "We couldn't cancel the meeting."));
      },
      onSettled: refresh,
    })
  );
  const confirm = () => {
    cancel.mutate({ eventId: meeting.eventId, meetingId: meeting.id });
  };

  return (
    <AlertDialog onOpenChange={onOpenChange} open={open}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Cancel this meeting?</AlertDialogTitle>
          <AlertDialogDescription>
            {meeting.status === MeetingStatus.Sent
              ? "We email its guests and hosts that it is cancelled."
              : "We email its guests that it is cancelled. Its hosts were never sent it, so they hear nothing."}{" "}
            This cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep meeting</AlertDialogCancel>
          <AlertDialogAction
            disabled={cancel.isPending}
            onClick={confirm}
            variant="destructive"
          >
            {cancel.isPending ? <Spinner /> : null}
            Cancel meeting
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
