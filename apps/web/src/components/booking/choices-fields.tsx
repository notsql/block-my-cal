import { Separator } from "@bmc/ui/components/separator";

import { freeTintClass } from "@/components/event/team-hue";

import type { PublicEvent } from "./booking-types";
import { SlotPicker } from "./slot-picker";
import { TeamPicker } from "./team-picker";
import type { Choices } from "./use-choices";

// Teams come first when there is a choice of them; the times follow.
export const timesStep = (event: PublicEvent): number =>
  event.teams.length > 1 ? 2 : 1;

// The times on offer for the teams chosen, and the guest's picks among them.
export const TimesField = ({
  choices,
  event,
  localTimeZone,
  step,
}: {
  choices: Choices;
  event: PublicEvent;
  localTimeZone: string;
  step: number;
}) => (
  <SlotPicker
    canChooseTeams={event.teams.length > 1}
    droppedCount={choices.droppedCount}
    endsOn={event.endsOn}
    error={choices.timesError}
    eventTimeZone={event.timeZone}
    hasTeams={choices.ready}
    inEventZone={choices.inEventZone}
    loadError={choices.slots.error}
    localTimeZone={localTimeZone}
    onInEventZoneChange={choices.setInEventZone}
    onPickedChange={choices.changePicked}
    picked={choices.picked}
    slotMinutes={event.slotMinutes}
    slots={choices.slots.data}
    startsOn={event.startsOn}
    step={step}
    teamNames={event.teams
      .filter(({ id }) => choices.teamIds.includes(id))
      .map(({ name }) => name)}
    tint={freeTintClass(
      event.teams.flatMap(({ id }, index) =>
        choices.teamIds.includes(id) ? [index] : []
      )
    )}
  />
);

export const ChoicesFields = ({
  choices,
  event,
  localTimeZone,
}: {
  choices: Choices;
  event: PublicEvent;
  localTimeZone: string;
}) => (
  <>
    {event.teams.length > 1 ? (
      <>
        <TeamPicker
          maxTeams={event.maxTeams}
          onChange={choices.chooseTeams}
          step={1}
          teamIds={choices.teamIds}
          teams={event.teams}
        />
        <Separator />
      </>
    ) : null}
    <TimesField
      choices={choices}
      event={event}
      localTimeZone={localTimeZone}
      step={timesStep(event)}
    />
  </>
);
