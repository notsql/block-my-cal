import { Button } from "@bmc/ui/components/button";

import type { PublicEvent } from "@/components/booking/booking-types";
import { TimesField } from "@/components/booking/choices-fields";
import { PickedBar } from "@/components/booking/picked-bar";

import { NO_TIMES_HINT } from "./booking-copy";
import type { Booking } from "./use-booking";

export const TimesStep = ({
  booking,
  event,
  localTimeZone,
}: {
  booking: Booking;
  event: PublicEvent;
  localTimeZone: string;
}) => {
  const { choices } = booking;

  return (
    <>
      <TimesField
        choices={choices}
        event={event}
        localTimeZone={localTimeZone}
        noTimesHint={event.verifyEmail ? NO_TIMES_HINT : undefined}
        step={booking.stepIndex + 1}
      />
      <PickedBar
        chosen={choices.chosen}
        onClear={choices.clearPicked}
        timeZone={choices.inEventZone ? event.timeZone : localTimeZone}
      >
        <Button onClick={booking.goBack} type="button" variant="outline">
          Back
        </Button>
        <Button type="submit">Next</Button>
      </PickedBar>
    </>
  );
};
