import { Button } from "@bmc/ui/components/button";
import { XIcon } from "lucide-react";

import { WithTooltip } from "@/components/with-tooltip";

import type { Guest } from "./guest-types";
import { InviteGuestDialog } from "./invite-guest-dialog";
import { SelectedGuestsButtons } from "./selected-guests-buttons";
import { useScheduleGuests } from "./use-schedule-guests";

// The toolbar's right-hand side: inviting, or, once guests are ticked, what can be done
// to them.
export const ScheduleActions = ({
  eventId,
  onClear,
  selectedGuests,
  sendable,
}: {
  eventId: string;
  onClear: () => void;
  selectedGuests: Guest[];
  // Every meeting ready to be sent, ticked or not.
  sendable: string[];
}) => {
  const scheduling = useScheduleGuests(eventId, onClear);
  const isSelecting = selectedGuests.length > 0;

  return (
    <div className="ml-auto flex shrink-0 items-center gap-2">
      {/* Always mounted, so screen readers hear the first tick too. */}
      <span
        className="text-sm font-medium whitespace-nowrap tabular-nums"
        role="status"
      >
        {isSelecting ? `${selectedGuests.length} selected` : null}
      </span>
      {isSelecting ? (
        <>
          <WithTooltip label="Clear selection">
            <Button
              aria-label="Clear selection"
              onClick={onClear}
              size="icon"
              variant="ghost"
            >
              <XIcon aria-hidden="true" />
            </Button>
          </WithTooltip>
          <SelectedGuestsButtons
            eventId={eventId}
            onDone={onClear}
            scheduling={scheduling}
            selectedGuests={selectedGuests}
            sendable={sendable}
          />
        </>
      ) : (
        <InviteGuestDialog eventId={eventId} />
      )}
    </div>
  );
};
