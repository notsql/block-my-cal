import type { TimeRange } from "@bmc/models/time-range";

import type { Range } from "../scheduling/types";

// For a relational query's `with` on guests: when each is free, earliest first.
export const guestTimesQuery = {
  availability: {
    columns: { startsAt: true, endsAt: true },
    orderBy: { startsAt: "asc" },
  },
} as const;

export const toRange = ({ endsAt, startsAt }: TimeRange): Range => ({
  startsAt: startsAt.getTime(),
  endsAt: endsAt.getTime(),
});

export const toTimeRange = ({ endsAt, startsAt }: Range): TimeRange => ({
  startsAt: new Date(startsAt),
  endsAt: new Date(endsAt),
});
