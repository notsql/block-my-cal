import { env } from "cloudflare:workers";
import { createGoogleCalendar } from "@bmc/api/connectors/google-calendar/client";
import { runCalendarJobs } from "@bmc/api/connectors/google-calendar/service";
import { createGoogleSheets } from "@bmc/api/connectors/google-sheets/client";
import { runSheetJobs } from "@bmc/api/connectors/google-sheets/service";
import { createMicrosoftExcel } from "@bmc/api/connectors/microsoft-excel/client";
import { runExcelJobs } from "@bmc/api/connectors/microsoft-excel/service";
import { createOutlookCalendar } from "@bmc/api/connectors/outlook-calendar/client";
import { runOutlookJobs } from "@bmc/api/connectors/outlook-calendar/service";
import {
  createVideoCallClients,
  runVideoJobs,
} from "@bmc/api/connectors/video/video-call.service";
import { csrfProtection } from "@bmc/api/lib/csrf";
import { logUnexpectedError } from "@bmc/api/lib/errors";
import { createResendSender } from "@bmc/api/lib/resend";
import { appRouter } from "@bmc/api/router";
import { hasDueJobs, runEmailJobs } from "@bmc/api/services/job.service";
import type { Auth } from "@bmc/auth";
import { createAuth } from "@bmc/auth";
import type { Database } from "@bmc/db";
import { createDb } from "@bmc/db";
import { OpenAPIHandler } from "@orpc/openapi/fetch";
import { OpenAPIReferencePlugin } from "@orpc/openapi/plugins";
import { onError } from "@orpc/server";
import { RPCHandler } from "@orpc/server/fetch";
import { ZodToJsonSchemaConverter } from "@orpc/zod/zod4";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";

interface AppEnv {
  Variables: {
    auth: Auth;
    db: Database;
  };
}

const apiHandler = new OpenAPIHandler(appRouter, {
  plugins: [
    csrfProtection(),
    new OpenAPIReferencePlugin({
      schemaConverters: [new ZodToJsonSchemaConverter()],
    }),
  ],
  interceptors: [onError(logUnexpectedError)],
});

const rpcHandler = new RPCHandler(appRouter, {
  plugins: [csrfProtection()],
  interceptors: [onError(logUnexpectedError)],
});

const app = new Hono<AppEnv>();

app.use(logger());
app.use(
  "/*",
  cors({
    origin: env.CORS_ORIGIN,
    allowMethods: ["GET", "POST", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization", "x-csrf-token"],
    credentials: true,
  })
);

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

const calendarFor = (auth: Auth) =>
  createGoogleCalendar({ getAccessToken: accessTokenFor(auth) });

const outlookFor = (auth: Auth) =>
  createOutlookCalendar({ getAccessToken: accessTokenFor(auth) });

const videoFor = (auth: Auth) =>
  createVideoCallClients({ getAccessToken: accessTokenFor(auth) });

const sheetsFor = (auth: Auth) =>
  createGoogleSheets({ getAccessToken: accessTokenFor(auth) });

const excelFor = (auth: Auth) =>
  createMicrosoftExcel({ getAccessToken: accessTokenFor(auth) });

// Sends a batch of queued emails, calendar and sheet changes, then closes the client. There is no
// cron: each request after the response drains the queue a little, retries included.
const afterResponse = async (
  db: Awaited<ReturnType<typeof createDb>>,
  auth: Auth
): Promise<void> => {
  try {
    if (!(await hasDueJobs(db))) {
      return;
    }

    await runEmailJobs(db, sendEmail);
    // Before the calendars, which wait for the link, and Google's before Outlook's, as it can
    // make a Meet link of its own.
    await runVideoJobs(db, videoFor(auth));
    await runCalendarJobs(db, calendarFor(auth));
    await runOutlookJobs(db, outlookFor(auth));
    // After them all, so a link just made reaches the sheet and workbook in the same pass.
    await runSheetJobs(db, sheetsFor(auth));
    await runExcelJobs(db, excelFor(auth));
  } finally {
    await db.$client.end();
  }
};

// Better Auth's own limiter counts in memory, which each Worker isolate keeps apart. Ahead
// of the database middleware, so a refused attempt opens no connection.
app.on(
  "POST",
  ["/api/auth/sign-in/*", "/api/auth/sign-up/*"],
  async (c, next) => {
    const ip = c.req.header("cf-connecting-ip");

    if (ip === undefined) {
      return await next();
    }

    const { success } = await env.AUTH_IP_LIMITER.limit({ key: ip });

    if (!success) {
      return c.json({ message: "Too many attempts; try again later" }, 429);
    }

    return await next();
  }
);

// Workers cannot share I/O objects between requests, so each request gets its own client,
// closed once the response is sent. Hyperdrive does the real connection pooling.
app.use("/*", async (c, next) => {
  const db = await createDb(env.HYPERDRIVE.connectionString);
  c.set("db", db);
  const auth = createAuth(env, db);
  c.set("auth", auth);
  await next();
  c.executionCtx.waitUntil(afterResponse(db, auth));
});

app.on(["POST", "GET"], "/api/auth/*", (c) => c.var.auth.handler(c.req.raw));

app.use("/*", async (c, next) => {
  const session = await c.var.auth.api.getSession({
    headers: c.req.raw.headers,
  });
  const context = {
    db: c.var.db,
    session,
    webUrl: env.CORS_ORIGIN,
    microsoftClientId: env.MICROSOFT_CLIENT_ID,
    clientIp: c.req.header("cf-connecting-ip") ?? null,
    submitLimits: {
      byIp: env.SUBMIT_IP_LIMITER,
      byEmail: env.SUBMIT_EMAIL_LIMITER,
    },
    slotLimits: { byIp: env.SLOTS_IP_LIMITER },
    inviteLimits: { byUser: env.INVITE_USER_LIMITER },
  };

  const rpcResult = await rpcHandler.handle(c.req.raw, {
    prefix: "/rpc",
    context,
  });
  if (rpcResult.matched) {
    return c.newResponse(rpcResult.response.body, rpcResult.response);
  }

  const apiResult = await apiHandler.handle(c.req.raw, {
    prefix: "/api-reference",
    context,
  });
  if (apiResult.matched) {
    return c.newResponse(apiResult.response.body, apiResult.response);
  }

  await next();
});

app.get("/", (c) => c.text("OK"));

export default app;
