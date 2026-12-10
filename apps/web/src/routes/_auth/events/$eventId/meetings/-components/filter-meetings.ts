import { MeetingStatus } from "@bmc/models/meeting";

import { formatDayHeading } from "@/lib/format";
import { toZonedClockTime } from "@/lib/zoned-clock-time";

import type { Meeting } from "./meeting-types";

export const MeetingFilter = {
  All: "all",
  Attention: "attention",
  Draft: MeetingStatus.Draft,
  Sent: MeetingStatus.Sent,
  Cancelled: MeetingStatus.Cancelled,
} as const;
export type MeetingFilter = (typeof MeetingFilter)[keyof typeof MeetingFilter];

export const MEETING_FILTER_LABELS: [MeetingFilter, string][] = [
  [MeetingFilter.All, "All meetings"],
  [MeetingFilter.Attention, "Needs attention"],
  [MeetingFilter.Draft, "Drafts"],
  [MeetingFilter.Sent, "Sent"],
  [MeetingFilter.Cancelled, "Cancelled"],
];

// A cancelled meeting is over, whatever was wrong with it.
export const needsAttention = (meeting: Meeting): boolean =>
  meeting.needsAttention && meeting.status !== MeetingStatus.Cancelled;

const matches = (meeting: Meeting, filter: MeetingFilter): boolean => {
  if (filter === MeetingFilter.All) {
    return true;
  }

  if (filter === MeetingFilter.Attention) {
    return needsAttention(meeting);
  }

  return meeting.status === filter;
};

export const filterMeetings = (
  meetings: Meeting[],
  filter: MeetingFilter
): Meeting[] => meetings.filter((meeting) => matches(meeting, filter));

export const filterCounts = (meetings: Meeting[]): Map<MeetingFilter, number> =>
  new Map(
    MEETING_FILTER_LABELS.map(([filter]) => [
      filter,
      filterMeetings(meetings, filter).length,
    ])
  );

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

// Meetings arrive earliest first, so each day's list stays in order.
export const groupByDay = (
  meetings: Meeting[],
  timeZone: string
): { day: string; meetings: Meeting[] }[] => {
  const days = new Map<string, Meeting[]>();

  for (const meeting of meetings) {
    const day = dayOf(meeting.startsAt, timeZone);
    days.set(day, [...(days.get(day) ?? []), meeting]);
  }

  return [...days].map(([day, found]) => ({ day, meetings: found }));
};

// "10:00–10:30" in the event's zone.
export const meetingTime = (meeting: Meeting, timeZone: string): string =>
  `${clockOf(meeting.startsAt, timeZone)}–${clockOf(meeting.endsAt, timeZone)}`;

// "Sat 09/01 10:00–10:30": tells one meeting's controls from another's.
export const meetingName = (meeting: Meeting, timeZone: string): string =>
  `${formatDayHeading(dayOf(meeting.startsAt, timeZone))} ${meetingTime(meeting, timeZone)}`;

const plural = new Intl.PluralRules("en-GB");

export const meetingCount = (count: number): string =>
  plural.select(count) === "one" ? "1 meeting" : `${count} meetings`;
