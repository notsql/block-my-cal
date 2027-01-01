import type { OfferedTimes } from "@bmc/models/guest";
import type { TimeRange } from "@bmc/models/time-range";

// Clock times in Singapore, which runs 8 hours ahead of UTC all year, on the event's first day
// unless told otherwise.
export const timeRange = (
  from: string,
  to: string,
  day = "2027-01-09"
): TimeRange => ({
  startsAt: new Date(`${day}T${from}:00+08:00`),
  endsAt: new Date(`${day}T${to}:00+08:00`),
});

export const TEN_TO_HALF_PAST = timeRange("10:00", "10:30");
export const TEN_TO_ELEVEN = timeRange("10:00", "11:00");

// What the server answers when asked for the times on offer.
export const offering = (...times: TimeRange[]): OfferedTimes => ({
  isNoneFree: false,
  times,
});

// The same while nobody is free, when it gives every time the event allows.
export const openTo = (...times: TimeRange[]): OfferedTimes => ({
  isNoneFree: true,
  times,
});
