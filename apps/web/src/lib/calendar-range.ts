import { fromIsoDate } from "./iso-date";

const YEARS_AHEAD = 10;
const JANUARY = 0;
const DECEMBER = 11;

const toDate = (isoDate = ""): Date | null =>
  isoDate === "" ? null : fromIsoDate(isoDate);

const firstMonth = (from: Date | null, value: Date | null, now: Date): Date => {
  if (from !== null) {
    const earliest = value !== null && value < from ? value : from;

    return new Date(earliest.getFullYear(), earliest.getMonth(), 1);
  }

  const thisYear = now.getFullYear();
  const year = Math.min(thisYear, value?.getFullYear() ?? thisYear);

  return new Date(year, JANUARY, 1);
};

// The months a calendar's dropdowns offer: from this January, or the month of `from`, to
// December ten years on, stretched to take in the date already chosen.
export const calendarRange = ({
  from,
  now,
  value,
}: {
  from?: string;
  now: Date;
  value?: string;
}): { endMonth: Date; startMonth: Date } => {
  const chosen = toDate(value);
  const lastYear = now.getFullYear() + YEARS_AHEAD;
  const endYear = Math.max(lastYear, chosen?.getFullYear() ?? lastYear);

  return {
    startMonth: firstMonth(toDate(from), chosen, now),
    endMonth: new Date(endYear, DECEMBER, 1),
  };
};
