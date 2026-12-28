import { useState } from "react";

import type { PublicEvent } from "@/components/booking/booking-types";
import { FormMessage } from "@/components/booking/form-message";
import { useFocusRequest } from "@/components/booking/use-focus-request";
import { useFormat } from "@/components/use-format";

import { canChangeTimes, whatHappensNext } from "./booking-steps";
import { CancelRow } from "./cancel-row";
import { EditChoices } from "./edit-choices";
import { EditablePart } from "./editable-part";
import type { GuestBooking } from "./guest-booking-types";
import { SentParts } from "./sent-parts";
import { StatusPanel } from "./status-panel";
import { StatusSteps } from "./status-steps";

// A guest who has booked and is waiting for their meeting.
export const WaitingBooking = ({
  booking,
  event,
  localTimeZone,
  token,
}: {
  booking: GuestBooking;
  event: PublicEvent;
  localTimeZone: string;
  token: string;
}) => {
  const format = useFormat();
  const [editing, setEditing] = useState<EditablePart | null>(null);
  const requestFocus = useFocusRequest();
  const canChange = canChangeTimes(booking.status, event);

  const edit = (part: EditablePart) =>
    canChange ? () => setEditing(part) : undefined;

  if (editing !== null && canChange) {
    const close = () => {
      setEditing(null);
      requestFocus(`button[aria-label="Edit ${editing}"]`);
    };

    return (
      <EditChoices
        booking={booking}
        event={event}
        localTimeZone={localTimeZone}
        onClose={close}
        part={editing}
        token={token}
      />
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <FormMessage message={event.thankYouMessage} />
      <StatusSteps booking={booking} />
      <StatusPanel
        description={whatHappensNext(event, format)}
        title="We have your times"
      />
      <SentParts
        booking={booking}
        event={event}
        onEditTeams={edit(EditablePart.Teams)}
        onEditTimes={edit(EditablePart.Times)}
        timeZone={localTimeZone}
        token={token}
      >
        <CancelRow token={token} />
      </SentParts>
    </div>
  );
};
