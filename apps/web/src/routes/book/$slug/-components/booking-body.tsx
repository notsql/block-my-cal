import { EventAccess, EventStatus } from "@bmc/models/event";
import { BookingLayout } from "@/components/booking/booking-layout";
import { BookingNotice } from "@/components/booking/booking-notice";
import type { PublicEvent } from "@/components/booking/booking-types";
import { isTakingChoices } from "@/components/booking/slot-days";
import { BookingForm } from "./booking-form";

export const BookingBody = ({
  event,
  localTimeZone,
}: {
  event: PublicEvent;
  localTimeZone: string;
}) => {
  if (event.access === EventAccess.InviteOnly) {
    return (
      <BookingLayout event={event}>
        <BookingNotice title="This event is by invitation">
          Use the link in your invitation email to choose your times.
        </BookingNotice>
      </BookingLayout>
    );
  }

  if (!isTakingChoices(event, new Date())) {
    return (
      <BookingLayout event={event}>
        <BookingNotice title="This event is not taking bookings">
          {event.status === EventStatus.Open
            ? "The deadline for choices has passed."
            : "The organiser isn't taking bookings right now."}
        </BookingNotice>
      </BookingLayout>
    );
  }

  return <BookingForm event={event} localTimeZone={localTimeZone} />;
};
