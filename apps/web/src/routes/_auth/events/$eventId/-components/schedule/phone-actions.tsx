import { Button } from "@bmc/ui/components/button";

import type { Guest } from "./guest-types";
import { InviteGuestDialog } from "./invite-guest-dialog";
import { PhoneBar } from "./phone-bar";
import { SelectToolbar } from "./select-toolbar";
import { SelectedGuestsButtons } from "./selected-guests-buttons";
import type { useGuestSelection } from "./use-guest-selection";
import { useScheduleGuests } from "./use-schedule-guests";
import { useWideSchedule } from "./use-wide-schedule";

const ROW_CLASS = "flex flex-wrap items-center justify-end gap-2";

// What an organiser can do on a phone: select and invite, or, while selecting, change the
// selection and act on it. The wide schedule has ScheduleActions instead.
export const PhoneActions = ({
  canManage,
  eventId,
  matchingIds,
  selectedGuests,
  selection,
  sendable,
}: {
  canManage: boolean;
  eventId: string;
  // Every guest matching the search and filter, loaded into the list yet or not.
  matchingIds: string[];
  selectedGuests: Guest[];
  selection: ReturnType<typeof useGuestSelection>;
  sendable: string[];
}) => {
  const wide = useWideSchedule();
  const scheduling = useScheduleGuests(eventId, selection.end);

  const start = () => {
    selection.start([]);
  };
  const selectAll = () => {
    selection.changeMany(matchingIds, true);
  };

  if (wide || !canManage) {
    return null;
  }

  if (selection.selecting) {
    return (
      <PhoneBar>
        <SelectToolbar
          count={selectedGuests.length}
          matchingIds={matchingIds}
          onClear={selection.clear}
          onDone={selection.end}
          onSelectAll={selectAll}
          selected={selection.selected}
        />
        {selectedGuests.length === 0 ? null : (
          <div
            aria-label="Selection actions"
            className={ROW_CLASS}
            role="toolbar"
          >
            <SelectedGuestsButtons
              eventId={eventId}
              onDone={selection.end}
              scheduling={scheduling}
              selectedGuests={selectedGuests}
              sendable={sendable}
            />
          </div>
        )}
      </PhoneBar>
    );
  }

  return (
    <PhoneBar>
      <div aria-label="Schedule actions" className={ROW_CLASS} role="toolbar">
        {selection.canStart ? (
          <Button onClick={start} variant="outline">
            Select
          </Button>
        ) : null}
        <InviteGuestDialog eventId={eventId} />
      </div>
    </PhoneBar>
  );
};
