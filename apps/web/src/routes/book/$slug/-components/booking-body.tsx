import { EventAccess, EventStatus } from "@bmc/models/event";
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
      <BookingNotice title="This event is by invitation">
        Use the link in your invitation email to choose your times.
      </BookingNotice>
    );
  }

  if (!isTakingChoices(event, new Date()) || event.teams.length === 0) {
    return (
      <BookingNotice title="This event is not taking bookings">
        {event.status === EventStatus.Open && event.teams.length > 0
          ? "The deadline for choices has passed."
          : "The organiser isn't taking bookings right now."}
      </BookingNotice>
    );
  }

  return <BookingForm event={event} localTimeZone={localTimeZone} />;
};
