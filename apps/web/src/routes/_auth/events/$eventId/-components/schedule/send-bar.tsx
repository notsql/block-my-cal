import { Button } from "@bmc/ui/components/button";

import type { Guest } from "./guest-types";
import { RemoveGuestsDialog } from "./remove-guests-dialog";
import { SendMeetingsDialog } from "./send-meetings-dialog";

// Takes the toolbar's place once guests are ticked, so each action names what it does to
// them: send their ready drafts, or remove them.
export const SendBar = ({
  eventId,
  onClear,
  selectedGuests,
  sendIds,
}: {
  eventId: string;
  onClear: () => void;
  selectedGuests: Guest[];
  // The ticked guests' ready drafts, or none unless every one of them has one.
  sendIds: string[];
}) => (
  <div className="bg-muted/50 flex min-h-9 flex-wrap items-center justify-between gap-3 rounded-lg border py-0.5 pr-0.5 pl-3">
    <div className="flex items-center gap-3">
      <span className="text-sm font-medium tabular-nums">
        {selectedGuests.length} selected
      </span>
      <Button onClick={onClear} size="sm" variant="ghost">
        Clear selection
      </Button>
    </div>
    <div className="flex items-center gap-2">
      <RemoveGuestsDialog guests={selectedGuests} onRemoved={onClear} />
      {sendIds.length > 0 ? (
        <SendMeetingsDialog
          eventId={eventId}
          meetingIds={sendIds}
          onSent={onClear}
        />
      ) : null}
    </div>
  </div>
);
