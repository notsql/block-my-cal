import { GuestStatus } from "@bmc/models/guest";
import { Button, buttonVariants } from "@bmc/ui/components/button";
import { useState } from "react";

import type { PublicEvent } from "@/components/booking/booking-types";

import { AcceptMeetingButton } from "./accept-meeting-button";
import { AddToCalendar } from "./add-to-calendar";
import { canChangeTimes, whatHappensNext } from "./booking-steps";
import { BookingSummary } from "./booking-summary";
import { CancelBookingButton } from "./cancel-booking-button";
import { ChangeTimesForm } from "./change-times-form";
import { ChooseTimes } from "./choose-times";
import type { GuestBooking } from "./guest-booking-types";
import { MeetingSummary } from "./meeting-summary";
import { StatusPanel } from "./status-panel";

// One call link is just the meeting's; with both calendars linked, each says which it is.
const JoinLinks = ({
  meeting,
}: {
  meeting: NonNullable<GuestBooking["meeting"]>;
}) => {
  const calls = [
    { name: "Google Meet", url: meeting.meetUrl },
    { name: "Microsoft Teams", url: meeting.teamsUrl },
  ].flatMap(({ name, url }) => (url === null ? [] : [{ name, url }]));

  return calls.map(({ name, url }) => (
    <a
      className={buttonVariants()}
      href={url}
      key={name}
      rel="noopener"
      target="_blank"
    >
      {calls.length === 1 ? "Join meeting" : `Join on ${name}`}
    </a>
  ));
};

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
            <JoinLinks meeting={meeting} />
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
