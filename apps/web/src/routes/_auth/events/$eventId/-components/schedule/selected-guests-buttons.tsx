import { GuestStatus } from "@bmc/models/guest";
import { Button } from "@bmc/ui/components/button";
import { Spinner } from "@bmc/ui/components/spinner";
import { CalendarCheckIcon } from "lucide-react";

import { guestCount } from "./guest-count";
import type { Guest } from "./guest-types";
import { isWaiting } from "./is-waiting";
import { RemoveGuestsButton } from "./remove-guests-button";
import { SendMeetingsDialog } from "./send-meetings-dialog";
import type { useScheduleGuests } from "./use-schedule-guests";

// What can be done to the selected guests, on the wide toolbar and the phone's bar alike.
export const SelectedGuestsButtons = ({
  eventId,
  onDone,
  scheduling,
  selectedGuests,
  sendable,
  short = false,
}: {
  eventId: string;
  onDone: () => void;
  // Held by the parent, so it is still under way if the selection changes meanwhile.
  scheduling: ReturnType<typeof useScheduleGuests>;
  selectedGuests: Guest[];
  // Every meeting ready to be sent, selected or not.
  sendable: string[];
  // One-word buttons for the phone, still named in full to screen readers.
  short?: boolean;
}) => {
  const { pending, run } = scheduling;
  // Scheduling is offered only when every selected guest is waiting. It stays while under
  // way, as the guests stop waiting before the selection is cleared.
  const canSchedule = pending || selectedGuests.every(isWaiting);
  // Sending is offered only when it applies to every selected guest: each has a meeting
  // ready and no invite to it yet.
  const allReady = selectedGuests.every(
    ({ meetingId, status }) =>
      status === GuestStatus.Drafted &&
      meetingId !== null &&
      sendable.includes(meetingId)
  );
  const sendIds = allReady
    ? sendable.filter((id) =>
        selectedGuests.some(({ meetingId }) => meetingId === id)
      )
    : [];

  const scheduleLabel = `Schedule ${guestCount(selectedGuests.length)}`;
  const scheduleText = short ? "Schedule" : scheduleLabel;

  const schedule = () => {
    run(selectedGuests.map(({ id }) => id));
  };

  return (
    <>
      <RemoveGuestsButton guests={selectedGuests} onRemoved={onDone} />
      {canSchedule ? (
        <Button
          aria-label={short ? scheduleLabel : undefined}
          disabled={pending}
          onClick={schedule}
        >
          {pending ? (
            <Spinner aria-hidden="true" />
          ) : (
            <CalendarCheckIcon aria-hidden="true" />
          )}
          {scheduleText}
        </Button>
      ) : null}
      {!canSchedule && sendIds.length > 0 ? (
        <SendMeetingsDialog
          eventId={eventId}
          meetingIds={sendIds}
          onSent={onDone}
          short={short}
        />
      ) : null}
    </>
  );
};
