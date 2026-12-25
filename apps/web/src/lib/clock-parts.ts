const MINUTES_PER_HOUR = 60;

export interface ClockParts {
  hour: number;
  minute: number;
}

// 570 → 9 and 30.
export const toClockParts = (minutes: number): ClockParts => ({
  hour: Math.floor(minutes / MINUTES_PER_HOUR),
  minute: minutes % MINUTES_PER_HOUR,
});

export const fromClockParts = ({ hour, minute }: ClockParts): number =>
  hour * MINUTES_PER_HOUR + minute;

// 0 → "00".
export const formatMinute = (minute: number): string =>
  String(minute).padStart(2, "0");
