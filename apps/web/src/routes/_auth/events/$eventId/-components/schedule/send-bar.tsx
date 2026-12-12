import { Button } from "@bmc/ui/components/button";

import { SendMeetingsDialog } from "./send-meetings-dialog";

export const SendBar = ({
  eventId,
  onClear,
  onSelectAll,
  selectedIds,
  sendableCount,
}: {
  eventId: string;
  onClear: () => void;
  onSelectAll: () => void;
  selectedIds: string[];
  sendableCount: number;
}) => {
  const allSelected = selectedIds.length === sendableCount;

  return (
    <div className="bg-background/95 sticky bottom-0 -mx-5 flex items-center justify-between gap-3 border-t px-5 py-4 backdrop-blur sm:-mx-8 sm:px-8">
      <div className="flex items-center gap-3">
        <span className="text-muted-foreground hidden text-sm tabular-nums sm:inline">
          {selectedIds.length} of {sendableCount} ready
        </span>
        <Button
          onClick={allSelected ? onClear : onSelectAll}
          size="sm"
          variant="outline"
        >
          {allSelected ? "Clear selection" : "Select all drafts"}
        </Button>
      </div>
      <SendMeetingsDialog
        eventId={eventId}
        meetingIds={selectedIds}
        onSent={onClear}
      />
    </div>
  );
};
