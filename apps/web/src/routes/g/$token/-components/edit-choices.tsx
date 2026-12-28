import type { FormEvent } from "react";
import { useState } from "react";

import type { PublicEvent } from "@/components/booking/booking-types";
import { NO_TEAM } from "@/components/booking/no-team";
import { TeamsStep } from "@/components/booking/teams-step";
import { TimesStep } from "@/components/booking/times-step";
import { useChoices } from "@/components/booking/use-choices";
import { useFocusRequest } from "@/components/booking/use-focus-request";

import { EditablePart } from "./editable-part";
import type { GuestBooking } from "./guest-booking-types";
import { SaveButton } from "./save-button";
import { useSaveChoices } from "./use-save-choices";

const HEADINGS: Record<EditablePart, string> = {
  [EditablePart.Teams]: "#teams-heading",
  [EditablePart.Times]: "#times-heading",
};

const TEAMS_STEP = 1;
const TIMES_STEP = 2;

// The organiser may have added, removed or limited teams since, and times depend on them.
const mustChooseTeams = (
  { teamIds }: GuestBooking,
  { maxTeams, teams }: PublicEvent
): boolean =>
  teams.length > 1 &&
  (teamIds.length === 0 || (maxTeams !== null && teamIds.length > maxTeams));

// The teams and then the times, or the times alone, as when they were first chosen. Nothing is
// saved until the end.
export const EditChoices = ({
  booking,
  event,
  localTimeZone,
  onClose,
  part,
  token,
}: {
  booking: GuestBooking;
  event: PublicEvent;
  localTimeZone: string;
  onClose: () => void;
  // What the guest asked to change.
  part: EditablePart;
  token: string;
}) => {
  const [first] = useState<EditablePart>(() =>
    mustChooseTeams(booking, event) ? EditablePart.Teams : part
  );
  const [current, setCurrent] = useState(first);
  const [teamError, setTeamError] = useState<string | null>(null);
  const requestFocus = useFocusRequest(HEADINGS[first]);
  const choices = useChoices(event, booking, token);
  const save = useSaveChoices({ onSaved: onClose });

  const open = (next: EditablePart) => {
    setCurrent(next);
    requestFocus(HEADINGS[next]);
  };

  const goBack = () => {
    if (current === first) {
      onClose();
      return;
    }

    open(first);
  };

  const chooseTeams = (teamIds: string[]) => {
    setTeamError(null);
    choices.chooseTeams(teamIds);
  };

  const handleSubmit = (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault();

    if (current === EditablePart.Times) {
      if (choices.hasTimes()) {
        save.mutate({
          token,
          teamIds: choices.teamIds,
          slotStarts: choices.chosen,
        });
      }

      return;
    }

    if (choices.teamIds.length === 0) {
      setTeamError(NO_TEAM);
      return;
    }

    open(EditablePart.Times);
  };

  return (
    <form className="flex flex-col gap-8" noValidate onSubmit={handleSubmit}>
      {current === EditablePart.Teams ? (
        <TeamsStep
          error={teamError}
          event={event}
          onBack={goBack}
          onChange={chooseTeams}
          step={TEAMS_STEP}
          teamIds={choices.teamIds}
        />
      ) : (
        <TimesStep
          choices={choices}
          event={event}
          localTimeZone={localTimeZone}
          onBack={goBack}
          step={first === EditablePart.Teams ? TIMES_STEP : undefined}
        >
          <SaveButton isSaving={save.isPending} />
        </TimesStep>
      )}
    </form>
  );
};
