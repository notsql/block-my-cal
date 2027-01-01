import { mergeRanges } from "../lib/time";
import { localTimeOf } from "./event-bounds";
import { intersect, startsInside, timesFrom } from "./ranges";
import { gridSlots, localDate, localDay, slotLength } from "./slots";
import type { EngineEvent, Range } from "./types";

// The times an event allows, whoever is free: on its dates and inside its working hours.

const MS_PER_MINUTE = 60_000;
const MINUTES_PER_HOUR = 60;
// How many days an event without an end date offers, counting the first.
const DAYS_WITHOUT_END = 14;

// Each day's open hours, per event object, so every guest on a day shares them.
const dayHours = new WeakMap<EngineEvent, Map<string, Range[]>>();

// "09:30" as milliseconds after midnight.
const sinceMidnight = (time: string): number => {
  const [hours = 0, minutes = 0] = time.split(":").map(Number);

  return (hours * MINUTES_PER_HOUR + minutes) * MS_PER_MINUTE;
};

const computeHours = (
  event: EngineEvent,
  date: Temporal.PlainDate
): Range[] => {
  const { endTime, startTime } = event;
  const { endsAt, isPlain, startsAt } = localDay(date, event.timeZone);

  if (!(startTime || endTime)) {
    return [{ startsAt, endsAt }];
  }

  if (isPlain) {
    return [
      {
        startsAt: startsAt + sinceMidnight(startTime ?? "00:00"),
        endsAt: endTime ? startsAt + sinceMidnight(endTime) : endsAt,
      },
    ];
  }

  // Wall time and elapsed time differ on these few days, so each minute is converted.
  const minutes: Range[] = [];

  for (let at = startsAt; at < endsAt; at += MS_PER_MINUTE) {
    const { time } = localTimeOf(event, at);

    if ((!startTime || time >= startTime) && (!endTime || time < endTime)) {
      minutes.push({ startsAt: at, endsAt: at + MS_PER_MINUTE });
    }
  }

  return mergeRanges(minutes);
};

const hoursOn = (event: EngineEvent, date: Temporal.PlainDate): Range[] => {
  let known = dayHours.get(event);

  if (!known) {
    known = new Map();
    dayHours.set(event, known);
  }

  const key = date.toString();
  const found = known.get(key);

  if (found) {
    return found;
  }

  const hours = computeHours(event, date);
  known.set(key, hours);

  return hours;
};

// The open time of each day within a range, earliest first. Days stay apart even where they
// touch, as no new meeting crosses midnight.
export const openDuring = (event: EngineEvent, within: Range): Range[] => {
  const from = localDate(within.startsAt, event.timeZone);
  const until = localDate(within.endsAt - 1, event.timeZone);
  const startsOn = event.startsOn
    ? Temporal.PlainDate.from(event.startsOn)
    : from;
  const endsOn = event.endsOn ? Temporal.PlainDate.from(event.endsOn) : until;
  const first =
    Temporal.PlainDate.compare(startsOn, from) > 0 ? startsOn : from;
  const last = Temporal.PlainDate.compare(endsOn, until) < 0 ? endsOn : until;
  const open: Range[] = [];

  for (
    let date = first;
    Temporal.PlainDate.compare(date, last) <= 0;
    date = date.add({ days: 1 })
  ) {
    open.push(...hoursOn(event, date));
  }

  return intersect(open, [within]);
};

// Everything an interview could cover from an instant on, merged and earliest first: on the
// event's days, or its next 14 if it has no end date.
export const openTimes = (event: EngineEvent, from: number): Range[] => {
  const today = localDate(from, event.timeZone);
  const startsOn = event.startsOn
    ? Temporal.PlainDate.from(event.startsOn)
    : today;
  const first =
    Temporal.PlainDate.compare(startsOn, today) > 0 ? startsOn : today;
  const last = event.endsOn
    ? Temporal.PlainDate.from(event.endsOn)
    : first.add({ days: DAYS_WITHOUT_END - 1 });
  const { endsAt } = localDay(last, event.timeZone);

  if (endsAt <= from) {
    return [];
  }

  const open = openDuring(event, { startsAt: from, endsAt });
  const length = slotLength(event);

  return mergeRanges(timesFrom(startsInside(open, length), length));
};

// The starts on the old grid within them.
export const openStarts = (event: EngineEvent, from: number): number[] =>
  openTimes(event, from).flatMap((range) =>
    gridSlots(event, range).map(({ startsAt }) => startsAt)
  );
