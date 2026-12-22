import type { Database } from "@bmc/db";
import type { Event } from "@bmc/db/schema/event";
import type { SheetsSettings } from "@bmc/models/connector";
import { ConnectorKind } from "@bmc/models/connector";
import { JobKind } from "@bmc/models/job";
import type { MeetingView } from "@bmc/models/meeting";
import { MeetingFormat, MeetingStatus } from "@bmc/models/meeting";
import { z } from "zod";

import type { SheetAccount, SheetsClient } from "../lib/google-sheets";
import { SheetAccessError } from "../lib/google-sheets";
import { joinUrlOf } from "../lib/join-url";
import { findAccountOwner } from "./account.service";
import type { Connection } from "./connection.service";
import {
  findSheetsConnection,
  hasConnection,
  linkConnection,
  setConnectionBroken,
  setSheetsSettings,
} from "./connection.service";
import { findEvent } from "./event.service";
import {
  claimJobs,
  enqueueSheetJob,
  failJob,
  finishJob,
  MAX_ATTEMPTS,
} from "./job.service";
import { listMeetings, listMeetUrls } from "./meeting.service";
import { listTeams } from "./team.service";

// The event's meetings on a Google Sheet, rewritten whole after each change. One way only:
// edits made on the sheet are overwritten by the next sync.

const syncPayload = z.object({ eventId: z.string() });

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

const rowsFor = async (db: Database, found: Event): Promise<string[][]> => {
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

// Called after each change to the event's meetings; a no-op while it has no sheet. One
// statement checks the link, checks for a sync already waiting, and queues.
export const enqueueSheetSync = async (
  db: Database,
  eventId: string
): Promise<void> => {
  await enqueueSheetJob(
    db,
    eventId,
    hasConnection(db, eventId, ConnectorKind.GoogleSheets)
  );
};

// The sheet to write to, made on the first sync when the organiser picked none.
const tabFor = async (
  db: Database,
  sheets: SheetsClient,
  account: SheetAccount,
  linked: Connection<SheetsSettings> & { eventName: string }
): Promise<{ spreadsheetId: string; tabId: number }> => {
  const { spreadsheetId, tabId: known } = linked.settings;

  if (spreadsheetId === null) {
    const created = await sheets.create(account, linked.eventName);
    await setSheetsSettings(db, linked.id, created);

    return created;
  }

  const tabId = await sheets.ensureTab(account, spreadsheetId, known);

  if (tabId !== known) {
    await setSheetsSettings(db, linked.id, { spreadsheetId, tabId });
  }

  return { spreadsheetId, tabId };
};

// Google refusing the sheet marks the event, so organisers see it needs reconnecting; any
// success clears the mark.
const syncSheet = async (
  db: Database,
  sheets: SheetsClient,
  { eventId }: z.infer<typeof syncPayload>
): Promise<void> => {
  const [found, linked] = await Promise.all([
    findEvent(db, eventId),
    findSheetsConnection(db, eventId),
  ]);

  if (!(found && linked)) {
    return;
  }

  const owner = await findAccountOwner(db, linked.accountId);

  if (!owner) {
    return;
  }

  const account = { id: linked.accountId, userId: owner.userId };

  try {
    const [tab, rows] = await Promise.all([
      tabFor(db, sheets, account, { ...linked, eventName: found.name }),
      rowsFor(db, found),
    ]);
    await sheets.write(account, tab.spreadsheetId, tab.tabId, rows);
  } catch (error) {
    if (error instanceof SheetAccessError) {
      await setConnectionBroken(db, linked.id, new Date());
    }

    throw error;
  }

  if (linked.brokenAt !== null) {
    await setConnectionBroken(db, linked.id, null);
  }
};

const runJob = async (
  db: Database,
  sheets: SheetsClient,
  claimed: { attempts: number; id: string; payload: unknown }
): Promise<void> => {
  const { attempts, id, payload } = claimed;
  const sync = syncPayload.safeParse(payload);

  if (!sync.success) {
    await failJob(db, {
      id,
      attempts: MAX_ATTEMPTS,
      error: new Error(`[sheets] Job ${id} has no valid payload`),
    });
    return;
  }

  try {
    await syncSheet(db, sheets, sync.data);
  } catch (error) {
    await failJob(db, { id, attempts, error });
    return;
  }

  await finishJob(db, id);
};

export const runSheetJobs = async (
  db: Database,
  sheets: SheetsClient
): Promise<void> => {
  const claimed = await claimJobs(db, [JobKind.SheetSync], new Date());

  for (const one of claimed) {
    // biome-ignore lint/performance/noAwaitInLoops: two syncs of one sheet must not overlap.
    await runJob(db, sheets, one);
  }
};

// Meetings go on a sheet in the Drive of the organiser who links it: the one they picked, or,
// with none, one the first sync creates. Linking the same sheet again keeps its tab. Linking
// queues the first sync, which fills the sheet with the meetings so far.
export const linkEventSheet = async (
  db: Database,
  request: { eventId: string; spreadsheetId?: string; userId: string }
): Promise<void> => {
  const current = await findSheetsConnection(db, request.eventId);
  const spreadsheetId = request.spreadsheetId ?? null;
  const sameSheet =
    spreadsheetId !== null && spreadsheetId === current?.settings.spreadsheetId;

  await linkConnection(db, {
    eventId: request.eventId,
    kind: ConnectorKind.GoogleSheets,
    userId: request.userId,
    settings: {
      spreadsheetId,
      tabId: sameSheet ? (current?.settings.tabId ?? null) : null,
    },
  });
  await enqueueSheetJob(db, request.eventId);
};
