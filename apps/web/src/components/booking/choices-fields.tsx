import { Separator } from "@bmc/ui/components/separator";

import { freeTintClass } from "@/components/event/team-hue";

import type { PublicEvent } from "./booking-types";
import { SlotPicker } from "./slot-picker";
import { TeamPicker } from "./team-picker";
import type { Choices } from "./use-choices";

// Teams come first when there is a choice of them; the times follow.
export const timesStep = (event: PublicEvent): number =>
  event.teams.length > 1 ? 2 : 1;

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
          teamIds={choices.teamIds}
          teams={event.teams}
        />
        <Separator />
      </>
    ) : null}
    <SlotPicker
      droppedCount={choices.droppedCount}
      endsOn={event.endsOn}
      error={choices.timesError}
      eventTimeZone={event.timeZone}
      hasTeams={choices.teamIds.length > 0}
      inEventZone={choices.inEventZone}
      loadError={choices.slots.error}
      localTimeZone={localTimeZone}
      onInEventZoneChange={choices.setInEventZone}
      onPickedChange={choices.changePicked}
      picked={choices.picked}
      slotMinutes={event.slotMinutes}
      slots={choices.slots.data}
      startsOn={event.startsOn}
      step={timesStep(event)}
      teamNames={event.teams
        .filter(({ id }) => choices.teamIds.includes(id))
        .map(({ name }) => name)}
      tint={freeTintClass(
        event.teams.flatMap(({ id }, index) =>
          choices.teamIds.includes(id) ? [index] : []
        )
      )}
    />
  </>
);
