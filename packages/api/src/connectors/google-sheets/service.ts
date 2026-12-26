import type { Database } from "@bmc/db";
import type { SheetsSettings } from "@bmc/models/connector";
import { ConnectorKind } from "@bmc/models/connector";
import { JobKind } from "@bmc/models/job";
import { z } from "zod";

import { findAccountOwner } from "../../services/account.service";
import type { Connection } from "../../services/connection.service";
import {
  linkConnection,
  setConnectionBroken,
} from "../../services/connection.service";
import { findEvent } from "../../services/event.service";
import {
  enqueueSheetJob,
  jobHandler,
  runJobsInOrder,
} from "../../services/job.service";
import { meetingTable } from "../../services/meeting-rows.service";
import type { LinkedAccount } from "../shared/access";
import type { SheetsClient } from "./client";
import { SheetAccessError } from "./client";
import { findSheetsConnection, setSheetsSettings } from "./connection";

// The event's meetings on a Google Sheet, rewritten whole after each change. One way only:
// edits made on the sheet are overwritten by the next sync.

const syncPayload = z.object({ eventId: z.string() });

// The sheet to write to, made on the first sync when the organiser picked none.
const tabFor = async (
  db: Database,
  sheets: SheetsClient,
  account: LinkedAccount,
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
    const [tab, table] = await Promise.all([
      tabFor(db, sheets, account, { ...linked, eventName: found.name }),
      meetingTable(db, found),
    ]);
    await sheets.write(account, tab.spreadsheetId, tab.tabId, table);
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

export const runSheetJobs = async (
  db: Database,
  sheets: SheetsClient
): Promise<number> =>
  await runJobsInOrder(db, [
    jobHandler(JobKind.SheetSync, syncPayload, (sync) =>
      syncSheet(db, sheets, sync)
    ),
  ]);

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
