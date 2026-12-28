import { BookingLayout } from "@/components/booking/booking-layout";
import type { PublicEvent } from "@/components/booking/booking-types";
import { GuestCard } from "@/components/booking/guest-card";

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
    <BookingLayout event={event}>
      <GuestBookingBody
        booking={booking}
        event={event}
        localTimeZone={localTimeZone}
        token={token}
      />
    </BookingLayout>
  </GuestCard>
);
