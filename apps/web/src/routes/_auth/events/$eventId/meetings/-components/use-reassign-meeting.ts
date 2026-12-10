import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";

import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import type { Meeting } from "./meeting-types";
import { useRefreshMeetings } from "./use-refresh-meetings";

// Forms the panel and picks the room again at the same time, as booking would.
export const useReassignMeeting = (meeting: Meeting) => {
  const refresh = useRefreshMeetings();
  const reassign = useMutation(
    orpc.meetingEdit.reassign.mutationOptions({
      onSuccess: async () => {
        await refresh();
        toast.success("New panel found");
      },
      onError: (error) => {
        toast.error(errorMessage(error, "We couldn't find a new panel."));
      },
    })
  );

  return {
    pending: reassign.isPending,
    run: () => {
      reassign.mutate({ eventId: meeting.eventId, meetingId: meeting.id });
    },
  };
};
