import { EventAccess, EventStatus } from "@bmc/models/event";
import { Button } from "@bmc/ui/components/button";

import { CopyIcon } from "@/components/copy-icon";
import { useCopied } from "@/components/use-copied";

import { bookingUrl, copyBookingLink } from "./copy-booking-link";
import type { EventDetail } from "./event-detail";

export const BookingLink = ({ event }: { event: EventDetail }) => {
  const { isCopied, showCopied } = useCopied();

  if (event.access !== EventAccess.Open) {
    return (
      <p className="text-muted-foreground text-sm">
        Each guest you invite gets their own link by email.
      </p>
    );
  }

  // A draft's link only says it isn't published, so there is nothing to share yet.
  if (event.status === EventStatus.Draft) {
    return (
      <p className="text-muted-foreground text-sm">
        Open bookings to get the link.
      </p>
    );
  }

  const url = bookingUrl(event.publicSlug);
  const copy = async () => {
    if (await copyBookingLink(url)) {
      showCopied();
    }
  };

  return (
    <div className="flex items-center gap-2">
      <p className="border-input bg-background min-w-0 flex-1 truncate rounded-md border px-2.5 py-1.75 text-sm shadow-xs select-all">
        {url}
      </p>
      <Button
        onClick={copy}
        variant={event.status === EventStatus.Open ? "default" : "outline"}
      >
        <CopyIcon isCopied={isCopied} />
        Copy link
      </Button>
    </div>
  );
};
