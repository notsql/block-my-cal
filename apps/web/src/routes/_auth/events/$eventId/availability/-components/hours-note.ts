import type { Format } from "@/lib/format";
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

// Whose times the grid shows, and when guests can book if the event has working hours.
export const hoursNote = (
  event: Pick<EventDetail, "endTime" | "startTime" | "timeZone">,
  format: Format
): string => {
  const zone = `Times are in ${event.timeZone}.`;
  const hours = hoursText(event, format);

  return hours === null ? zone : `${zone} Guests are offered ${hours}.`;
};
