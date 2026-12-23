import { env } from "cloudflare:workers";
import type { JobClients } from "@bmc/api/connectors/drain-jobs";
import { drainJobs } from "@bmc/api/connectors/drain-jobs";
import { createGoogleCalendar } from "@bmc/api/connectors/google-calendar/client";
import { createGoogleSheets } from "@bmc/api/connectors/google-sheets/client";
import { createMicrosoftExcel } from "@bmc/api/connectors/microsoft-excel/client";
import { createOutlookCalendar } from "@bmc/api/connectors/outlook-calendar/client";
import { createVideoCallClients } from "@bmc/api/connectors/video/video-call.service";
import { createResendSender } from "@bmc/api/lib/resend";
import { deleteOldFailedJobs } from "@bmc/api/services/job.service";
import type { Auth } from "@bmc/auth";
import { createAuth } from "@bmc/auth";
import { createDb } from "@bmc/db";

// waitUntil allows about 30 seconds after the response, and the last pass needs time to finish.
const AFTER_RESPONSE_MAX_MS = 15_000;
// Cloudflare stops a cron run at 15 minutes.
const CRON_MAX_MS = 10 * 60_000;

const sendEmail = createResendSender({
  apiKey: env.RESEND_API_KEY,
  from: env.EMAIL_FROM,
});

// Better Auth refreshes the organiser's token when it has expired, Google's or Microsoft's.
const accessTokenFor =
  (auth: Auth) =>
  async ({ id, userId }: { id: string; userId: string }): Promise<string> =>
    (await auth.api.getAccessToken({ body: { accountId: id, userId } }))
      .accessToken;

const clientsFor = (auth: Auth): JobClients => {
  const config = { getAccessToken: accessTokenFor(auth) };

  return {
    calendar: createGoogleCalendar(config),
    excel: createMicrosoftExcel(config),
    outlook: createOutlookCalendar(config),
    sendEmail,
    sheets: createGoogleSheets(config),
    video: createVideoCallClients(config),
  };
};

// For a request that queued a job: runs it, and any others now due, then closes the client. The
// cron below picks up whatever is left.
export const runJobsAfterResponse = async (
  db: Awaited<ReturnType<typeof createDb>>,
  auth: Auth
): Promise<void> => {
  try {
    await drainJobs(db, clientsFor(auth), { maxMs: AFTER_RESPONSE_MAX_MS });
  } finally {
    await db.$client.end();
  }
};

// The cron run. An error is left to surface, so Cloudflare shows the run as failed.
export const scheduled = async (): Promise<void> => {
  const db = await createDb(env.HYPERDRIVE.connectionString);

  try {
    const auth = createAuth(env, db);

    await drainJobs(db, clientsFor(auth), { maxMs: CRON_MAX_MS });
    await deleteOldFailedJobs(db, new Date());
  } finally {
    await db.$client.end();
  }
};
