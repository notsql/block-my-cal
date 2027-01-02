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
  AlertDialogTrigger,
} from "@bmc/ui/components/alert-dialog";
import { Button } from "@bmc/ui/components/button";
import { Spinner } from "@bmc/ui/components/spinner";
import { useMutation } from "@tanstack/react-query";
import { SendIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import { meetingCount } from "./filter-meetings";
import { useRefreshMeetings } from "./use-refresh-meetings";
import { useShowMeetingStatus } from "./use-show-meeting-status";

export const SendMeetingsDialog = ({
  eventId,
  meetingIds,
  onSent,
  short = false,
}: {
  eventId: string;
  meetingIds: string[];
  onSent: () => void;
  // Just "Send" on the button, still named in full to screen readers.
  short?: boolean;
}) => {
  const [open, setOpen] = useState(false);
  const refresh = useRefreshMeetings();
  const showStatus = useShowMeetingStatus();
  const count = meetingCount(meetingIds.length);
  const send = useMutation(
    orpc.meeting.send.mutationOptions({
      onMutate: async (sending) =>
        await showStatus(
          sending.eventId,
          sending.meetingIds,
          MeetingStatus.Sent
        ),
      onSuccess: () => {
        setOpen(false);
        onSent();
        toast.success(`${count} sent`);
      },
      onError: (error, _sending, undo) => {
        undo?.();
        toast.error(errorMessage(error, "We couldn't send the meetings."));
      },
      onSettled: refresh,
    })
  );
  const label = meetingIds.length === 0 ? "Send meetings" : `Send ${count}`;
  const text = short ? "Send" : label;

  const confirm = () => {
    send.mutate({ eventId, meetingIds });
  };

  return (
    <AlertDialog onOpenChange={setOpen} open={open}>
      <AlertDialogTrigger
        render={
          <Button
            aria-label={short ? label : undefined}
            disabled={meetingIds.length === 0}
          />
        }
      >
        <SendIcon aria-hidden="true" />
        {text}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Send {count}?</AlertDialogTitle>
          <AlertDialogDescription>
            Guests who haven't had their invite are emailed the time and a link
            to accept it. Hosts are emailed too, unless their meeting was
            already sent. You can still cancel a meeting or find it a new panel
            afterwards.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Not now</AlertDialogCancel>
          <AlertDialogAction disabled={send.isPending} onClick={confirm}>
            {send.isPending ? <Spinner /> : null}
            Send
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
