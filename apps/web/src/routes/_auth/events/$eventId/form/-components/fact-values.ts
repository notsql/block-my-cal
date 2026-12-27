import type { EventSettings } from "@bmc/models/event";
import {
  EventFormat,
  eventSettingsShape,
  withEventRules,
} from "@bmc/models/event";
import { z } from "zod";

import { EventFact } from "@/components/booking/event-fact";

import type { EventDetail } from "../../-components/event-detail";
import { eventToSettings } from "../../settings/-components/event-to-settings";

export type FactValues = Pick<
  EventSettings,
  "bulkDeadline" | "endsOn" | "format" | "slotMinutes" | "startsOn" | "timeZone"
>;

export const factValues = (event: EventDetail): FactValues => {
  const { bulkDeadline, endsOn, format, slotMinutes, startsOn, timeZone } =
    eventToSettings(event);

  return { bulkDeadline, endsOn, format, slotMinutes, startsOn, timeZone };
};

const { bulkDeadline, endsOn, format, slotMinutes, startsOn, timeZone } =
  eventSettingsShape;

export const factSchema = withEventRules(
  z.object({ bulkDeadline, endsOn, format, slotMinutes, startsOn, timeZone })
);

// What saving one fact changes. The others may be out of date by then, so they are left out.
export const factChanges = (
  fact: EventFact,
  values: FactValues
): Partial<EventSettings> => {
  switch (fact) {
    case EventFact.Dates:
      return { startsOn: values.startsOn, endsOn: values.endsOn };
    case EventFact.Length:
      return { slotMinutes: values.slotMinutes };
    case EventFact.Format:
      // Online meetings need no room, as on the settings screen.
      return values.format === EventFormat.Online
        ? { format: values.format, requireRoom: false }
        : { format: values.format };
    case EventFact.TimeZone:
      return { timeZone: values.timeZone };
    default:
      return { bulkDeadline: values.bulkDeadline };
  }
};
