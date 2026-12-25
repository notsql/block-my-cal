import { addDays } from "@/components/timetable/grid-geometry";

import type { EventDetail } from "./event-detail";

type EventDates = Pick<EventDetail, "endsOn" | "startsOn">;

// An event with no end date offers four weeks of days.
const OPEN_ENDED_DAYS = 28;

export const lastDay = ({ endsOn, startsOn }: EventDates): string =>
  endsOn ?? addDays(startsOn, OPEN_ENDED_DAYS - 1);

// Every day of the event as "YYYY-MM-DD", which sorts as text.
export const eventDays = (event: EventDates): string[] => {
  const last = lastDay(event);
  const days: string[] = [];

  for (let day = event.startsOn; day <= last; day = addDays(day, 1)) {
    days.push(day);
  }

  return days;
};
