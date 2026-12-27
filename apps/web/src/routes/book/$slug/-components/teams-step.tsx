import { Button } from "@bmc/ui/components/button";
import { FieldError } from "@bmc/ui/components/field";

import type { PublicEvent } from "@/components/booking/booking-types";
import { TeamPicker } from "@/components/booking/team-picker";

import { StepActions } from "./step-actions";
import type { Booking } from "./use-booking";

export const TeamsStep = ({
  booking,
  event,
}: {
  booking: Booking;
  event: PublicEvent;
}) => (
  <div className="flex flex-col gap-6">
    <TeamPicker
      maxTeams={event.maxTeams}
      onChange={booking.chooseTeams}
      step={booking.stepIndex + 1}
      teamIds={booking.choices.teamIds}
      teams={event.teams}
    />
    {booking.teamError === null ? null : (
      <FieldError>{booking.teamError}</FieldError>
    )}
    <StepActions onBack={booking.goBack}>
      <Button type="submit">Next</Button>
    </StepActions>
  </div>
);
