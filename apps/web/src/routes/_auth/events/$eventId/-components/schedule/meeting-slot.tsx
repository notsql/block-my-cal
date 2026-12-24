import { MeetingStatus } from "@bmc/models/meeting";
import { cn } from "@bmc/ui/lib/utils";

import { useFormat } from "@/components/use-format";

import { meetingDay, meetingTime } from "./filter-meetings";
import type { Meeting } from "./meeting-types";

// The meeting's day and time as plain tabular text; the status column says whether it is
// drafted or sent. A cancelled one is struck through.
export const MeetingSlot = ({
  meeting,
  timeZone,
}: {
  meeting: Meeting;
  timeZone: string;
}) => {
  const format = useFormat();

  return (
    <span
      className={cn(
        "inline-flex h-7 items-center gap-1.5 text-sm whitespace-nowrap tabular-nums",
        meeting.status === MeetingStatus.Cancelled
          ? "text-muted-foreground line-through"
          : undefined
      )}
    >
      <span className="text-muted-foreground" data-when-part="day">
        {meetingDay(meeting, timeZone, format)}
      </span>
      <span className="font-medium" data-when-part="time">
        {meetingTime(meeting, timeZone, format)}
      </span>
    </span>
  );
};
