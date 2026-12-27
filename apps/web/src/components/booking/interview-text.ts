import { EventFormat } from "@bmc/models/event";

import type { Format } from "@/lib/format";
import { zoneName } from "@/lib/zone-name";
import { minutesOfDay } from "@/lib/zoned-clock-time";

import type { PublicEvent } from "./booking-types";

const MINUTES_PER_HOUR = 60;

const PLACES: Record<EventFormat, string> = {
  [EventFormat.Online]: "Online",
  [EventFormat.InPerson]: "In person",
  [EventFormat.Hybrid]: "Online or in person",
};

const inUnit = (unit: "hour" | "minute", count: number): string =>
  new Intl.NumberFormat("en-GB", {
    style: "unit",
    unit,
    unitDisplay: "long",
  }).format(count);

// 90 → "1 hour 30 minutes".
const lengthText = (minutes: number): string => {
  const hours = Math.floor(minutes / MINUTES_PER_HOUR);
  const rest = minutes % MINUTES_PER_HOUR;

  return [
    hours === 0 ? [] : inUnit("hour", hours),
    rest === 0 ? [] : inUnit("minute", rest),
  ]
    .flat()
    .join(" ");
};

// "between 12/01/2027, 09:00 and 20/01/2027, 17:00": an older server sends no times.
const whenText = (
  { endsOn, endTime = null, startsOn, startTime = null }: PublicEvent,
  { formatDate, formatTime }: Format
): string => {
  const start = startTime === null ? null : formatTime(minutesOfDay(startTime));
  const end = endTime === null ? null : formatTime(minutesOfDay(endTime));
  const firstDay = formatDate(startsOn);
  const from = start === null ? firstDay : `${firstDay}, ${start}`;

  if (endsOn === null) {
    return `from ${from}`;
  }

  if (endsOn !== startsOn) {
    const lastDay = formatDate(endsOn);

    return `between ${from} and ${end === null ? lastDay : `${lastDay}, ${end}`}`;
  }

  if (start !== null && end !== null) {
    return `on ${firstDay}, between ${start} and ${end}`;
  }

  if (start !== null) {
    return `on ${firstDay}, from ${start}`;
  }

  return end === null ? `on ${firstDay}` : `on ${firstDay}, until ${end}`;
};

// When the event's interviews are, where and for how long, in a sentence. The times are the
// event's own, so a guest elsewhere is told whose they are.
export const interviewText = (
  event: PublicEvent,
  guestTimeZone: string,
  format: Format
): string => {
  const endTime = event.endsOn === null ? null : event.endTime;
  const hasTime = Boolean(event.startTime ?? endTime);
  const zone =
    hasTime && guestTimeZone !== event.timeZone
      ? ` (${zoneName(event.timeZone)})`
      : "";

  return `Interviews are held ${whenText(event, format)}${zone}. ${PLACES[event.format]}, and last ${lengthText(event.slotMinutes)}.`;
};
