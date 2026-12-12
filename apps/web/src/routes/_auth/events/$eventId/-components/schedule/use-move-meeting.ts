import { MeetingStatus } from "@bmc/models/meeting";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import type { Meeting } from "./meeting-types";
import { moveWarnings } from "./move-warnings";
import { useRefreshMeetings } from "./use-refresh-meetings";

export interface MeetingMove {
  roomId: string | null;
  startsAt: Date;
}

// Changes a meeting's time or room. A sent meeting asks first: its guests must accept again.
export const useMoveMeeting = (meeting: Meeting) => {
  const refresh = useRefreshMeetings();
  const [confirming, setConfirming] = useState<MeetingMove | null>(null);
  const move = useMutation(
    orpc.meetingEdit.move.mutationOptions({
      onSuccess: async ({ warnings }) => {
        await refresh();

        if (warnings.length === 0) {
          toast.success("Meeting moved");
          return;
        }

        toast.warning("Meeting moved, but check it", {
          description: moveWarnings(warnings),
        });
      },
      onError: (error) => {
        toast.error(errorMessage(error, "We couldn't move the meeting."));
      },
    })
  );

  const run = (change: MeetingMove) => {
    move.mutate({ eventId: meeting.eventId, meetingId: meeting.id, ...change });
  };

  return {
    pending: move.isPending,
    confirming: confirming !== null,
    request: (change: MeetingMove) => {
      if (meeting.status === MeetingStatus.Sent) {
        setConfirming(change);
        return;
      }

      run(change);
    },
    confirm: () => {
      if (confirming === null) {
        return;
      }

      run(confirming);
      setConfirming(null);
    },
    changeConfirming: (open: boolean) => {
      if (!open) {
        setConfirming(null);
      }
    },
  };
};
