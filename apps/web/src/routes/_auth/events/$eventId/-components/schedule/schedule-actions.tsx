import { Button } from "@bmc/ui/components/button";
import { Spinner } from "@bmc/ui/components/spinner";
import { CalendarCheckIcon, XIcon } from "lucide-react";

import { WithTooltip } from "@/components/with-tooltip";

import { guestCount } from "./guest-count";
import type { Guest } from "./guest-types";
import { InviteGuestDialog } from "./invite-guest-dialog";
import { isWaiting } from "./is-waiting";
import { RemoveGuestsButton } from "./remove-guests-button";
import { SendMeetingsDialog } from "./send-meetings-dialog";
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
  const { pending, run } = useScheduleGuests(eventId, onClear);
  const isSelecting = selectedGuests.length > 0;
  // Scheduling is offered only when every ticked guest is waiting. It stays while under way,
  // as the guests stop waiting before the selection is cleared.
  const canSchedule = pending || selectedGuests.every(isWaiting);
  // Sending is offered only when it applies to every ticked guest: each has a draft ready.
  const allReady = selectedGuests.every(
    ({ meetingId }) => meetingId !== null && sendable.includes(meetingId)
  );
  const sendIds = allReady
    ? sendable.filter((id) =>
        selectedGuests.some(({ meetingId }) => meetingId === id)
      )
    : [];

  const schedule = () => {
    run(selectedGuests.map(({ id }) => id));
  };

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
          <RemoveGuestsButton guests={selectedGuests} onRemoved={onClear} />
          {canSchedule ? (
            <Button disabled={pending} onClick={schedule}>
              {pending ? (
                <Spinner aria-hidden="true" />
              ) : (
                <CalendarCheckIcon aria-hidden="true" />
              )}
              Schedule {guestCount(selectedGuests.length)}
            </Button>
          ) : null}
          {!canSchedule && sendIds.length > 0 ? (
            <SendMeetingsDialog
              eventId={eventId}
              meetingIds={sendIds}
              onSent={onClear}
            />
          ) : null}
        </>
      ) : (
        <InviteGuestDialog eventId={eventId} variant="default" />
      )}
    </div>
  );
};
