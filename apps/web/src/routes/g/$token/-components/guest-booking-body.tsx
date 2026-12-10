import { GuestStatus } from "@bmc/models/guest";
import { Button } from "@bmc/ui/components/button";
import { useState } from "react";

import type { PublicEvent } from "@/components/booking/booking-types";

import { AcceptMeetingButton } from "./accept-meeting-button";
import { canChangeTimes, whatHappensNext } from "./booking-steps";
import { BookingSummary } from "./booking-summary";
import { CancelBookingButton } from "./cancel-booking-button";
import { ChangeTimesForm } from "./change-times-form";
import { ChooseTimes } from "./choose-times";
import type { GuestBooking } from "./guest-booking-types";
import { MeetingSummary } from "./meeting-summary";
import { StatusPanel } from "./status-panel";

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
  const [changing, setChanging] = useState(false);
  const canChange = canChangeTimes(booking.status, event);
  const startChanging = () => {
    setChanging(true);
  };
  const stopChanging = () => {
    setChanging(false);
  };

  if (booking.status === GuestStatus.Cancelled) {
    return (
      <StatusPanel
        description="You won't be given a meeting. If this was a mistake, reply to any of our emails to reach the organiser."
        title="Your booking is cancelled"
      />
    );
  }

  if (booking.meeting !== null) {
    const isAccepted = booking.status === GuestStatus.Accepted;

    return (
      <StatusPanel
        actions={
          <>
            {isAccepted ? null : <AcceptMeetingButton token={token} />}
            <CancelBookingButton hasMeeting token={token} />
          </>
        }
        description={
          isAccepted
            ? "We've told your hosts you're coming. See you there."
            : "Accept it to let your hosts know you're coming."
        }
        title={isAccepted ? "You're confirmed" : "Your meeting is ready"}
      >
        <MeetingSummary meeting={booking.meeting} timeZone={localTimeZone} />
      </StatusPanel>
    );
  }

  const needsTimes =
    booking.status === GuestStatus.Invited ||
    booking.status === GuestStatus.Unassigned;

  if (needsTimes && canChange) {
    return (
      <ChooseTimes
        booking={booking}
        event={event}
        localTimeZone={localTimeZone}
        token={token}
      />
    );
  }

  if (changing && canChange) {
    return (
      <div className="flex flex-col gap-8">
        <StatusPanel
          description="Your new times replace the ones you picked before."
          title="Change your times"
        />
        <ChangeTimesForm
          booking={booking}
          event={event}
          localTimeZone={localTimeZone}
          onKeep={stopChanging}
          token={token}
        />
      </div>
    );
  }

  if (needsTimes) {
    return (
      <StatusPanel
        actions={<CancelBookingButton hasMeeting={false} token={token} />}
        description="This event has stopped taking choices, so we can't take your times now."
        title="Choices are closed"
      />
    );
  }

  return (
    <StatusPanel
      actions={
        <>
          {canChange ? (
            <Button onClick={startChanging} variant="outline">
              Change times
            </Button>
          ) : null}
          <CancelBookingButton hasMeeting={false} token={token} />
        </>
      }
      description={whatHappensNext(event)}
      title="We have your times"
    >
      <BookingSummary
        booking={booking}
        event={event}
        timeZone={localTimeZone}
      />
    </StatusPanel>
  );
};
