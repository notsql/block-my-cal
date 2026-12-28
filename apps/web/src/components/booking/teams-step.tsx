import { Button } from "@bmc/ui/components/button";
import { FieldError } from "@bmc/ui/components/field";

import type { PublicEvent } from "./booking-types";
import { StepActions } from "./step-actions";
import { TeamPicker } from "./team-picker";

export const TeamsStep = ({
  error,
  event,
  onBack,
  onChange,
  step,
  teamIds,
}: {
  error: string | null;
  event: PublicEvent;
  onBack: () => void;
  onChange: (teamIds: string[]) => void;
  step: number;
  teamIds: string[];
}) => (
  <div className="flex flex-col gap-6">
    <TeamPicker
      maxTeams={event.maxTeams}
      onChange={onChange}
      step={step}
      teamIds={teamIds}
      teams={event.teams}
    />
    {error === null ? null : <FieldError>{error}</FieldError>}
    <StepActions onBack={onBack}>
      <Button type="submit">Next</Button>
    </StepActions>
  </div>
);
