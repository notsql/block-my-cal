export interface MeetingTime {
  endsAt: Date;
  roomName: string | null;
  startsAt: Date;
  timeZone: string;
}

// Every formatter is in the event's own time zone, with DD/MM/YYYY dates and 24-hour times.
const formatters = (timeZone: string) => ({
  weekday: new Intl.DateTimeFormat("en-GB", { timeZone, weekday: "long" }),
  day: new Intl.DateTimeFormat("en-GB", {
    timeZone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }),
  clock: new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }),
});

// "Monday 11/01/2027"
export const describeMeetingDay = (time: MeetingTime): string => {
  const { weekday, day } = formatters(time.timeZone);

  return `${weekday.format(time.startsAt)} ${day.format(time.startsAt)}`;
};

// "09:00–09:30"
export const describeMeetingClock = (time: MeetingTime): string => {
  const { clock } = formatters(time.timeZone);

  return `${clock.format(time.startsAt)}–${clock.format(time.endsAt)}`;
};

// "11/01/2027, 09:00 to 09:30 (Asia/Singapore), in Room A"
export const describeMeetingTime = (time: MeetingTime): string => {
  const { day, clock } = formatters(time.timeZone);
  const when = `${day.format(time.startsAt)}, ${clock.format(time.startsAt)} to ${clock.format(time.endsAt)} (${time.timeZone})`;

  if (time.roomName === null) {
    return when;
  }

  return `${when}, in ${time.roomName}`;
};
