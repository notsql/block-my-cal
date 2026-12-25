import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@bmc/ui/components/alert";
import { buttonVariants } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";
import { Link } from "@tanstack/react-router";
import { TriangleAlertIcon } from "lucide-react";

import type { EventDetail } from "./event-detail";
import { useAvailabilityUnset } from "./use-availability-unset";

// Guests can book any member, organisers included, but one who has not marked any time free is never offered.
export const AvailabilityReminder = ({
  event,
  userId,
}: {
  event: EventDetail;
  userId: string;
}) => {
  const isUnset = useAvailabilityUnset(event, userId);

  if (!isUnset) {
    return null;
  }

  return (
    // A standing reminder, not an interruption, so screen readers hear it politely.
    <Alert
      className="border-warning/50 bg-warning-tint mb-6 max-sm:has-data-[slot=alert-action]:pr-4 sm:has-data-[slot=alert-action]:pr-40"
      role="status"
    >
      <TriangleAlertIcon aria-hidden="true" />
      <AlertTitle>Set your availability</AlertTitle>
      <AlertDescription>
        Guests can't book time with you until you mark when you're free.
      </AlertDescription>
      <AlertAction className="max-sm:static max-sm:col-start-2 max-sm:mt-2 sm:inset-y-0 sm:flex sm:items-center">
        <Link
          className={cn(buttonVariants({ size: "sm", variant: "outline" }))}
          params={{ eventId: event.id }}
          to="/events/$eventId/availability"
        >
          Set availability
        </Link>
      </AlertAction>
    </Alert>
  );
};
