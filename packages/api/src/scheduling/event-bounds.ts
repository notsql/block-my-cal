import { zonedToInstant } from "../lib/time";
import type { EngineEvent, Range } from "./types";

// Per event object, as every slot weighed is checked against the same two instants.
const bounds = new WeakMap<EngineEvent, Range>();

const instantOf = (
  date: string | null | undefined,
  time: string | null | undefined,
  timeZone: string
): number | undefined =>
  date && time
    ? zonedToInstant(`${date}T${time}`, timeZone).getTime()
    : undefined;

const boundsOf = (event: EngineEvent): Range => {
  const known = bounds.get(event);

  if (known) {
    return known;
  }

  const { endsOn, endTime, startsOn, startTime, timeZone } = event;
  const found = {
    startsAt:
      instantOf(startsOn, startTime, timeZone) ?? Number.NEGATIVE_INFINITY,
    endsAt: instantOf(endsOn, endTime, timeZone) ?? Number.POSITIVE_INFINITY,
  };
  bounds.set(event, found);

  return found;
};

// Whether an interview starts once the event has opened and finishes before it ends. For
// placing guests only: an organiser may still put a meeting outside by hand.
export const isDuringEvent = (event: EngineEvent, slot: Range): boolean => {
  const { endsAt, startsAt } = boundsOf(event);

  return slot.startsAt >= startsAt && slot.endsAt <= endsAt;
};
