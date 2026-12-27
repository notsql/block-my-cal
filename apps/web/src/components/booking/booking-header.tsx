import { CardHeader, CardTitle } from "@bmc/ui/components/card";

import type { PublicEvent } from "./booking-types";

interface BookingHeaderProps {
  event: PublicEvent;
  titleAs?: "h1" | "p";
}

export const BookingHeader = ({
  event,
  titleAs: Title = "h1",
}: BookingHeaderProps) => (
  <CardHeader className="px-4 sm:px-8">
    <CardTitle>
      <Title className="text-2xl font-semibold tracking-tight text-balance">
        {event.name}
      </Title>
    </CardTitle>
  </CardHeader>
);
