import { minutesOfDay, toZonedClockTime } from "@/lib/zoned-clock-time";

const MINUTES_PER_DAY = 1440;
const START_STEP = 5;

// Instants as "YYYY-MM-DD" → the starts on that day in minutes after midnight, in the event's zone.
export const byDay = (
  instants: Date[],
  timeZone: string
): Map<string, Set<number>> => {
  const days = new Map<string, Set<number>>();

  for (const instant of instants) {
    const [day = "", clock = ""] = toZonedClockTime(instant, timeZone).split(
      "T"
    );
    const times = days.get(day) ?? new Set<number>();

    times.add(minutesOfDay(clock));
    days.set(day, times);
  }

  return days;
};

// Every start the server takes in a day.
export const everyStart = (): number[] => {
  const times: number[] = [];

  for (let minutes = 0; minutes < MINUTES_PER_DAY; minutes += START_STEP) {
    times.push(minutes);
  }

  return times;
};
