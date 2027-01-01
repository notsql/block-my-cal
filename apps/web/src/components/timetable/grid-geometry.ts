import { minutesOfDay } from "@/lib/zoned-clock-time";

const MINUTES_PER_DAY = 1440;
const DAY_STARTS = 480;
const DAY_ENDS = 1200;
const MS_PER_DAY = 86_400_000;

// A week at a time; a phone scrolls sideways through it.
export const DAYS_PER_PAGE = 7;

// The cells free time is marked in, whatever an interview's length.
export const CELL_MINUTES = 15;

// The schedule's cells: one per interview length. Very short ones are grouped, or the grid would
// run to hundreds of rows a day.
export const cellMinutes = (slotMinutes: number): number =>
  Math.ceil(CELL_MINUTES / slotMinutes) * slotMinutes;

// An event's working hours, "HH:mm" or null for no limit on that side.
export interface WorkingHours {
  endTime: string | null;
  slotMinutes: number;
  startTime: string | null;
}

// Whether a cell holds a whole interview within the hours.
const holdsInterview = (
  start: number,
  cell: number,
  { endTime, slotMinutes, startTime }: WorkingHours
): boolean => {
  const opens = startTime === null ? DAY_STARTS : minutesOfDay(startTime);
  const closes = endTime === null ? DAY_ENDS : minutesOfDay(endTime);
  const earliest =
    Math.ceil(Math.max(start, opens) / slotMinutes) * slotMinutes;

  return earliest + slotMinutes <= Math.min(start + cell, closes);
};

// Cell starts from midnight, none crossing the next midnight. Only
// those in the event's hours, or in the usual ones when it has none, unless all are asked for
// or no interview fits its hours.
export const rowStarts = (
  cell: number,
  allHours: boolean,
  hours?: WorkingHours
): number[] => {
  const starts: number[] = [];

  for (let start = 0; start + cell <= MINUTES_PER_DAY; start += cell) {
    starts.push(start);
  }

  if (allHours) {
    return starts;
  }

  if (
    hours === undefined ||
    (hours.startTime === null && hours.endTime === null)
  ) {
    return starts.filter(
      (start) => start >= DAY_STARTS && start + cell <= DAY_ENDS
    );
  }

  const working = starts.filter((start) => holdsInterview(start, cell, hours));

  return working.length === 0 ? starts : working;
};

// The rows free time is marked in: those with any of the event's hours in them, unless all are
// asked for or no interview fits its hours.
export const markingRows = (
  allHours: boolean,
  { endTime, slotMinutes, startTime }: WorkingHours
): number[] => {
  const starts = rowStarts(CELL_MINUTES, true);
  const opens = startTime === null ? DAY_STARTS : minutesOfDay(startTime);
  const closes = endTime === null ? DAY_ENDS : minutesOfDay(endTime);

  if (allHours || closes - opens < slotMinutes) {
    return starts;
  }

  return starts.filter(
    (start) => start < closes && start + CELL_MINUTES > opens
  );
};

export const addDays = (isoDate: string, days: number): string =>
  new Date(new Date(isoDate).getTime() + days * MS_PER_DAY)
    .toISOString()
    .slice(0, 10);

// ISO dates sort as text, so the last day compares as a string.
export const pageDays = (
  startsOn: string,
  endsOn: string | null,
  page: number,
  perPage: number
): string[] => {
  const days: string[] = [];

  for (let index = 0; index < perPage; index += 1) {
    const day = addDays(startsOn, page * perPage + index);

    if (endsOn !== null && day > endsOn) {
      break;
    }

    days.push(day);
  }

  return days;
};

export const hasNextPage = (
  startsOn: string,
  endsOn: string | null,
  page: number,
  perPage: number
): boolean =>
  endsOn === null || addDays(startsOn, (page + 1) * perPage) <= endsOn;

// The page a day is on, or the first when it is outside the event.
export const pageWithDay = (
  startsOn: string,
  endsOn: string | null,
  day: string,
  perPage: number
): number => {
  if (day < startsOn) {
    return 0;
  }

  if (endsOn !== null && day > endsOn) {
    return 0;
  }

  const daysIn =
    (new Date(day).getTime() - new Date(startsOn).getTime()) / MS_PER_DAY;

  return Math.floor(daysIn / perPage);
};
