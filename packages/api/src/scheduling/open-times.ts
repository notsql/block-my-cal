import { isDuringEvent, localDayOf } from "./event-bounds";
import { dayGrid, isGridStart, localDate, slotLength } from "./slots";
import type { EngineEvent } from "./types";

// The times an event allows, whoever is free: on its grid, on its dates and wholly inside its
// working hours.

const MS_PER_MINUTE = 60_000;
const MINUTES_PER_HOUR = 60;
// How many days an event without an end date offers, counting the first.
const DAYS_WITHOUT_END = 14;

interface Days {
  first: Temporal.PlainDate;
  last: Temporal.PlainDate;
}

// The later of today and the event's first day, to its last. Over once first is after last.
const openDays = (event: EngineEvent, from: number): Days => {
  const today = localDate(from, event.timeZone);
  const startsOn = event.startsOn
    ? Temporal.PlainDate.from(event.startsOn)
    : today;
  const first =
    Temporal.PlainDate.compare(startsOn, today) > 0 ? startsOn : today;
  const last = event.endsOn
    ? Temporal.PlainDate.from(event.endsOn)
    : first.add({ days: DAYS_WITHOUT_END - 1 });

  return { first, last };
};

// "09:30" as milliseconds after midnight.
const sinceMidnight = (time: string): number => {
  const [hours = 0, minutes = 0] = time.split(":").map(Number);

  return (hours * MINUTES_PER_HOUR + minutes) * MS_PER_MINUTE;
};

const openStartsOn = (
  event: EngineEvent,
  date: Temporal.PlainDate
): number[] => {
  const { isPlain, starts } = dayGrid(date, event);
  const length = slotLength(event);

  // Wall time and elapsed time differ on these few days, so each slot is converted.
  if (!isPlain) {
    return starts.filter((startsAt) =>
      isDuringEvent(event, { startsAt, endsAt: startsAt + length })
    );
  }

  // The first start is midnight, so the hours need no time zone work for each slot.
  const [midnight = 0] = starts;
  const opensAt = event.startTime
    ? midnight + sinceMidnight(event.startTime)
    : Number.NEGATIVE_INFINITY;
  const closesAt = event.endTime
    ? midnight + sinceMidnight(event.endTime)
    : Number.POSITIVE_INFINITY;

  return starts.filter(
    (startsAt) => startsAt >= opensAt && startsAt + length <= closesAt
  );
};

// Every open time from an instant on, earliest first.
export const openStarts = (event: EngineEvent, from: number): number[] => {
  const { first, last } = openDays(event, from);
  const open: number[] = [];

  for (
    let date = first;
    Temporal.PlainDate.compare(date, last) <= 0;
    date = date.add({ days: 1 })
  ) {
    open.push(...openStartsOn(event, date));
  }

  return open.filter((startsAt) => startsAt >= from);
};

// Whether every one of these is an open time, without listing the event's.
export const areOpenStarts = (
  event: EngineEvent,
  starts: number[],
  from: number
): boolean => {
  const { first, last } = openDays(event, from);
  const firstDay = first.toString();
  const lastDay = last.toString();
  const length = slotLength(event);

  return starts.every((startsAt) => {
    if (startsAt < from || !isGridStart(event, startsAt)) {
      return false;
    }

    const day = localDayOf(event, startsAt);

    return (
      day >= firstDay &&
      day <= lastDay &&
      isDuringEvent(event, { startsAt, endsAt: startsAt + length })
    );
  });
};
