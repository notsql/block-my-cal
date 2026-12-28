import { GuestStatus } from "@bmc/models/guest";

import type { PublicEvent } from "@/components/booking/booking-types";

import { isChoosingTimes, needsTimes } from "./booking-steps";
import { CancelRow } from "./cancel-row";
import { ChooseTimes } from "./choose-times";
import type { GuestBooking } from "./guest-booking-types";
import { MeetingBooking } from "./meeting-booking";
import { StatusPanel } from "./status-panel";
import { WaitingBooking } from "./waiting-booking";

export const GuestBookingBody = ({
  booking,
  event,
  localTimeZone,
  token,
}: {
  booking: GuestBooking;
  event: PublicEvent;
  localTimeZone: string;
  token: string;
}) => {
  const shared = { booking, event, localTimeZone, token };

  if (booking.status === GuestStatus.Cancelled) {
    return (
      <StatusPanel
        description="You won't be given a meeting. If this was a mistake, reply to any of our emails to reach the organiser."
        title="Your booking is cancelled"
      />
    );
  }

  if (booking.meeting !== null) {
    return <MeetingBooking {...shared} meeting={booking.meeting} />;
  }

  if (isChoosingTimes(booking, event)) {
    return <ChooseTimes {...shared} />;
  }

  if (needsTimes(booking)) {
    return (
      <div className="flex flex-col gap-4">
        <StatusPanel
          description="This event has stopped taking choices, so we can't take your times now."
          title="Choices are closed"
        />
        <CancelRow token={token} />
      </div>
    );
  }

  return <WaitingBooking {...shared} />;
};
