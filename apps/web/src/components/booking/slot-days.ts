import { EventMode, EventStatus } from "@bmc/models/event";

import { formatDayHeading } from "@/lib/format";
import { toZonedClockTime } from "@/lib/zoned-clock-time";

import type { PublicEvent } from "./booking-types";

export interface SlotDay {
  day: string;
  label: string;
  slots: { time: string; value: string }[];
}

// Starts arrive earliest first, so each day's times stay in order.
export const groupSlotsByDay = (
  starts: Date[],
  timeZone: string
): SlotDay[] => {
  const days = new Map<string, SlotDay>();

  for (const start of starts) {
    const [day = "", time = ""] = toZonedClockTime(start, timeZone).split("T");
    const found = days.get(day) ?? {
      day,
      label: formatDayHeading(day),
      slots: [],
    };
    found.slots.push({ time, value: start.toISOString() });
    days.set(day, found);
  }

  return [...days.values()];
};

// The same rule the server applies before it takes a booking.
export const isTakingChoices = (
  event: Pick<PublicEvent, "bulkDeadline" | "mode" | "status">,
  now: Date
): boolean => {
  if (event.status !== EventStatus.Open) {
    return false;
  }

  if (event.mode !== EventMode.Bulk || event.bulkDeadline === null) {
    return true;
  }

  return now < event.bulkDeadline;
};
