import type { ScheduleResult } from "@bmc/models/meeting";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";

import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import { guestCount } from "./guest-count";
import { useRefreshMeetings } from "./use-refresh-meetings";

// A guest tried again is not emailed again, so the wording cannot say they just were.
const announce = ({ scheduled, unplaced }: ScheduleResult) => {
  const stuck = `${guestCount(unplaced)} couldn't be placed: none of their times are free any more. We email each guest once when this happens.`;

  if (scheduled === 0) {
    toast.warning("No one could be placed", { description: stuck });
    return;
  }

  const drafted = `Drafted meetings for ${guestCount(scheduled)}`;

  if (unplaced > 0) {
    toast.warning(drafted, { description: stuck });
    return;
  }

  toast.success(drafted, { description: "Check them, then send." });
};

// Drafts a meeting for each of the given waiting guests, as their bookings would have.
export const useScheduleGuests = (
  eventId: string,
  onScheduled?: () => void
) => {
  const refresh = useRefreshMeetings();
  const schedule = useMutation(
    orpc.meeting.scheduleGuests.mutationOptions({
      onSuccess: async (result) => {
        await refresh();
        announce(result);
        onScheduled?.();
      },
      onError: (error) => {
        toast.error(errorMessage(error, "We couldn't schedule the guests."));
      },
    })
  );

  return {
    pending: schedule.isPending,
    run: (guestIds: string[]) => {
      if (schedule.isPending) {
        return;
      }

      schedule.mutate({ eventId, guestIds });
    },
  };
};
