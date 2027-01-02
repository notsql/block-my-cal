import { env } from "cloudflare:workers";
import { batchedReads } from "@bmc/api/lib/batch";
import { csrfProtection } from "@bmc/api/lib/csrf";
import { explainInvalidInput, logUnexpectedError } from "@bmc/api/lib/errors";
import { trackQueuedJobs } from "@bmc/api/lib/queued-jobs";
import { appRouter } from "@bmc/api/router";
import type { Auth } from "@bmc/auth";
import { createAuth } from "@bmc/auth";
import type { Database } from "@bmc/db";
import { createDb } from "@bmc/db";
import { onError } from "@orpc/server";
import { RPCHandler } from "@orpc/server/fetch";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { z } from "zod";

import { authEmails } from "./emails";
import { runJobsAfterResponse, scheduled } from "./jobs";

interface AppEnv {
  Variables: {
    auth: Auth;
    db: Database;
  };
}

const rpcHandler = new RPCHandler(appRouter, {
  plugins: [batchedReads(), csrfProtection()],
  interceptors: [onError(logUnexpectedError), onError(explainInvalidInput)],
});

const codeRequest = z.object({ email: z.string() });

const TOO_MANY_ATTEMPTS = { message: "Too many attempts; try again later" };

const app = new Hono<AppEnv>();

app.use(logger());
app.use(
  "/*",
  cors({
    origin: env.CORS_ORIGIN,
    allowMethods: ["GET", "POST", "OPTIONS"],
    allowHeaders: [
      "Content-Type",
      "Authorization",
      "x-csrf-token",
      "x-orpc-batch",
    ],
    credentials: true,
    // Two hours, the longest Chrome allows, so most calls skip the preflight request.
    maxAge: 7200,
  })
);

// Better Auth's own limiter counts in memory, which each Worker isolate keeps apart. Ahead
// of the database middleware, so a refused attempt opens no connection.
app.on(
  "POST",
  ["/api/auth/sign-in/*", "/api/auth/sign-up/*", "/api/auth/email-otp/*"],
  async (c, next) => {
    const ip = c.req.header("cf-connecting-ip");

    if (ip === undefined) {
      return await next();
    }

    const { success } = await env.AUTH_IP_LIMITER.limit({ key: ip });

    if (!success) {
      return c.json(TOO_MANY_ATTEMPTS, 429);
    }

    return await next();
  }
);

// Per address, so nobody can fill somebody else's inbox with codes from many IPs.
app.post("/api/auth/email-otp/send-verification-otp", async (c, next) => {
  // A clone, because Better Auth reads the body itself.
  const body = codeRequest.safeParse(
    await c.req.raw
      .clone()
      .json()
      .catch(() => null)
  );

  // Better Auth refuses a request without an address.
  if (!body.success) {
    return await next();
  }

  const { success } = await env.CODE_EMAIL_LIMITER.limit({
    key: body.data.email.toLowerCase(),
  });

  if (!success) {
    return c.json(TOO_MANY_ATTEMPTS, 429);
  }

  return await next();
});

// Workers cannot share I/O objects between requests, so each request gets its own client,
// closed once the response is sent. Hyperdrive does the real connection pooling.
app.use("/*", async (c, next) => {
  const db = await createDb(env.HYPERDRIVE.connectionString);
  c.set("db", db);
  const auth = createAuth(env, db, authEmails);
  c.set("auth", auth);

  const { queued } = await trackQueuedJobs(next);

  if (queued) {
    c.executionCtx.waitUntil(runJobsAfterResponse(db, auth));
    return;
  }

  c.executionCtx.waitUntil(db.$client.end());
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

  await next();
});

app.get("/", (c) => c.text("OK"));

export default { fetch: app.fetch, scheduled };
