import type { Database } from "@bmc/db";
import type { ExcelSettings } from "@bmc/models/connector";
import { ConnectorKind, connectors } from "@bmc/models/connector";
import { JobKind } from "@bmc/models/job";
import { z } from "zod";

import { moduleError } from "../../lib/errors";
import {
  findAccountEmail,
  findAccountOwner,
  findLinkedAccount,
} from "../../services/account.service";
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
import type { ExcelClient } from "./client";
import { WorkbookAccessError } from "./client";
import { findExcelConnection, setExcelSettings } from "./connection";

// The event's meetings in an Excel workbook, rewritten whole after each change, as on a Google
// Sheet. Changes queue through enqueueSheetSync, which serves both.

const MODULE = "connection";

const syncPayload = z.object({ eventId: z.string() });

const NO_WORKBOOK: ExcelSettings = {
  workbookId: null,
  worksheetId: null,
  webUrl: null,
};

// The workbook to write to, made on the first sync when the organiser picked none. Saved as
// soon as it is made, so a sync that fails later does not make another.
const workbookFor = async (
  db: Database,
  excel: ExcelClient,
  account: LinkedAccount,
  linked: Connection<ExcelSettings> & { eventName: string }
): Promise<{
  webUrl: string;
  workbookId: string;
  worksheetId: string | null;
}> => {
  const { webUrl, workbookId, worksheetId } = linked.settings;

  if (workbookId === null) {
    const created = await excel.create(account, linked.eventName);
    await setExcelSettings(db, linked.id, created);

    return created;
  }

  return {
    workbookId,
    worksheetId,
    webUrl: webUrl ?? (await excel.findUrl(account, workbookId)),
  };
};

const tabFor = async (
  db: Database,
  excel: ExcelClient,
  account: LinkedAccount,
  linked: Connection<ExcelSettings> & { eventName: string }
): Promise<{ workbookId: string; worksheetId: string }> => {
  const workbook = await workbookFor(db, excel, account, linked);
  const { webUrl, workbookId } = workbook;
  const worksheetId = await excel.ensureTab(
    account,
    workbookId,
    workbook.worksheetId
  );

  if (
    worksheetId !== linked.settings.worksheetId ||
    webUrl !== linked.settings.webUrl
  ) {
    await setExcelSettings(db, linked.id, { workbookId, worksheetId, webUrl });
  }

  return { workbookId, worksheetId };
};

// Microsoft refusing the workbook marks the event, so organisers see it needs reconnecting;
// any success clears the mark.
const syncWorkbook = async (
  db: Database,
  excel: ExcelClient,
  { eventId }: z.infer<typeof syncPayload>
): Promise<void> => {
  const [found, linked] = await Promise.all([
    findEvent(db, eventId),
    findExcelConnection(db, eventId),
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
      tabFor(db, excel, account, { ...linked, eventName: found.name }),
      meetingTable(db, found),
    ]);
    await excel.write(account, tab.workbookId, tab.worksheetId, table);
  } catch (error) {
    if (error instanceof WorkbookAccessError) {
      await setConnectionBroken(db, linked.id, new Date());
    }

    throw error;
  }

  if (linked.brokenAt !== null) {
    await setConnectionBroken(db, linked.id, null);
  }
};

export const runExcelJobs = async (
  db: Database,
  excel: ExcelClient
): Promise<number> =>
  await runJobsInOrder(db, [
    jobHandler(JobKind.ExcelSync, syncPayload, (sync) =>
      syncWorkbook(db, excel, sync)
    ),
  ]);

// Meetings go in a workbook in the OneDrive of the organiser who links it: the one they
// picked, or, with none, one the first sync creates. Linking the same workbook again keeps its
// tab. Linking queues the first sync, which fills the tab with the meetings so far.
export const linkEventWorkbook = async (
  db: Database,
  request: { eventId: string; userId: string; workbookId?: string }
): Promise<void> => {
  const current = await findExcelConnection(db, request.eventId);
  const workbookId = request.workbookId ?? null;
  const sameWorkbook =
    workbookId !== null && workbookId === current?.settings.workbookId;

  await linkConnection(db, {
    eventId: request.eventId,
    kind: ConnectorKind.MicrosoftExcel,
    userId: request.userId,
    settings: sameWorkbook ? current.settings : { ...NO_WORKBOOK, workbookId },
  });
  await enqueueSheetJob(db, JobKind.ExcelSync, request.eventId);
};

// The address of the login a picked workbook would be linked through.
export const findPickerLogin = async (
  db: Database,
  userId: string
): Promise<string | null> => {
  const definition = connectors[ConnectorKind.MicrosoftExcel];
  const account = await findLinkedAccount(db, userId, definition);

  if (!account) {
    throw moduleError(
      MODULE,
      "BAD_REQUEST",
      `Connect ${definition.title} first`
    );
  }

  return await findAccountEmail(db, account.id);
};
