import { GuestStatus } from "@bmc/models/guest";
import { Navigate } from "@tanstack/react-router";

import { BookingLayout } from "@/components/booking/booking-layout";
import type { PublicEvent } from "@/components/booking/booking-types";
import { hasQuestions } from "@/components/booking/form-answers";
import { GuestCard } from "@/components/booking/guest-card";

import type { GuestBooking } from "../../-components/guest-booking-types";
import { GuestAnswers } from "./guest-answers";

// An invited guest gives their first answers with their times, on the main page.
const NO_ANSWERS_PAGE: GuestStatus[] = [
  GuestStatus.Cancelled,
  GuestStatus.Invited,
];

export const GuestAnswersView = ({
  booking,
  event,
  token,
}: {
  booking: GuestBooking;
  event: PublicEvent;
  token: string;
}) => {
  if (NO_ANSWERS_PAGE.includes(booking.status) || !hasQuestions(event.form)) {
    return <Navigate params={{ token }} replace to="/g/$token" />;
  }

  return (
    <GuestCard>
      <BookingLayout event={event}>
        <GuestAnswers booking={booking} event={event} token={token} />
      </BookingLayout>
    </GuestCard>
  );
};
