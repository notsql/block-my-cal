import { EventMode } from "@bmc/models/event";

import { FORMAT_LABEL } from "@/components/event/event-labels";
import type { Format } from "@/lib/format";
import { zoneName } from "@/lib/zone-name";

import type { PublicEvent } from "./booking-types";

// What guests are told about an event under its name.
export const EventFact = {
  Dates: "dates",
  Length: "meeting-length",
  Format: "format",
  TimeZone: "time-zone",
  Deadline: "deadline",
} as const;
export type EventFact = (typeof EventFact)[keyof typeof EventFact];

export type EventWithFacts = Pick<
  PublicEvent,
  | "bulkDeadline"
  | "endsOn"
  | "format"
  | "mode"
  | "slotMinutes"
  | "startsOn"
  | "timeZone"
>;

// In the order they are listed.
export const eventFacts = ({
  bulkDeadline,
  mode,
}: Pick<EventWithFacts, "bulkDeadline" | "mode">): EventFact[] => {
  const facts: EventFact[] = [
    EventFact.Dates,
    EventFact.Length,
    EventFact.Format,
    EventFact.TimeZone,
  ];

  return mode === EventMode.Bulk && bulkDeadline !== null
    ? [...facts, EventFact.Deadline]
    : facts;
};

export const factText = (
  event: EventWithFacts,
  fact: EventFact,
  { formatDateRange, formatDateTime }: Format
): string => {
  const { bulkDeadline, endsOn, format, slotMinutes, startsOn, timeZone } =
    event;

  switch (fact) {
    case EventFact.Dates:
      return formatDateRange(startsOn, endsOn);
    case EventFact.Length:
      return `${slotMinutes} minutes`;
    case EventFact.Format:
      return FORMAT_LABEL[format];
    case EventFact.TimeZone:
      return zoneName(timeZone, "short");
    default:
      return bulkDeadline === null
        ? ""
        : `Choices close ${formatDateTime(bulkDeadline, timeZone)}`;
  }
};
