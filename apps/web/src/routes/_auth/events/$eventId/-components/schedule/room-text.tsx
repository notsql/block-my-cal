import { cn } from "@bmc/ui/lib/utils";

import { PLAIN } from "./inline-trigger";
import type { Meeting } from "./meeting-types";
import { WarningIcon } from "./warning-icon";

// The room while guests are being selected: RoomCell's field as plain text. The clear
// border and padding stand in for the field's own, so nothing moves when it goes.
export const RoomText = ({
  busy,
  room,
}: {
  busy: boolean;
  room: Meeting["room"];
}) => {
  const warning = busy && room !== null;

  return (
    <span className={cn(PLAIN, warning ? "text-destructive" : undefined)}>
      {warning ? (
        <WarningIcon label={`${room.name} is busy at this time`} />
      ) : null}
      <span
        className={cn(
          "truncate border border-transparent pr-6 pl-1",
          room === null ? "text-muted-foreground" : undefined
        )}
      >
        {room?.name ?? "No room"}
      </span>
    </span>
  );
};
