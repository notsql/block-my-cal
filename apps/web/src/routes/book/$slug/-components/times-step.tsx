import { Button } from "@bmc/ui/components/button";

import type { PublicEvent } from "@/components/booking/booking-types";
import { TimesField } from "@/components/booking/choices-fields";
import { PickedBar } from "@/components/booking/picked-bar";

import { NO_TIMES_HINT } from "./booking-copy";
import { CodeBox } from "./code-box";
import { SaveNews } from "./save-news";
import type { Booking } from "./use-booking";
import { CodePurpose } from "./use-email-code";

export const TimesStep = ({
  booking,
  event,
  localTimeZone,
}: {
  booking: Booking;
  event: PublicEvent;
  localTimeZone: string;
}) => {
  const { choices, emailCode, saving } = booking;
  const { request } = emailCode;
  // Saving is then the way to go on.
  const noneFree = choices.slots.data?.length === 0;

  return (
    <>
      <TimesField
        choices={choices}
        event={event}
        localTimeZone={localTimeZone}
        noTimesHint={NO_TIMES_HINT}
        step={booking.stepIndex + 1}
      />
      {request?.purpose === CodePurpose.SaveDraft ? (
        <CodeBox
          emailCode={emailCode}
          onAlreadyBooked={booking.refuseEmail}
          request={request}
        />
      ) : null}
      <PickedBar
        chosen={choices.chosen}
        note={
          <SaveNews
            email={booking.typed.email.trim()}
            error={saving.error}
            isSaved={saving.isSaved}
          />
        }
        onClear={choices.clearPicked}
        timeZone={choices.inEventZone ? event.timeZone : localTimeZone}
      >
        <Button onClick={booking.goBack} type="button" variant="outline">
          Back
        </Button>
        <Button
          disabled={saving.isSaving}
          onClick={booking.saveDraft}
          type="button"
          variant={noneFree ? "default" : "outline"}
        >
          Save for later
        </Button>
        <Button type="submit" variant={noneFree ? "outline" : "default"}>
          Next
        </Button>
      </PickedBar>
    </>
  );
};
