import { Button } from "@bmc/ui/components/button";

import type { PublicEvent } from "@/components/booking/booking-types";
import { hasQuestions } from "@/components/booking/form-answers";
import { FormMessage } from "@/components/booking/form-message";
import { useFormat } from "@/components/use-format";

import { whatHappensNext } from "./booking-steps";
import { CancelBookingButton } from "./cancel-booking-button";
import type { GuestBooking } from "./guest-booking-types";
import { SentSummary } from "./sent-summary";
import { StatusPanel } from "./status-panel";

// A guest who has booked and is waiting for their meeting.
export const BookedPanel = ({
  booking,
  event,
  localTimeZone,
  onChange,
  token,
}: {
  booking: GuestBooking;
  event: PublicEvent;
  localTimeZone: string;
  // Left out when the booking can no longer be changed.
  onChange?: () => void;
  token: string;
}) => {
  const format = useFormat();

  return (
    <div className="flex flex-col gap-8">
      <FormMessage message={event.thankYouMessage ?? ""} />
      <StatusPanel
        actions={
          <>
            {onChange === undefined ? null : (
              <Button onClick={onChange} variant="outline">
                {hasQuestions(event.form ?? [])
                  ? "Change times or answers"
                  : "Change times"}
              </Button>
            )}
            <CancelBookingButton hasMeeting={false} token={token} />
          </>
        }
        description={whatHappensNext(event, format)}
        title="We have your times"
      >
        <SentSummary booking={booking} event={event} timeZone={localTimeZone} />
      </StatusPanel>
    </div>
  );
};
