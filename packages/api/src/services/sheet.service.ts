import type { Database } from "@bmc/db";
import type { SheetsSettings } from "@bmc/models/connector";
import { ConnectorKind } from "@bmc/models/connector";
import { JobKind } from "@bmc/models/job";
import { z } from "zod";

import type { SheetAccount, SheetsClient } from "../lib/google-sheets";
import { SheetAccessError } from "../lib/google-sheets";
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
import { meetingRows } from "./meeting-rows.service";

// The event's meetings on a Google Sheet, rewritten whole after each change. One way only:
// edits made on the sheet are overwritten by the next sync.

const syncPayload = z.object({ eventId: z.string() });

// Called after each change to the event's meetings; a no-op while it has neither a sheet nor
// an Excel workbook. For each, one statement checks the link, checks for a sync already
// waiting, and queues.
export const enqueueSheetSync = async (
  db: Database,
  eventId: string
): Promise<void> => {
  await Promise.all([
    enqueueSheetJob(
      db,
      JobKind.SheetSync,
      eventId,
      hasConnection(db, eventId, ConnectorKind.GoogleSheets)
    ),
    enqueueSheetJob(
      db,
      JobKind.ExcelSync,
      eventId,
      hasConnection(db, eventId, ConnectorKind.MicrosoftExcel)
    ),
  ]);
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
      meetingRows(db, found),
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
  await enqueueSheetJob(db, JobKind.SheetSync, request.eventId);
};
