import type { PublicEvent } from "@/components/booking/booking-types";
import { GuestCard } from "@/components/booking/guest-card";
import { BookingBody } from "./booking-body";

export const BookingContent = ({
  event,
  localTimeZone,
}: {
  event: PublicEvent;
  localTimeZone: string;
}) => (
  <GuestCard>
    <BookingBody event={event} localTimeZone={localTimeZone} />
  </GuestCard>
);
