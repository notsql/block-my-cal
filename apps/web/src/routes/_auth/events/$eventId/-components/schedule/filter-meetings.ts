import { MeetingStatus } from "@bmc/models/meeting";

import { formatDayHeading } from "@/lib/format";
import { toZonedClockTime } from "@/lib/zoned-clock-time";

import type { Meeting } from "./meeting-types";

// A cancelled meeting is over, whatever was wrong with it.
export const needsAttention = (meeting: Meeting): boolean =>
  meeting.needsAttention && meeting.status !== MeetingStatus.Cancelled;

// The server refuses to send a draft that needs attention.
export const sendableIds = (meetings: Meeting[]): string[] =>
  meetings
    .filter(
      (meeting) =>
        meeting.status === MeetingStatus.Draft && !meeting.needsAttention
    )
    .map(({ id }) => id);

const dayOf = (instant: Date, timeZone: string): string =>
  toZonedClockTime(instant, timeZone).split("T")[0] ?? "";

const clockOf = (instant: Date, timeZone: string): string =>
  toZonedClockTime(instant, timeZone).split("T")[1] ?? "";

// "10:00–10:30" in the event's zone.
export const meetingTime = (meeting: Meeting, timeZone: string): string =>
  `${clockOf(meeting.startsAt, timeZone)}–${clockOf(meeting.endsAt, timeZone)}`;

// "Sat 09/01" in the event's zone.
export const meetingDay = (meeting: Meeting, timeZone: string): string =>
  formatDayHeading(dayOf(meeting.startsAt, timeZone));

// "Sat 09/01 10:00–10:30": tells one meeting's controls from another's.
export const meetingName = (meeting: Meeting, timeZone: string): string =>
  `${meetingDay(meeting, timeZone)} ${meetingTime(meeting, timeZone)}`;

const plural = new Intl.PluralRules("en-GB");

export const meetingCount = (count: number): string =>
  plural.select(count) === "one" ? "1 meeting" : `${count} meetings`;
