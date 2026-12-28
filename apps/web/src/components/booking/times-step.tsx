import { Button } from "@bmc/ui/components/button";
import type { ReactNode } from "react";

import type { PublicEvent } from "./booking-types";
import { TimesField } from "./choices-fields";
import { PickedBar } from "./picked-bar";
import type { Choices } from "./use-choices";

export const TimesStep = ({
  children,
  choices,
  event,
  localTimeZone,
  noTimesHint,
  onBack,
  step,
}: {
  // The button that takes the times.
  children: ReactNode;
  choices: Choices;
  event: PublicEvent;
  localTimeZone: string;
  noTimesHint?: string;
  onBack: () => void;
  step?: number;
}) => (
  <>
    <TimesField
      choices={choices}
      event={event}
      localTimeZone={localTimeZone}
      noTimesHint={noTimesHint}
      step={step}
    />
    <PickedBar
      chosen={choices.chosen}
      onClear={choices.clearPicked}
      timeZone={choices.inEventZone ? event.timeZone : localTimeZone}
    >
      <Button onClick={onBack} type="button" variant="outline">
        Back
      </Button>
      {children}
    </PickedBar>
  </>
);
