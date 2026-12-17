import type { ScheduleResult } from "@bmc/models/meeting";
import { Button } from "@bmc/ui/components/button";
import { Spinner } from "@bmc/ui/components/spinner";
import { useMutation } from "@tanstack/react-query";
import { CalendarCheckIcon } from "lucide-react";
import { toast } from "sonner";

import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import { useRefreshMeetings } from "./use-refresh-meetings";

const plural = new Intl.PluralRules("en-GB");

const guestCount = (count: number): string =>
  plural.select(count) === "one" ? "1 guest" : `${count} guests`;

const label = (waiting: number): string =>
  plural.select(waiting) === "one"
    ? "Schedule 1 waiting guest"
    : `Schedule ${waiting} waiting guests`;

const announce = ({ scheduled, unplaced }: ScheduleResult) => {
  const stuck = `${guestCount(unplaced)} couldn't be placed: none of their times are free any more. They've been emailed.`;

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

// Drafts a meeting for every guest waiting for one, as their bookings would have. With no
// one waiting there is nothing to offer.
export const ScheduleAllButton = ({
  eventId,
  waiting,
}: {
  eventId: string;
  waiting: number;
}) => {
  const refresh = useRefreshMeetings();
  const schedule = useMutation(
    orpc.meeting.scheduleAll.mutationOptions({
      onSuccess: async (result) => {
        await refresh();
        announce(result);
      },
      onError: (error) => {
        toast.error(errorMessage(error, "We couldn't schedule the guests."));
      },
    })
  );

  const run = () => {
    schedule.mutate({ eventId });
  };

  if (waiting === 0) {
    return null;
  }

  return (
    <Button disabled={schedule.isPending} onClick={run}>
      {schedule.isPending ? (
        <Spinner aria-hidden="true" />
      ) : (
        <CalendarCheckIcon aria-hidden="true" />
      )}
      {label(waiting)}
    </Button>
  );
};
