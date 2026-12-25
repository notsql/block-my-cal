import { fromZonedClockTime } from "@/lib/zoned-clock-time";

import { eventDays } from "../../../-components/event-days";
import type { RoomEvent } from "./room-types";

// One block for each of the event's days that falls on a chosen weekday, 0 being Sunday.
export const roomBlocks = ({
  endsOn,
  from,
  startsOn,
  timeZone,
  to,
  weekdays,
}: Pick<RoomEvent, "endsOn" | "startsOn" | "timeZone"> & {
  // Minutes after midnight; `to` may be 1440, the end of the day.
  from: number;
  to: number;
  weekdays: number[];
}): { endsAt: Date; startsAt: Date }[] =>
  eventDays({ endsOn, startsOn })
    .filter((day) => weekdays.includes(new Date(day).getUTCDay()))
    .map((day) => ({
      startsAt: fromZonedClockTime(day, from, timeZone),
      endsAt: fromZonedClockTime(day, to, timeZone),
    }))
    // Hours the clocks skip over leave nothing of that day.
    .filter(({ endsAt, startsAt }) => endsAt > startsAt);
