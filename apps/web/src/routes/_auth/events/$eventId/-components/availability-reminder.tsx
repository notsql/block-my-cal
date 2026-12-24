import { MemberRole } from "@bmc/models/event-member";
import { Alert, AlertDescription, AlertTitle } from "@bmc/ui/components/alert";
import { buttonVariants } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { CalendarClockIcon } from "lucide-react";

import { orpc } from "@/utils/orpc";

import type { EventDetail } from "./event-detail";

// Guests can only book hosts, so a host who has not marked any time free is never offered.
export const AvailabilityReminder = ({
  event,
  userId,
}: {
  event: EventDetail;
  userId: string;
}) => {
  const isHost = event.role === MemberRole.Host;
  const members = useQuery({
    ...orpc.eventMember.list.queryOptions({ input: { eventId: event.id } }),
    enabled: isHost,
  });
  const own = members.data?.find((member) => member.userId === userId);
  const blocks = useQuery({
    ...orpc.availabilityBlock.list.queryOptions({
      input: { eventId: event.id, owner: { memberId: own?.id ?? "" } },
    }),
    enabled: own !== undefined,
  });

  if (blocks.data === undefined || blocks.data.length > 0) {
    return null;
  }

  return (
    // A standing reminder, not an interruption, so screen readers hear it politely.
    <Alert className="mb-6" role="status">
      <CalendarClockIcon aria-hidden="true" />
      <AlertTitle>Set your availability</AlertTitle>
      <AlertDescription>
        Guests can't book time with you until you mark when you're free.
      </AlertDescription>
      <div className="col-start-2 mt-2">
        <Link
          className={cn(buttonVariants({ size: "sm", variant: "outline" }))}
          params={{ eventId: event.id }}
          to="/events/$eventId/availability"
        >
          Set availability
        </Link>
      </div>
    </Alert>
  );
};
