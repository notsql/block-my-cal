import { CardHeader, CardTitle } from "@bmc/ui/components/card";

import type { PublicEvent } from "./booking-types";
import { EventDetails } from "./event-details";

interface BookingHeaderProps {
  event: PublicEvent;
  // Its facts, under its name.
  showsDetails?: boolean;
  titleAs?: "h1" | "p";
}

export const BookingHeader = ({
  event,
  showsDetails = true,
  titleAs: Title = "h1",
}: BookingHeaderProps) => (
  <CardHeader className="gap-3 px-4 sm:px-8">
    <CardTitle>
      <Title className="text-2xl font-semibold tracking-tight text-balance">
        {event.name}
      </Title>
    </CardTitle>
    {showsDetails ? <EventDetails event={event} /> : null}
  </CardHeader>
);
