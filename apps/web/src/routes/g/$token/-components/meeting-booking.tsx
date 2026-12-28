import { GuestStatus } from "@bmc/models/guest";
import { buttonVariants } from "@bmc/ui/components/button";

import type { PublicEvent } from "@/components/booking/booking-types";

import { AcceptMeetingButton } from "./accept-meeting-button";
import { AddToCalendar } from "./add-to-calendar";
import { CancelBookingButton } from "./cancel-booking-button";
import type { GuestBooking, GuestMeeting } from "./guest-booking-types";
import { MeetingSummary } from "./meeting-summary";
import { SentParts } from "./sent-parts";
import { StatusPanel } from "./status-panel";
import { StatusSteps } from "./status-steps";

const acceptedText = ({ onOrganiserCalendar }: GuestMeeting): string =>
  onOrganiserCalendar
    ? "We've told your hosts you're coming. Your calendar invite is in your inbox."
    : "We've told your hosts you're coming. See you there.";

// A guest whose meeting has been sent, to accept or already accepted.
export const MeetingBooking = ({
  booking,
  event,
  localTimeZone,
  meeting,
  token,
}: {
  booking: GuestBooking;
  event: PublicEvent;
  localTimeZone: string;
  meeting: GuestMeeting;
  token: string;
}) => {
  const isAccepted = booking.status === GuestStatus.Accepted;

  return (
    <div className="flex flex-col gap-8">
      <StatusSteps booking={booking} />
      <StatusPanel
        actions={
          <>
            {isAccepted ? null : <AcceptMeetingButton token={token} />}
            {isAccepted && meeting.meetUrl ? (
              <a
                className={buttonVariants()}
                href={meeting.meetUrl}
                rel="noopener"
                target="_blank"
              >
                Join meeting
              </a>
            ) : null}
            {isAccepted ? (
              <AddToCalendar
                eventName={booking.eventName}
                meeting={meeting}
                publicSlug={booking.publicSlug}
              />
            ) : null}
            <CancelBookingButton hasMeeting token={token} />
          </>
        }
        description={
          isAccepted
            ? acceptedText(meeting)
            : "Accept it to let your hosts know you're coming."
        }
        title={isAccepted ? "You're confirmed" : "Your meeting is ready"}
      >
        <MeetingSummary meeting={meeting} timeZone={localTimeZone} />
      </StatusPanel>
      <SentParts
        booking={booking}
        event={event}
        timeZone={localTimeZone}
        token={token}
      />
    </div>
  );
};
