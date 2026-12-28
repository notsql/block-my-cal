import { GuestStatus } from "@bmc/models/guest";

import type { PublicEvent } from "@/components/booking/booking-types";
import { FormMessage } from "@/components/booking/form-message";

import { AnswersLink } from "./answers-link";
import { CancelRow } from "./cancel-row";
import { ChooseTimesForm } from "./choose-times-form";
import type { GuestBooking } from "./guest-booking-types";
import { StatusPanel } from "./status-panel";

const invitedGreeting = (name: string): string =>
  name === ""
    ? "Pick who you'd like to meet and every time that works for you."
    : `Hi ${name}, pick who you'd like to meet and every time that works for you.`;

// An invited guest's first choices, or new ones after no meeting fitted.
export const ChooseTimes = ({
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
  const isInvited = booking.status === GuestStatus.Invited;

  return (
    <div className="flex flex-col gap-8">
      {isInvited ? <FormMessage message={event.formMessage} /> : null}
      <StatusPanel
        description={
          isInvited
            ? invitedGreeting(booking.name)
            : "We couldn't fit a meeting into the times you picked. Pick the times that work for you now."
        }
        title={isInvited ? "Choose your times" : "Choose new times"}
      />
      <ChooseTimesForm
        booking={booking}
        event={event}
        localTimeZone={localTimeZone}
        token={token}
      />
      {/* Right under the form's bar, which closes the card's own gap, and as wide. */}
      <div className="-mx-4 flex flex-col gap-4 border-t px-4 pt-4 sm:-mx-8 sm:px-8">
        {isInvited ? null : (
          <AnswersLink booking={booking} event={event} token={token} />
        )}
        <CancelRow token={token} />
      </div>
    </div>
  );
};
