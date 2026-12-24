import { useWideTimetable } from "./use-wide-timetable";

const WEEK = 7;
const PHONE_DAYS = 3;

// A week fits from sm up; a phone shows three days so each cell stays tappable.
export const useDaysPerPage = (): number =>
  useWideTimetable() ? WEEK : PHONE_DAYS;
