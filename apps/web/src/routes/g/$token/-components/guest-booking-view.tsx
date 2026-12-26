import { CardContent } from "@bmc/ui/components/card";

import { BookingHeader } from "@/components/booking/booking-header";
import type { PublicEvent } from "@/components/booking/booking-types";
import { GuestCard } from "@/components/booking/guest-card";

import { isChoosingTimes } from "./booking-steps";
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
  <GuestCard>
    <BookingHeader
      event={event}
      showsDetails={!isChoosingTimes(booking, event)}
    />
    <CardContent className="px-4 sm:px-8">
      <GuestBookingBody
        booking={booking}
        event={event}
        localTimeZone={localTimeZone}
        token={token}
      />
    </CardContent>
  </GuestCard>
);
