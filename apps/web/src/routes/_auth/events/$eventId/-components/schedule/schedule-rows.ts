import { isInAll, MemberStatus } from "@bmc/models/event-member";
import { VisibleGuestStatus } from "@bmc/models/guest";
import { MeetingStatus } from "@bmc/models/meeting";

import { GUEST_STATUS_LABELS } from "../guest-status-labels";
import type { Member } from "../people-types";
import { guestLabel } from "./guest-label";
import type { Guest } from "./guest-types";
import type { Meeting } from "./meeting-types";

// One guest and the meeting they are on, if any.
export interface ScheduleRow {
  guest: Guest;
  meeting: Meeting | null;
}

export const RowFilter = {
  All: "all",
  ...VisibleGuestStatus,
} as const;
export type RowFilter = (typeof RowFilter)[keyof typeof RowFilter];

export const ROW_FILTER_LABELS: [RowFilter, string][] = [
  [RowFilter.All, "All"],
  ...GUEST_STATUS_LABELS,
];

const byLabel = (a: Guest, b: Guest): number =>
  guestLabel(a).localeCompare(guestLabel(b));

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
    .toSorted(byLabel)
    .map((guest) => ({ guest, meeting: null }));

  return [...scheduled, ...waiting];
};

const matches = (row: ScheduleRow, filter: RowFilter): boolean => {
  if (filter === RowFilter.All) {
    return true;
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

// Seats left empty by hand: how far the meeting's teams' hosts fall short of the event's
// hostsPerTeam, where a host in All counts for every team; but never more than the panel
// is short of that many per team, so a host picked by hand from another team fills a seat.
export const openSeats = (
  meeting: Meeting,
  members: Member[],
  hostsPerTeam: number
): number => {
  if (meeting.status === MeetingStatus.Cancelled) {
    return 0;
  }

  const panel = members.filter(({ id }) =>
    meeting.hosts.some(({ memberId }) => memberId === id)
  );

  // No teams is the All team: only hosts in All sit for it.
  const uncovered =
    meeting.teamIds.length === 0
      ? hostsPerTeam - panel.filter(isInAll).length
      : meeting.teamIds
          .map(
            (teamId) =>
              hostsPerTeam -
              panel.filter(
                (member) => isInAll(member) || member.teamIds.includes(teamId)
              ).length
          )
          .reduce((total, short) => total + Math.max(0, short), 0);
  const seats = Math.max(1, meeting.teamIds.length) * hostsPerTeam;

  return Math.min(uncovered, Math.max(0, seats - meeting.hosts.length));
};

// The data-state that shades a ticked row.
export const rowState = (selected: boolean): "selected" | undefined =>
  selected ? "selected" : undefined;

// One seat is just "Interviewer"; a panel's seats are numbered.
export const interviewerHeading = (seat: number, count: number): string =>
  count === 1 ? "Interviewer" : `Interviewer ${seat}`;

export const SortColumn = {
  Created: "created",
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

// Newest guest first.
export const DEFAULT_SORT: RowSort = {
  column: SortColumn.Created,
  direction: SortDirection.Descending,
};

// The way round a column starts when it is picked.
export const firstDirection = (column: SortColumn): SortDirection =>
  column === SortColumn.Created
    ? SortDirection.Descending
    : SortDirection.Ascending;

const STATUS_ORDER = GUEST_STATUS_LABELS.map(([status]) => status);

// Guests with no meeting sort after every time, whichever way the column runs.
const compareWhen = (a: ScheduleRow, b: ScheduleRow): number =>
  (a.meeting?.startsAt.getTime() ?? Number.POSITIVE_INFINITY) -
  (b.meeting?.startsAt.getTime() ?? Number.POSITIVE_INFINITY);

// An API from before guests had their created date sends none: they all tie, and keep their order.
const createdTime = ({ guest }: ScheduleRow): number =>
  (guest.createdAt as Date | undefined)?.getTime() ?? 0;

const COMPARE: Record<SortColumn, (a: ScheduleRow, b: ScheduleRow) => number> =
  {
    [SortColumn.Created]: (a, b) => createdTime(a) - createdTime(b),
    [SortColumn.Guest]: (a, b) => byLabel(a.guest, b.guest),
    [SortColumn.When]: compareWhen,
    [SortColumn.Status]: (a, b) =>
      STATUS_ORDER.indexOf(a.guest.status) -
      STATUS_ORDER.indexOf(b.guest.status),
  };

// Ties keep the order of scheduleRows: meetings by time, then guests waiting.
export const sortRows = (rows: ScheduleRow[], sort: RowSort): ScheduleRow[] => {
  const compare = COMPARE[sort.column];
  const sign = sort.direction === SortDirection.Ascending ? 1 : -1;

  return rows.toSorted((a, b) => sign * compare(a, b));
};

// The table's first page size, and how many more the phone's list shows each time.
export const PAGE_SIZE = 25;

export const PAGE_SIZES = [10, PAGE_SIZE, 50, 100];

export const pageCount = (rows: ScheduleRow[], size: number): number =>
  Math.max(1, Math.ceil(rows.length / size));

// Pages count from 1.
export const pageOf = (
  rows: ScheduleRow[],
  page: number,
  size: number
): ScheduleRow[] => rows.slice((page - 1) * size, page * size);

const servesTeams = (meeting: Meeting, member: Member): boolean =>
  isInAll(member) || member.teamIds.some((id) => meeting.teamIds.includes(id));

const canSit = (meeting: Meeting, member: Member): boolean =>
  member.status === MemberStatus.Active &&
  !meeting.hosts.some(({ memberId }) => memberId === member.id);

// Who could take a seat on this panel: accepted members on one of its teams, not on it yet.
// The server still checks they are free.
export const eligibleHosts = (meeting: Meeting, members: Member[]): Member[] =>
  members.filter(
    (member) => canSit(meeting, member) && servesTeams(meeting, member)
  );

// Accepted members on none of the panel's teams: only seated by manual override.
export const otherTeamHosts = (meeting: Meeting, members: Member[]): Member[] =>
  members.filter(
    (member) => canSit(meeting, member) && !servesTeams(meeting, member)
  );
