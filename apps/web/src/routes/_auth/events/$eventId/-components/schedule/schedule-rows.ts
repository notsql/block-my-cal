import { MemberStatus } from "@bmc/models/event-member";
import { GuestStatus } from "@bmc/models/guest";

import { GUEST_STATUS_LABELS } from "../guest-status-labels";
import type { Member } from "../people-types";
import { needsAttention } from "./filter-meetings";
import type { Guest } from "./guest-types";
import type { Meeting } from "./meeting-types";

// One guest and the meeting they are on, if any.
export interface ScheduleRow {
  guest: Guest;
  meeting: Meeting | null;
}

export const RowFilter = {
  All: "all",
  Attention: "attention",
  ...GuestStatus,
} as const;
export type RowFilter = (typeof RowFilter)[keyof typeof RowFilter];

export const ROW_FILTER_LABELS: [RowFilter, string][] = [
  [RowFilter.All, "Everyone"],
  [RowFilter.Attention, "Needs attention"],
  ...GUEST_STATUS_LABELS,
];

const byName = (a: Guest, b: Guest): number => a.name.localeCompare(b.name);

// Meetings arrive earliest first; guests still without one follow by name.
// A host sees only the guests on the meetings they were given.
export const scheduleRows = (
  guests: Guest[],
  meetings: Meeting[],
  showUnscheduled: boolean
): ScheduleRow[] => {
  const scheduled = meetings.flatMap((meeting) =>
    guests
      .filter((guest) => guest.meetingId === meeting.id)
      .map((guest) => ({ guest, meeting }))
  );

  if (!showUnscheduled) {
    return scheduled;
  }

  const waiting = guests
    .filter((guest) => !meetings.some(({ id }) => id === guest.meetingId))
    .toSorted(byName)
    .map((guest) => ({ guest, meeting: null }));

  return [...scheduled, ...waiting];
};

const matches = (row: ScheduleRow, filter: RowFilter): boolean => {
  if (filter === RowFilter.All) {
    return true;
  }

  if (filter === RowFilter.Attention) {
    return row.meeting !== null && needsAttention(row.meeting);
  }

  return row.guest.status === filter;
};

export const filterRows = (
  rows: ScheduleRow[],
  query: string,
  filter: RowFilter
): ScheduleRow[] => {
  const needle = query.trim().toLowerCase();

  return rows.filter(
    (row) =>
      matches(row, filter) &&
      (row.guest.name.toLowerCase().includes(needle) ||
        row.guest.email.toLowerCase().includes(needle))
  );
};

export const filterCounts = (rows: ScheduleRow[]): Map<RowFilter, number> =>
  new Map(
    ROW_FILTER_LABELS.map(([filter]) => [
      filter,
      filterRows(rows, "", filter).length,
    ])
  );

// Each meeting once, in the rows' order: what the calendar draws.
export const rowMeetings = (rows: ScheduleRow[]): Meeting[] => [
  ...new Map(
    rows.flatMap(({ meeting }) =>
      meeting === null ? [] : [[meeting.id, meeting] as const]
    )
  ).values(),
];

// Enough interviewer columns for the biggest panel shown.
export const interviewerColumns = (rows: ScheduleRow[]): number =>
  Math.max(1, ...rows.map(({ meeting }) => meeting?.hosts.length ?? 0));

// One seat is just "Interviewer"; a panel's seats are numbered.
export const interviewerHeading = (seat: number, count: number): string =>
  count === 1 ? "Interviewer" : `Interviewer ${seat}`;

export const SortColumn = {
  Guest: "guest",
  When: "when",
  Status: "status",
} as const;
export type SortColumn = (typeof SortColumn)[keyof typeof SortColumn];

export const SortDirection = {
  Ascending: "ascending",
  Descending: "descending",
} as const;
export type SortDirection = (typeof SortDirection)[keyof typeof SortDirection];

export interface RowSort {
  column: SortColumn;
  direction: SortDirection;
}

const STATUS_ORDER = GUEST_STATUS_LABELS.map(([status]) => status);

// Guests with no meeting sort after every time, whichever way the column runs.
const compareWhen = (a: ScheduleRow, b: ScheduleRow): number =>
  (a.meeting?.startsAt.getTime() ?? Number.POSITIVE_INFINITY) -
  (b.meeting?.startsAt.getTime() ?? Number.POSITIVE_INFINITY);

const COMPARE: Record<SortColumn, (a: ScheduleRow, b: ScheduleRow) => number> =
  {
    [SortColumn.Guest]: (a, b) => byName(a.guest, b.guest),
    [SortColumn.When]: compareWhen,
    [SortColumn.Status]: (a, b) =>
      STATUS_ORDER.indexOf(a.guest.status) -
      STATUS_ORDER.indexOf(b.guest.status),
  };

// No sort keeps the schedule's own order: meetings by time, then guests waiting.
export const sortRows = (
  rows: ScheduleRow[],
  sort: RowSort | null
): ScheduleRow[] => {
  if (sort === null) {
    return rows;
  }

  const compare = COMPARE[sort.column];
  const sign = sort.direction === SortDirection.Ascending ? 1 : -1;

  return rows.toSorted((a, b) => sign * compare(a, b));
};

export const PAGE_SIZE = 25;

export const pageCount = (rows: ScheduleRow[]): number =>
  Math.max(1, Math.ceil(rows.length / PAGE_SIZE));

// Pages count from 1.
export const pageOf = (rows: ScheduleRow[], page: number): ScheduleRow[] =>
  rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

// Who could take a seat on this panel: accepted members on one of its teams, not on it yet.
// The server still checks they are free.
export const eligibleHosts = (meeting: Meeting, members: Member[]): Member[] =>
  members.filter(
    (member) =>
      member.status === MemberStatus.Active &&
      (member.allTeams ||
        member.teamIds.some((id) => meeting.teamIds.includes(id))) &&
      !meeting.hosts.some(({ memberId }) => memberId === member.id)
  );
