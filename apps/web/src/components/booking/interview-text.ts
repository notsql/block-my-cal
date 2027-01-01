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
export const lengthText = (minutes: number): string => {
  const hours = Math.floor(minutes / MINUTES_PER_HOUR);
  const rest = minutes % MINUTES_PER_HOUR;

  return [
    hours === 0 ? [] : inUnit("hour", hours),
    rest === 0 ? [] : inUnit("minute", rest),
  ]
    .flat()
    .join(" ");
};

// "between 12/01/2027 and 20/01/2027".
const datesText = (
  { endsOn, startsOn }: PublicEvent,
  { formatDate }: Format
): string => {
  const firstDay = formatDate(startsOn);

  if (endsOn === null) {
    return `from ${firstDay}`;
  }

  if (endsOn === startsOn) {
    return `on ${firstDay}`;
  }

  return `between ${firstDay} and ${formatDate(endsOn)}`;
};

// "between 09:00 and 17:00", or null when neither time is set.
const hoursText = (
  { endTime, startTime }: PublicEvent,
  { formatTime }: Format
): string | null => {
  const start = startTime === null ? null : formatTime(minutesOfDay(startTime));
  const end = endTime === null ? null : formatTime(minutesOfDay(endTime));

  if (start !== null && end !== null) {
    return `between ${start} and ${end}`;
  }

  if (start !== null) {
    return `from ${start}`;
  }

  return end === null ? null : `until ${end}`;
};

// "between 12/01/2027 and 20/01/2027, between 09:00 and 17:00 each day".
const whenText = (event: PublicEvent, format: Format): string => {
  const dates = datesText(event, format);
  const hours = hoursText(event, format);

  if (hours === null) {
    return dates;
  }

  return event.endsOn === event.startsOn
    ? `${dates}, ${hours}`
    : `${dates}, ${hours} each day`;
};

// When the event's interviews are, where and for how long, in a sentence. The times are the
// event's own, so a guest elsewhere is told whose they are.
export const interviewText = (
  event: PublicEvent,
  guestTimeZone: string,
  format: Format
): string => {
  const hasTime = event.startTime !== null || event.endTime !== null;
  const zone =
    hasTime && guestTimeZone !== event.timeZone
      ? ` (${zoneName(event.timeZone)})`
      : "";

  return `Interviews are held ${whenText(event, format)}${zone}. ${PLACES[event.format]}, and last ${lengthText(event.slotMinutes)}.`;
};
