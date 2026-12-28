import { GuestStatus } from "@bmc/models/guest";

import { BookingSteps } from "@/components/booking/booking-steps";

import type { GuestBooking } from "./guest-booking-types";

const LABELS = ["Times sent", "Meeting ready", "Confirmed"];
const TIMES_SENT = 0;
const MEETING_READY = 1;
const CONFIRMED = 2;

const currentOf = ({ meeting, status }: GuestBooking): number => {
  if (meeting === null) {
    return TIMES_SENT;
  }

  return status === GuestStatus.Accepted ? CONFIRMED : MEETING_READY;
};

// How far a booking has got, as the steps of the booking form show how far that has.
export const StatusSteps = ({ booking }: { booking: GuestBooking }) => (
  <BookingSteps current={currentOf(booking)} labels={LABELS} />
);
