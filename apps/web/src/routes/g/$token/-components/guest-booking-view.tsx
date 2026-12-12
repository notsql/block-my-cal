import { Card, CardContent } from "@bmc/ui/components/card";

import { BookingHeader } from "@/components/booking/booking-header";
import type { PublicEvent } from "@/components/booking/booking-types";

import { GuestBookingBody } from "./guest-booking-body";
import type { GuestBooking } from "./guest-booking-types";

export const GuestBookingView = ({
  booking,
  event,
  localTimeZone,
  token,
}: {
  booking: GuestBooking;
  event: PublicEvent;
  localTimeZone: string;
  token: string;
}) => (
  // Visible overflow lets the times form's bar stick to the screen's bottom edge.
  <Card className="w-full max-w-2xl gap-6 overflow-visible py-8">
    <BookingHeader event={event} />
    <CardContent className="px-6 sm:px-8">
      <GuestBookingBody
        booking={booking}
        event={event}
        localTimeZone={localTimeZone}
        token={token}
      />
    </CardContent>
  </Card>
);
