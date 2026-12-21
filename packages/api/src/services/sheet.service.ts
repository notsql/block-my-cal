import type { Database } from "@bmc/db";
import type { Event } from "@bmc/db/schema/event";
import { JobKind } from "@bmc/models/job";
import type { MeetingView } from "@bmc/models/meeting";
import { MeetingFormat, MeetingStatus } from "@bmc/models/meeting";
import { z } from "zod";

import type { SheetAccount, SheetsClient } from "../lib/google-sheets";
import { SheetAccessError } from "../lib/google-sheets";
import { findAccountOwner } from "./account.service";
import {
  findEvent,
  linkSheet,
  setSheetBroken,
  setSheetTab,
} from "./event.service";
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
  "Meet link",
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
    meetUrls: Map<string, string>;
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
  context.meetUrls.get(found.id) ?? "",
];

const rowsFor = async (db: Database, found: Event): Promise<string[][]> => {
  const [meetings, teams, meetUrls] = await Promise.all([
    listMeetings(db, found.id),
    listTeams(db, found.id),
    listMeetUrls(db, found.id),
  ]);
  const context = {
    format: formattersFor(found.timeZone),
    meetUrls,
    teamNames: new Map(teams.map(({ id, name }) => [id, name])),
  };

  return [HEADER, ...meetings.map((one) => toRow(one, context))];
};

// Called after each change to the event's meetings; a no-op while it has no sheet.
export const enqueueSheetSync = async (
  db: Database,
  eventId: string
): Promise<void> => {
  const found = await findEvent(db, eventId);

  if (!found?.sheetAccountId) {
    return;
  }

  await enqueueSheetJob(db, eventId);
};

// The sheet to write to, made on the first sync when the organiser picked none.
const tabFor = async (
  db: Database,
  sheets: SheetsClient,
  account: SheetAccount,
  found: Event
): Promise<{ spreadsheetId: string; tabId: number }> => {
  if (found.spreadsheetId === null) {
    const created = await sheets.create(account, found.name);
    await setSheetTab(db, found.id, {
      spreadsheetId: created.spreadsheetId,
      sheetTabId: created.tabId,
    });

    return created;
  }

  const tabId = await sheets.ensureTab(
    account,
    found.spreadsheetId,
    found.sheetTabId
  );

  if (tabId !== found.sheetTabId) {
    await setSheetTab(db, found.id, {
      spreadsheetId: found.spreadsheetId,
      sheetTabId: tabId,
    });
  }

  return { spreadsheetId: found.spreadsheetId, tabId };
};

// Google refusing the sheet marks the event, so organisers see it needs reconnecting; any
// success clears the mark.
const syncSheet = async (
  db: Database,
  sheets: SheetsClient,
  { eventId }: z.infer<typeof syncPayload>
): Promise<void> => {
  const found = await findEvent(db, eventId);
  const accountId = found?.sheetAccountId;

  if (!(found && accountId)) {
    return;
  }

  const owner = await findAccountOwner(db, accountId);

  if (!owner) {
    return;
  }

  const account = { id: accountId, userId: owner.userId };

  try {
    const [tab, rows] = await Promise.all([
      tabFor(db, sheets, account, found),
      rowsFor(db, found),
    ]);
    await sheets.write(account, tab.spreadsheetId, tab.tabId, rows);
  } catch (error) {
    if (error instanceof SheetAccessError) {
      await setSheetBroken(db, eventId, new Date());
    }

    throw error;
  }

  if (found.sheetBrokenAt !== null) {
    await setSheetBroken(db, eventId, null);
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

// Linking queues the first sync, which fills the sheet with the meetings so far.
export const linkEventSheet = async (
  db: Database,
  request: { eventId: string; spreadsheetId?: string; userId: string }
): Promise<Event> => {
  const linked = await linkSheet(db, request);
  await enqueueSheetJob(db, linked.id);

  return linked;
};
