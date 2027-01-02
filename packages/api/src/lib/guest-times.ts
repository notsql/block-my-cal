import type { TimeRange } from "@bmc/models/time-range";

import { gridSlots, slotLength } from "../scheduling/slots";
import type { EngineEvent, Range } from "../scheduling/types";
import { mergeRanges } from "./time";

// For a relational query's `with` on guests: when each is free, earliest first.
export const guestTimesQuery = {
  availability: {
    columns: { startsAt: true, endsAt: true },
    orderBy: { startsAt: "asc" },
  },
} as const;

type Interview = Pick<EngineEvent, "slotMinutes">;

export const toRange = ({ endsAt, startsAt }: TimeRange): Range => ({
  startsAt: startsAt.getTime(),
  endsAt: endsAt.getTime(),
});

export const toTimeRange = ({ endsAt, startsAt }: Range): TimeRange => ({
  startsAt: new Date(startsAt),
  endsAt: new Date(endsAt),
});

// Starts from a web app from before times were ranges, each an interview long.
const rangesFrom = (starts: Date[], event: Interview): TimeRange[] =>
  mergeRanges(
    starts.map((startsAt) => ({
      startsAt,
      endsAt: new Date(startsAt.getTime() + slotLength(event)),
    }))
  );

// What a guest sends: ranges or, from a web app from before them, starts.
export const chosenTimes = (
  { slotStarts = [], times = [] }: { slotStarts?: Date[]; times?: TimeRange[] },
  event: Interview
): TimeRange[] =>
  times.length > 0 ? mergeRanges(times) : rangesFrom(slotStarts, event);

// Both forms of a guest's times, for the views they are shown in.
export const timesView = (
  times: TimeRange[],
  event: Pick<EngineEvent, "slotMinutes" | "timeZone">
): { slotStarts: Date[]; times: TimeRange[] } => ({
  times,
  slotStarts: times.flatMap((range) =>
    gridSlots(event, toRange(range)).map(({ startsAt }) => new Date(startsAt))
  ),
});
