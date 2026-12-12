import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";

import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import type { Meeting } from "./meeting-types";
import { useRefreshMeetings } from "./use-refresh-meetings";

// Puts one member in another's seat on the panel, or in an empty one when there is no
// one to replace; the server checks they are free.
export const useSwapHost = (meeting: Meeting) => {
  const refresh = useRefreshMeetings();
  const swap = useMutation(
    orpc.meetingEdit.swapHost.mutationOptions({
      onSuccess: async () => {
        await refresh();
        toast.success("Interviewer changed");
      },
      onError: (error) => {
        toast.error(errorMessage(error, "We couldn't change the interviewer."));
      },
    })
  );

  return {
    pending: swap.isPending,
    run: (fromMemberId: string | undefined, toMemberId: string) => {
      swap.mutate({
        eventId: meeting.eventId,
        meetingId: meeting.id,
        ...(fromMemberId === undefined ? {} : { fromMemberId }),
        toMemberId,
      });
    },
  };
};
