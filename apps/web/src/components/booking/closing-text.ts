import type { Format } from "@/lib/format";
import { zoneName } from "@/lib/zone-name";
import { minutesOfDay, toZonedClockTime } from "@/lib/zoned-clock-time";

import type { PublicEvent } from "./booking-types";

// "Closes 20/01/2027, 18:00 (Singapore Standard Time)", in the event's own zone; null when it
// never does.
export const closingText = (
  { bulkDeadline, timeZone }: Pick<PublicEvent, "bulkDeadline" | "timeZone">,
  now: Date,
  { formatDate, formatTime }: Format
): string | null => {
  if (bulkDeadline === null) {
    return null;
  }

  const [day = "", clock = ""] = toZonedClockTime(bulkDeadline, timeZone).split(
    "T"
  );
  const verb = now < bulkDeadline ? "Closes" : "Closed";

  return `${verb} ${formatDate(day)}, ${formatTime(minutesOfDay(clock))} (${zoneName(timeZone)})`;
};
