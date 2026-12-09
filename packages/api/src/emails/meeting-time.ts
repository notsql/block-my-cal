export interface MeetingTime {
  endsAt: Date;
  roomName: string | null;
  startsAt: Date;
  timeZone: string;
}

// "11/01/2027, 09:00 to 09:30 (Asia/Singapore), in Room A": the event's own time zone,
// DD/MM/YYYY and 24-hour times.
export const describeMeetingTime = (time: MeetingTime): string => {
  const day = new Intl.DateTimeFormat("en-GB", {
    timeZone: time.timeZone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  const clock = new Intl.DateTimeFormat("en-GB", {
    timeZone: time.timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const when = `${day.format(time.startsAt)}, ${clock.format(time.startsAt)} to ${clock.format(time.endsAt)} (${time.timeZone})`;

  if (time.roomName === null) {
    return when;
  }

  return `${when}, in ${time.roomName}`;
};
