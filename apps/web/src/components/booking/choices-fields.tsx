import { Separator } from "@bmc/ui/components/separator";

import type { PublicEvent } from "./booking-types";
import { SlotPicker } from "./slot-picker";
import { TeamPicker } from "./team-picker";
import type { Choices } from "./use-choices";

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
          onChange={choices.setTeamIds}
          teamIds={choices.teamIds}
          teams={event.teams}
        />
        <Separator />
      </>
    ) : null}
    <SlotPicker
      error={choices.timesError}
      eventTimeZone={event.timeZone}
      hasTeams={choices.teamIds.length > 0}
      inEventZone={choices.inEventZone}
      loadError={choices.slots.error}
      localTimeZone={localTimeZone}
      onInEventZoneChange={choices.setInEventZone}
      onPickedChange={choices.changePicked}
      picked={choices.picked}
      slots={choices.slots.data}
    />
  </>
);
