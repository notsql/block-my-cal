import { CardContent } from "@bmc/ui/components/card";
import { BookingHeader } from "@/components/booking/booking-header";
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
    <BookingHeader event={event} />
    <CardContent className="px-4 sm:px-8">
      <BookingBody event={event} localTimeZone={localTimeZone} />
    </CardContent>
  </GuestCard>
);
