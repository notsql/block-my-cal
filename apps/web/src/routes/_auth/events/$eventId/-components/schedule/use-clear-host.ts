import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";

import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import type { Meeting } from "./meeting-types";
import { useRefreshMeetings } from "./use-refresh-meetings";

// Takes a host off the panel, leaving their seat empty.
export const useClearHost = (meeting: Meeting) => {
  const refresh = useRefreshMeetings();
  const clear = useMutation(
    orpc.meetingEdit.clearHost.mutationOptions({
      onSuccess: async () => {
        await refresh();
        toast.success("Interviewer cleared");
      },
      onError: (error) => {
        toast.error(errorMessage(error, "We couldn't clear the interviewer."));
      },
    })
  );

  return {
    pending: clear.isPending,
    run: (memberId: string | undefined) => {
      if (memberId === undefined) {
        return;
      }

      clear.mutate({
        eventId: meeting.eventId,
        meetingId: meeting.id,
        memberId,
      });
    },
  };
};
