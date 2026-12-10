import { EventAccess, EventStatus } from "@bmc/models/event";
import { Button } from "@bmc/ui/components/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@bmc/ui/components/item";
import { CopyIcon } from "lucide-react";

import { bookingUrl, copyBookingLink } from "./copy-booking-link";
import type { EventDetail } from "./event-detail";

export const BookingLink = ({ event }: { event: EventDetail }) => {
  if (event.access !== EventAccess.Open) {
    return (
      <Item variant="muted">
        <ItemContent>
          <ItemTitle>Booking links</ItemTitle>
          <ItemDescription>
            Each guest you invite gets their own link by email.
          </ItemDescription>
        </ItemContent>
      </Item>
    );
  }

  const url = bookingUrl(event.publicSlug);
  const copy = async () => {
    await copyBookingLink(url);
  };

  return (
    <Item variant="outline">
      <ItemContent className="min-w-0">
        <ItemTitle>Booking link</ItemTitle>
        <ItemDescription className="truncate select-all">{url}</ItemDescription>
        {event.status === EventStatus.Draft ? (
          <ItemDescription>Works once you open bookings.</ItemDescription>
        ) : null}
      </ItemContent>
      <ItemActions>
        <Button onClick={copy} variant="outline">
          <CopyIcon aria-hidden="true" />
          Copy link
        </Button>
      </ItemActions>
    </Item>
  );
};
