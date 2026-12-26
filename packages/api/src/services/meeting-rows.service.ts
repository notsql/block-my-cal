import type { Database } from "@bmc/db";
import type { Event } from "@bmc/db/schema/event";
import type { MeetingView } from "@bmc/models/meeting";
import { MeetingFormat, MeetingStatus } from "@bmc/models/meeting";

import { joinUrlOf } from "../lib/join-url";
import { listMeetings, listMeetUrls } from "./meeting.service";
import { listTeams } from "./team.service";

// The event's meetings as a typed table, the same on a Google Sheet and in an Excel workbook.

export type MeetingColumn =
  | { name: string; type: "date" | "text" }
  | { name: string; type: "choice"; options: string[] };

export interface MeetingTable {
  columns: MeetingColumn[];
  // Meetings only, no header row. Numbers are dates, as spreadsheet serial numbers.
  rows: (number | string)[][];
}

const STATUS_LABELS: Record<MeetingStatus, string> = {
  [MeetingStatus.Draft]: "Draft",
  [MeetingStatus.Sent]: "Sent",
  [MeetingStatus.Cancelled]: "Cancelled",
};

const FORMAT_LABELS: Record<MeetingFormat, string> = {
  [MeetingFormat.Online]: "Online",
  [MeetingFormat.InPerson]: "In person",
};

const COLUMNS: MeetingColumn[] = [
  { name: "Date", type: "date" },
  { name: "Time", type: "text" },
  { name: "Status", type: "choice", options: Object.values(STATUS_LABELS) },
  { name: "Teams", type: "text" },
  { name: "Hosts", type: "text" },
  { name: "Guests", type: "text" },
  { name: "Guest emails", type: "text" },
  { name: "Room", type: "text" },
  { name: "Format", type: "choice", options: Object.values(FORMAT_LABELS) },
  { name: "Join link", type: "text" },
];

// Spreadsheets hold a date as the number of days since this one.
const SERIAL_START = Temporal.PlainDate.from("1899-12-30");

const serialDateOf = (instant: Date, timeZone: string): number => {
  const date = Temporal.Instant.fromEpochMilliseconds(instant.getTime())
    .toZonedDateTimeISO(timeZone)
    .toPlainDate();

  return SERIAL_START.until(date, { largestUnit: "day" }).days;
};

const clockFor = (timeZone: string) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });

const toRow = (
  found: MeetingView,
  context: {
    clock: Intl.DateTimeFormat;
    event: Event;
    meetUrls: Map<string, string | null>;
    teamNames: Map<string, string>;
  }
): (number | string)[] => [
  serialDateOf(found.startsAt, context.event.timeZone),
  `${context.clock.format(found.startsAt)} – ${context.clock.format(found.endsAt)}`,
  STATUS_LABELS[found.status],
  found.teamIds.map((id) => context.teamNames.get(id) ?? "").join(", "),
  // A host yet to accept their invite has no name, so their address stands in.
  found.hosts.map(({ email, name }) => name ?? email).join(", "),
  found.guests.map(({ name }) => name).join(", "),
  found.guests.map(({ email }) => email).join(", "),
  found.room?.name ?? "",
  FORMAT_LABELS[found.format],
  joinUrlOf(context.event, {
    format: found.format,
    meetUrl: context.meetUrls.get(found.id) ?? null,
  }) ?? "",
];

export const meetingTable = async (
  db: Database,
  found: Event
): Promise<MeetingTable> => {
  const [meetings, teams, meetUrls] = await Promise.all([
    listMeetings(db, found.id),
    listTeams(db, found.id),
    listMeetUrls(db, found.id),
  ]);
  const context = {
    clock: clockFor(found.timeZone),
    event: found,
    meetUrls,
    teamNames: new Map(teams.map(({ id, name }) => [id, name])),
  };

  return {
    columns: COLUMNS,
    rows: meetings.map((one) => toRow(one, context)),
  };
};
