import { EventAccess, EventStatus } from "@bmc/models/event";
import { Button } from "@bmc/ui/components/button";
import { CopyIcon, InboxIcon } from "lucide-react";

import { bookingUrl, copyBookingLink } from "../copy-booking-link";
import type { EventDetail } from "../event-detail";
import { noResponsesHint } from "./no-responses-hint";
import { ScheduleEmpty } from "./schedule-empty";

// In place of the table or list before the event has any guests. The booking link is
// offered only while guests can book with it.
export const NoResponses = ({ event }: { event: EventDetail }) => {
  const canShare =
    event.access === EventAccess.Open && event.status === EventStatus.Open;

  const copy = async () => {
    await copyBookingLink(bookingUrl(event.publicSlug));
  };

  return (
    <ScheduleEmpty
      action={
        canShare ? (
          <Button onClick={copy} variant="outline">
            <CopyIcon aria-hidden="true" />
            Copy booking link
          </Button>
        ) : undefined
      }
      hint={noResponsesHint(event)}
      icon={InboxIcon}
      title="No responses yet"
    />
  );
};
