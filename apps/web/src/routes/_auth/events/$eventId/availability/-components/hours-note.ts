import type { Format } from "@/lib/format";
import { isLocalTimeZone } from "@/lib/is-local-time-zone";
import { minutesOfDay } from "@/lib/zoned-clock-time";

import type { EventDetail } from "../../-components/event-detail";

// "09:00 to 18:00", "from 09:00" or "until 18:00"; null when neither time is set.
const hoursText = (
  { endTime, startTime }: Pick<EventDetail, "endTime" | "startTime">,
  { formatTime }: Format
): string | null => {
  const start = startTime === null ? null : formatTime(minutesOfDay(startTime));
  const end = endTime === null ? null : formatTime(minutesOfDay(endTime));

  if (start !== null && end !== null) {
    return `${start} to ${end}`;
  }

  if (start !== null) {
    return `from ${start}`;
  }

  return end === null ? null : `until ${end}`;
};

// Whose times the grid shows, unless they are the viewer's own, and when guests can book if
// the event has working hours; null when there is neither to say.
export const hoursNote = (
  event: Pick<EventDetail, "endTime" | "startTime" | "timeZone">,
  format: Format
): string | null => {
  const hours = hoursText(event, format);
  const zone = isLocalTimeZone(event.timeZone)
    ? null
    : `Times are in ${event.timeZone}.`;
  const offered = hours === null ? null : `Guests are offered ${hours}.`;

  if (zone !== null && offered !== null) {
    return `${zone} ${offered}`;
  }

  return zone ?? offered;
};
