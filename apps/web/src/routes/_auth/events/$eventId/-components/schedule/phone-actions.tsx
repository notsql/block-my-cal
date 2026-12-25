import { Button } from "@bmc/ui/components/button";

import type { Guest } from "./guest-types";
import { InviteGuestDialog } from "./invite-guest-dialog";
import { PhoneBar } from "./phone-bar";
import { SelectedGuestsButtons } from "./selected-guests-buttons";
import type { useGuestSelection } from "./use-guest-selection";
import { useScheduleGuests } from "./use-schedule-guests";
import { useWideSchedule } from "./use-wide-schedule";

// What an organiser can do on a phone: select and invite, or, while selecting, cancel or
// act on the selected guests. The wide schedule has ScheduleActions instead.
export const PhoneActions = ({
  canManage,
  eventId,
  selectedGuests,
  selection,
  sendable,
}: {
  canManage: boolean;
  eventId: string;
  selectedGuests: Guest[];
  selection: ReturnType<typeof useGuestSelection>;
  sendable: string[];
}) => {
  const wide = useWideSchedule();
  const scheduling = useScheduleGuests(eventId, selection.end);

  const start = () => {
    selection.start([]);
  };

  if (wide || !canManage) {
    return null;
  }

  if (selection.selecting) {
    return (
      <PhoneBar label="Selection actions">
        {/* Its padding hangs in the gutter, so the row fits the narrowest phones. */}
        <Button
          className="mr-auto -ml-2.5"
          onClick={selection.end}
          variant="ghost"
        >
          Cancel
        </Button>
        {selectedGuests.length === 0 ? null : (
          <SelectedGuestsButtons
            eventId={eventId}
            onDone={selection.end}
            scheduling={scheduling}
            selectedGuests={selectedGuests}
            sendable={sendable}
            short
          />
        )}
      </PhoneBar>
    );
  }

  return (
    <PhoneBar label="Schedule actions">
      {selection.canStart ? (
        <Button onClick={start} variant="outline">
          Select
        </Button>
      ) : null}
      <InviteGuestDialog eventId={eventId} />
    </PhoneBar>
  );
};
