import type { Database } from "@bmc/db";
import type { ExcelSettings } from "@bmc/models/connector";
import { ConnectorKind } from "@bmc/models/connector";
import { JobKind } from "@bmc/models/job";
import { z } from "zod";

import type { ExcelAccount, ExcelClient } from "../lib/microsoft-excel";
import { WorkbookAccessError } from "../lib/microsoft-excel";
import { findAccountOwner } from "./account.service";
import type { Connection } from "./connection.service";
import {
  findExcelConnection,
  linkConnection,
  setConnectionBroken,
  setExcelSettings,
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

// The event's meetings in an Excel workbook, rewritten whole after each change, as on a Google
// Sheet. Changes queue through enqueueSheetSync, which serves both.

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
  account: ExcelAccount,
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
  account: ExcelAccount,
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
    const [tab, rows] = await Promise.all([
      tabFor(db, excel, account, { ...linked, eventName: found.name }),
      meetingRows(db, found),
    ]);
    await excel.write(account, tab.workbookId, tab.worksheetId, rows);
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

const runJob = async (
  db: Database,
  excel: ExcelClient,
  claimed: { attempts: number; id: string; payload: unknown }
): Promise<void> => {
  const { attempts, id, payload } = claimed;
  const sync = syncPayload.safeParse(payload);

  if (!sync.success) {
    await failJob(db, {
      id,
      attempts: MAX_ATTEMPTS,
      error: new Error(`[excel] Job ${id} has no valid payload`),
    });
    return;
  }

  try {
    await syncWorkbook(db, excel, sync.data);
  } catch (error) {
    await failJob(db, { id, attempts, error });
    return;
  }

  await finishJob(db, id);
};

export const runExcelJobs = async (
  db: Database,
  excel: ExcelClient
): Promise<void> => {
  const claimed = await claimJobs(db, [JobKind.ExcelSync], new Date());

  for (const one of claimed) {
    // biome-ignore lint/performance/noAwaitInLoops: two syncs of one workbook must not overlap.
    await runJob(db, excel, one);
  }
};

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
