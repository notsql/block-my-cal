import { createAuth } from "@bmc/auth";
import type { Database } from "@bmc/db";
import { newId } from "@bmc/db/lib/id";
import { account, user } from "@bmc/db/schema/auth";
import { eq } from "drizzle-orm";

import { recordingEmails } from "./auth-emails";
import type { TestUser } from "./db";

const EXPIRED_COOKIE = /;\s*max-age=0(?:;|$)/iu;
const SESSION_COOKIE = /session_token=[^;]/u;

// One secret for every test, so a cookie from a helper here works with the test's own auth.
export const AUTH_CONFIG = {
  BETTER_AUTH_SECRET: "test-secret-that-is-at-least-32-characters",
  BETTER_AUTH_URL: "http://localhost:3000",
  CORS_ORIGIN: "http://localhost:3001",
  GOOGLE_CLIENT_ID: "test-client-id",
  GOOGLE_CLIENT_SECRET: "test-client-secret",
  MICROSOFT_CLIENT_ID: "test-client-id",
  MICROSOFT_CLIENT_SECRET: "test-client-secret",
};

// What a browser would send back: it deletes a cookie the response expires.
export const cookiesOf = (headers: Headers): string =>
  headers
    .getSetCookie()
    .filter((cookie) => !EXPIRED_COOKIE.test(cookie))
    .map((cookie) => cookie.split(";")[0])
    .join("; ");

// Signs in with an emailed code, which creates a verified user for a new address.
export const signInByCode = async (
  db: Database,
  { email, name }: { email: string; name: string }
): Promise<Headers> => {
  const emails = recordingEmails();
  const auth = createAuth(AUTH_CONFIG, db, emails);
  await auth.api.sendVerificationOTP({ body: { email, type: "sign-in" } });
  const [message] = emails.sendCode.mock.lastCall ?? [];

  if (!message) {
    throw new Error("No code was emailed");
  }

  const { headers } = await auth.api.signInEmailOTP({
    body: { email, name, otp: message.code },
    returnHeaders: true,
  });

  return headers;
};

export const insertPassword = async (
  db: Database,
  userId: string,
  password: string
): Promise<void> => {
  const { password: passwords } = await createAuth(
    AUTH_CONFIG,
    db,
    recordingEmails()
  ).$context;

  await db.insert(account).values({
    id: newId("acc"),
    accountId: userId,
    providerId: "credential",
    userId,
    password: await passwords.hash(password),
  });
};

// Somebody from when notcal had passwords: a stored one, an unverified address and a session.
export const createPasswordUser = async (
  db: Database,
  { email, password }: { email: string; password: string }
): Promise<{ cookie: string; user: TestUser }> => {
  // Under another address first, so a code already sent to the real one stays usable.
  const placeholder = `before-${email}`;
  const headers = await signInByCode(db, { email: placeholder, name: "Alice" });
  const [row] = await db
    .update(user)
    .set({ email, emailVerified: false })
    .where(eq(user.email, placeholder))
    .returning();

  if (!row) {
    throw new Error("Could not create a test user with a password");
  }

  await insertPassword(db, row.id, password);
  // Only the session itself: the other cookie is a copy of the user from before the change.
  const cookie = cookiesOf(headers)
    .split("; ")
    .filter((pair) => SESSION_COOKIE.test(pair))
    .join("; ");

  return { cookie, user: { id: row.id, email: row.email, name: row.name } };
};
