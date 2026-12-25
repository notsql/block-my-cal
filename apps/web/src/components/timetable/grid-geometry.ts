const MINUTES_PER_DAY = 1440;
const MIN_CELL_MINUTES = 15;
const DAY_STARTS = 480;
const DAY_ENDS = 1200;
const MS_PER_DAY = 86_400_000;

// A week at a time; a phone scrolls sideways through it.
export const DAYS_PER_PAGE = 7;

// One cell per interview slot, so a filled cell is a slot guests can book. Very short
// slots are grouped, or the grid would run to hundreds of rows a day.
export const cellMinutes = (slotMinutes: number): number =>
  Math.ceil(MIN_CELL_MINUTES / slotMinutes) * slotMinutes;

// Cell starts from midnight, as the server cuts slots, none crossing the next midnight.
export const rowStarts = (cell: number, allHours: boolean): number[] => {
  const starts: number[] = [];

  for (let start = 0; start + cell <= MINUTES_PER_DAY; start += cell) {
    if (allHours || (start >= DAY_STARTS && start + cell <= DAY_ENDS)) {
      starts.push(start);
    }
  }

  return starts;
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
