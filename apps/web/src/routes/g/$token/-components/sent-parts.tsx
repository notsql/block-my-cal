import type { ReactNode } from "react";

import type { PublicEvent } from "@/components/booking/booking-types";
import { ReviewPart } from "@/components/booking/review-part";
import { ReviewTeams } from "@/components/booking/review-teams";
import { ReviewTimes } from "@/components/booking/review-times";

import { AnswersLink } from "./answers-link";
import type { GuestBooking } from "./guest-booking-types";

// What the guest sent, part by part, as they checked it before booking.
export const SentParts = ({
  booking,
  children,
  event,
  onEditTeams,
  onEditTimes,
  timeZone,
  token,
}: {
  booking: GuestBooking;
  children?: ReactNode;
  event: PublicEvent;
  // Left out when they can no longer be changed.
  onEditTeams?: () => void;
  onEditTimes?: () => void;
  timeZone: string;
  token: string;
}) => (
  <div className="flex flex-col gap-4 border-t pt-4">
    {event.teams.length > 1 ? (
      <ReviewPart
        editName="teams"
        onEdit={onEditTeams}
        title="Who you'd like to meet"
      >
        <ReviewTeams teamIds={booking.teamIds} teams={event.teams} />
      </ReviewPart>
    ) : null}
    <ReviewPart editName="times" onEdit={onEditTimes} title="Your times">
      <ReviewTimes
        slotMinutes={event.slotMinutes}
        slotStarts={booking.slotStarts}
        timeZone={timeZone}
      />
    </ReviewPart>
    <AnswersLink booking={booking} event={event} token={token} />
    {children}
  </div>
);
