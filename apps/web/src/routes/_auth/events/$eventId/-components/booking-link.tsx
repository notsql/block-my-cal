import { EventAccess, EventStatus } from "@bmc/models/event";
import { Button } from "@bmc/ui/components/button";
import { CopyIcon } from "lucide-react";

import { bookingUrl, copyBookingLink } from "./copy-booking-link";
import type { EventDetail } from "./event-detail";

export const BookingLink = ({ event }: { event: EventDetail }) => {
  if (event.access !== EventAccess.Open) {
    return (
      <p className="text-muted-foreground text-sm">
        Each guest you invite gets their own link by email.
      </p>
    );
  }

  const url = bookingUrl(event.publicSlug);
  const copy = async () => {
    await copyBookingLink(url);
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <p className="bg-muted/50 min-w-0 flex-1 truncate rounded-md border px-2.5 py-1.5 text-sm select-all">
          {url}
        </p>
        <Button onClick={copy} variant="outline">
          <CopyIcon aria-hidden="true" />
          Copy link
        </Button>
      </div>
      {event.status === EventStatus.Draft ? (
        <p className="text-muted-foreground text-sm">
          Works once you open bookings.
        </p>
      ) : null}
    </div>
  );
};
