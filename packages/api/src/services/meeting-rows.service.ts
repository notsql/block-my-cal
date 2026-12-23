import type { Database } from "@bmc/db";
import type { Event } from "@bmc/db/schema/event";
import type { MeetingView } from "@bmc/models/meeting";
import { MeetingFormat, MeetingStatus } from "@bmc/models/meeting";

import { joinUrlOf } from "../lib/join-url";
import { listMeetings, listMeetUrls } from "./meeting.service";
import { listTeams } from "./team.service";

// The event's meetings as text rows, the same on a Google Sheet and in an Excel workbook.

const HEADER = [
  "Date",
  "Start",
  "End",
  "Status",
  "Teams",
  "Hosts",
  "Guests",
  "Guest emails",
  "Room",
  "Format",
  "Join link",
];

const STATUS_LABELS: Record<MeetingStatus, string> = {
  [MeetingStatus.Draft]: "Draft",
  [MeetingStatus.Sent]: "Sent",
  [MeetingStatus.Cancelled]: "Cancelled",
};

const FORMAT_LABELS: Record<MeetingFormat, string> = {
  [MeetingFormat.Online]: "Online",
  [MeetingFormat.InPerson]: "In person",
};

// DD/MM/YYYY and 24-hour times, in the event's own time zone.
const formattersFor = (timeZone: string) => ({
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

const toRow = (
  found: MeetingView,
  context: {
    format: ReturnType<typeof formattersFor>;
    event: Event;
    meetUrls: Map<string, string | null>;
    teamNames: Map<string, string>;
  }
): string[] => [
  context.format.day.format(found.startsAt),
  context.format.clock.format(found.startsAt),
  context.format.clock.format(found.endsAt),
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

// Every meeting of the event, a header row first.
export const meetingRows = async (
  db: Database,
  found: Event
): Promise<string[][]> => {
  const [meetings, teams, meetUrls] = await Promise.all([
    listMeetings(db, found.id),
    listTeams(db, found.id),
    listMeetUrls(db, found.id),
  ]);
  const context = {
    event: found,
    format: formattersFor(found.timeZone),
    meetUrls,
    teamNames: new Map(teams.map(({ id, name }) => [id, name])),
  };

  return [HEADER, ...meetings.map((one) => toRow(one, context))];
};
