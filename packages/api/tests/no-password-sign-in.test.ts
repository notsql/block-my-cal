import { createAuth } from "@bmc/auth";
import type { Database } from "@bmc/db";
import { newId } from "@bmc/db/lib/id";
import { user, verification } from "@bmc/db/schema/auth";
import { describe, expect, it } from "vitest";

import { AUTH_CONFIG, createPasswordUser } from "./helpers/auth";
import { recordingEmails } from "./helpers/auth-emails";
import { createTestDb } from "./helpers/db";

const { BETTER_AUTH_URL: SERVER, CORS_ORIGIN: WEB } = AUTH_CONFIG;
const EMAIL = "alice@example.com";
const PASSWORD = "correct-horse-battery";
const NEW_PASSWORD = "another-long-password";
const RESET_TOKEN = "reset-token";
const SESSION_COOKIE = /session_token=[^;]/u;

const setUp = async () => {
  const db = await createTestDb();
  const auth = createAuth(AUTH_CONFIG, db, recordingEmails());

  const post = async (path: string, body: object, cookie = "") =>
    await auth.handler(
      new Request(`${SERVER}/api/auth${path}`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: WEB, cookie },
        body: JSON.stringify(body),
      })
    );

  return { db, post };
};

const storedIn = async (db: Database) => ({
  accounts: await db.query.account.findMany({ orderBy: { id: "asc" } }),
  sessions: await db.query.session.findMany({ orderBy: { id: "asc" } }),
  users: await db.query.user.findMany({ orderBy: { id: "asc" } }),
});

// Any refusal will do, but not a crash.
const expectRefused = (response: Response) => {
  expect(response.status).toBeGreaterThanOrEqual(400);
  expect(response.status).toBeLessThan(500);
  expect(response.headers.get("set-cookie") ?? "").not.toMatch(SESSION_COOKIE);
};

describe("signing in with a password", () => {
  it.each([
    { who: "an unverified", emailVerified: false },
    { who: "a verified", emailVerified: true },
  ])(
    "refuses $who user with the correct stored password",
    async ({ emailVerified }) => {
      const { db, post } = await setUp();
      await createPasswordUser(db, { email: EMAIL, password: PASSWORD });
      await db.update(user).set({ emailVerified });
      const before = await storedIn(db);

      const response = await post("/sign-in/email", {
        email: EMAIL,
        password: PASSWORD,
      });

      expectRefused(response);
      expect(await storedIn(db)).toEqual(before);
    }
  );
});

describe("signing up with a password", () => {
  it("refuses a new address and creates nothing", async () => {
    const { db, post } = await setUp();

    const response = await post("/sign-up/email", {
      name: "Alice",
      email: EMAIL,
      password: PASSWORD,
    });

    expectRefused(response);
    expect(await storedIn(db)).toEqual({
      accounts: [],
      sessions: [],
      users: [],
    });
  });
});

describe("the other password routes", () => {
  it.each([
    {
      path: "/change-password",
      body: { currentPassword: PASSWORD, newPassword: NEW_PASSWORD },
    },
    { path: "/verify-password", body: { password: PASSWORD } },
    { path: "/request-password-reset", body: { email: EMAIL } },
    {
      path: "/reset-password",
      body: { newPassword: NEW_PASSWORD, token: RESET_TOKEN },
    },
  ])(
    "refuses $path, even with a session, the right password and a valid token",
    async ({ path, body }) => {
      const { db, post } = await setUp();
      const { cookie, user: alice } = await createPasswordUser(db, {
        email: EMAIL,
        password: PASSWORD,
      });
      await db.insert(verification).values({
        id: newId("ver"),
        identifier: `reset-password:${RESET_TOKEN}`,
        value: alice.id,
        expiresAt: new Date(Date.now() + 60_000),
      });
      const before = await storedIn(db);

      const response = await post(path, body, cookie);

      expectRefused(response);
      expect(await storedIn(db)).toEqual(before);
    }
  );
});
