import { MeetingStatus } from "@bmc/models/meeting";

import type { Format } from "@/lib/format";
import { minutesOfDay, toZonedClockTime } from "@/lib/zoned-clock-time";

import type { Meeting } from "./meeting-types";

// A cancelled meeting is over, whatever was wrong with it.
export const needsAttention = (meeting: Meeting): boolean =>
  meeting.needsAttention && meeting.status !== MeetingStatus.Cancelled;

// The server refuses to send a meeting that needs attention. A sent one can go out again, to
// guests who joined it since.
export const sendableIds = (meetings: Meeting[]): string[] =>
  meetings
    .filter(
      (meeting) =>
        meeting.status !== MeetingStatus.Cancelled && !meeting.needsAttention
    )
    .map(({ id }) => id);

const clockOf = (instant: Date, timeZone: string): string =>
  toZonedClockTime(instant, timeZone).split("T")[1] ?? "";

// "10:00–10:30" in the event's zone.
export const meetingTime = (
  meeting: Meeting,
  timeZone: string,
  { formatTime }: Format
): string => {
  const [start, end] = [meeting.startsAt, meeting.endsAt].map((instant) =>
    formatTime(minutesOfDay(clockOf(instant, timeZone)))
  );

  return `${start}–${end}`;
};

// "Sat 09/01" in the event's zone.
export const meetingDay = (
  meeting: Meeting,
  timeZone: string,
  { formatDayHeading }: Format
): string => {
  const [day = ""] = toZonedClockTime(meeting.startsAt, timeZone).split("T");

  return formatDayHeading(day);
};

// "Sat 09/01 10:00–10:30": tells one meeting's controls from another's.
export const meetingName = (
  meeting: Meeting,
  timeZone: string,
  format: Format
): string =>
  `${meetingDay(meeting, timeZone, format)} ${meetingTime(meeting, timeZone, format)}`;

const plural = new Intl.PluralRules("en-GB");

export const meetingCount = (count: number): string =>
  plural.select(count) === "one" ? "1 meeting" : `${count} meetings`;
