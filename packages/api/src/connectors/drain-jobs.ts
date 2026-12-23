import type { Database } from "@bmc/db";

import type { EmailSender } from "../emails/email";
import { runEmailJobs } from "../services/email-job.service";
import { hasDueJobs } from "../services/job.service";
import type { CalendarClient } from "./google-calendar/client";
import { runCalendarJobs } from "./google-calendar/service";
import type { SheetsClient } from "./google-sheets/client";
import { runSheetJobs } from "./google-sheets/service";
import type { ExcelClient } from "./microsoft-excel/client";
import { runExcelJobs } from "./microsoft-excel/service";
import type { OutlookClient } from "./outlook-calendar/client";
import { runOutlookJobs } from "./outlook-calendar/service";
import type { VideoCallClients } from "./video/video-call.service";
import { runVideoJobs } from "./video/video-call.service";

// Each pass sends up to 5 emails, and Resend allows 5 requests a second.
const DEFAULT_PACE_MS = 1000;

export interface JobClients {
  calendar: CalendarClient;
  excel: ExcelClient;
  outlook: OutlookClient;
  sendEmail: EmailSender;
  sheets: SheetsClient;
  video: VideoCallClients;
}

const wait = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

// One batch of each kind. Returns how many jobs it claimed.
const runPass = async (db: Database, clients: JobClients): Promise<number> => {
  const emails = await runEmailJobs(db, clients.sendEmail);
  // Before the calendars, which wait for the link, and Google's before Outlook's, as it can
  // make a Meet link of its own.
  const calls = await runVideoJobs(db, clients.video);
  const googleEvents = await runCalendarJobs(db, clients.calendar);
  const outlookEvents = await runOutlookJobs(db, clients.outlook);
  // After them all, so a link just made reaches the sheet and workbook in the same pass.
  const sheets = await runSheetJobs(db, clients.sheets);
  const workbooks = await runExcelJobs(db, clients.excel);

  return emails + calls + googleEvents + outlookEvents + sheets + workbooks;
};

// Runs passes until one claims nothing, so work that a job queues is done too. The first pass
// always runs; no other starts once `maxMs` has passed, or within `paceMs` of the one before.
export const drainJobs = async (
  db: Database,
  clients: JobClients,
  options: { maxMs: number; paceMs?: number }
): Promise<void> => {
  const { maxMs, paceMs = DEFAULT_PACE_MS } = options;
  const deadline = Date.now() + maxMs;

  if (!(await hasDueJobs(db))) {
    return;
  }

  let passStartedAt = Date.now();

  // biome-ignore lint/performance/noAwaitInLoops: each pass picks up what the last one queued.
  while ((await runPass(db, clients)) > 0) {
    const nextPassAt = Math.max(Date.now(), passStartedAt + paceMs);

    if (nextPassAt >= deadline) {
      return;
    }

    await wait(nextPassAt - Date.now());
    passStartedAt = Date.now();
  }
};
