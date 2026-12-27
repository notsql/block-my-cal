import { GuestStatus } from "@bmc/models/guest";
import { buttonVariants } from "@bmc/ui/components/button";
import { useState } from "react";

import type { PublicEvent } from "@/components/booking/booking-types";

import { AcceptMeetingButton } from "./accept-meeting-button";
import { AddToCalendar } from "./add-to-calendar";
import { BookedPanel } from "./booked-panel";
import { canChangeTimes, isChoosingTimes, needsTimes } from "./booking-steps";
import { CancelBookingButton } from "./cancel-booking-button";
import { ChangeTimes } from "./change-times";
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

  if (booking.meeting !== null && booking.status === GuestStatus.Accepted) {
    const { meeting } = booking;

    return (
      <StatusPanel
        actions={
          <>
            {meeting.meetUrl ? (
              <a
                className={buttonVariants()}
                href={meeting.meetUrl}
                rel="noopener"
                target="_blank"
              >
                Join meeting
              </a>
            ) : null}
            <AddToCalendar
              eventName={booking.eventName}
              meeting={meeting}
              publicSlug={booking.publicSlug}
            />
            <CancelBookingButton hasMeeting token={token} />
          </>
        }
        description={
          meeting.onOrganiserCalendar
            ? "We've told your hosts you're coming. Your calendar invite is in your inbox."
            : "We've told your hosts you're coming. See you there."
        }
        title="You're confirmed"
      >
        <MeetingSummary meeting={meeting} timeZone={localTimeZone} />
      </StatusPanel>
    );
  }

  if (booking.meeting !== null) {
    return (
      <StatusPanel
        actions={
          <>
            <AcceptMeetingButton token={token} />
            <CancelBookingButton hasMeeting token={token} />
          </>
        }
        description="Accept it to let your hosts know you're coming."
        title="Your meeting is ready"
      >
        <MeetingSummary meeting={booking.meeting} timeZone={localTimeZone} />
      </StatusPanel>
    );
  }

  if (isChoosingTimes(booking, event)) {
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
      <ChangeTimes
        booking={booking}
        event={event}
        localTimeZone={localTimeZone}
        onKeep={stopChanging}
        token={token}
      />
    );
  }

  if (needsTimes(booking)) {
    return (
      <StatusPanel
        actions={<CancelBookingButton hasMeeting={false} token={token} />}
        description="This event has stopped taking choices, so we can't take your times now."
        title="Choices are closed"
      />
    );
  }

  return (
    <BookedPanel
      booking={booking}
      event={event}
      localTimeZone={localTimeZone}
      onChange={canChange ? startChanging : undefined}
      token={token}
    />
  );
};
