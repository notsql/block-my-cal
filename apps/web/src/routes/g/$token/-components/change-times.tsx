import type { PublicEvent } from "@/components/booking/booking-types";
import { hasQuestions } from "@/components/booking/form-answers";

import { ChangeTimesForm } from "./change-times-form";
import type { GuestBooking } from "./guest-booking-types";
import { StatusPanel } from "./status-panel";

// New choices, and answers if the event asks for any, from a guest who has given theirs.
export const ChangeTimes = ({
  booking,
  event,
  localTimeZone,
  onKeep,
  token,
}: {
  booking: GuestBooking;
  event: PublicEvent;
  localTimeZone: string;
  onKeep: () => void;
  token: string;
}) => {
  const asksQuestions = hasQuestions(event.form ?? []);

  return (
    <div className="flex flex-col gap-8">
      <StatusPanel
        description={
          asksQuestions
            ? "What you save replaces what you gave before."
            : "Your new times replace the ones you picked before."
        }
        title={
          asksQuestions ? "Change your times or answers" : "Change your times"
        }
      />
      <ChangeTimesForm
        booking={booking}
        event={event}
        localTimeZone={localTimeZone}
        onKeep={onKeep}
        token={token}
      />
    </div>
  );
};
