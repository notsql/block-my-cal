import { EventAccess, EventStatus } from "@bmc/models/event";
import { Button } from "@bmc/ui/components/button";
import { InboxIcon } from "lucide-react";

import { CopyIcon } from "@/components/copy-icon";
import { useCopied } from "@/components/use-copied";

import { bookingUrl, copyBookingLink } from "../copy-booking-link";
import type { EventDetail } from "../event-detail";
import { noResponsesHint } from "./no-responses-hint";
import { ScheduleEmpty } from "./schedule-empty";

// In place of the table or list before the event has any guests. The booking link is
// offered only while guests can book with it.
export const NoResponses = ({ event }: { event: EventDetail }) => {
  const { isCopied, showCopied } = useCopied();
  const canShare =
    event.access === EventAccess.Open && event.status === EventStatus.Open;

  const copy = async () => {
    if (await copyBookingLink(bookingUrl(event.publicSlug))) {
      showCopied();
    }
  };

  return (
    <ScheduleEmpty
      action={
        canShare ? (
          <Button onClick={copy} variant="outline">
            <CopyIcon isCopied={isCopied} />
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
