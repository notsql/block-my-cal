import type { EngineEvent, Range } from "./types";

// A moment as the event's own clocks show it: "2027-01-11" and "09:30".
interface LocalTime {
  day: string;
  time: string;
}

const DAY_LENGTH = 10;

// Moments already converted, per event object: a request weighs the same few hundred again
// and again, and one slot's end is often the next one's start.
const localTimes = new WeakMap<EngineEvent, Map<number, LocalTime>>();

const localTimeOf = (event: EngineEvent, instant: number): LocalTime => {
  let known = localTimes.get(event);

  if (!known) {
    known = new Map();
    localTimes.set(event, known);
  }

  const found = known.get(instant);

  if (found) {
    return found;
  }

  const clock = Temporal.Instant.fromEpochMilliseconds(instant)
    .toZonedDateTimeISO(event.timeZone)
    .toPlainDateTime()
    .toString({ smallestUnit: "minute" });
  const local = {
    day: clock.slice(0, DAY_LENGTH),
    time: clock.slice(DAY_LENGTH + 1),
  };
  known.set(instant, local);

  return local;
};

// The day a moment falls on in the event's zone: "2027-01-11".
export const localDayOf = (event: EngineEvent, instant: number): string =>
  localTimeOf(event, instant).day;

// Whether an interview lies inside the working hours of the day it is on, and that day inside
// the event's dates. Without a time, that side has no limit. For placing guests only: an
// organiser may still put a meeting outside by hand.
export const isDuringEvent = (event: EngineEvent, slot: Range): boolean => {
  const { endsOn, endTime, startsOn, startTime } = event;

  if (!(startTime || endTime)) {
    return true;
  }

  const start = localTimeOf(event, slot.startsAt);

  if (
    startTime &&
    (start.time < startTime || (startsOn && start.day < startsOn))
  ) {
    return false;
  }

  if (!endTime) {
    return true;
  }

  const end = localTimeOf(event, slot.endsAt);

  return (
    end.day === start.day &&
    end.time <= endTime &&
    (!endsOn || end.day <= endsOn)
  );
};
