import type { Database } from "@bmc/db";
import { user } from "@bmc/db/schema/auth";
import type { AuthProvider } from "@bmc/models/auth";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { moduleError } from "../lib/errors";

const RECENT_SIGN_IN_MS = 24 * 60 * 60_000;

export interface SignIn {
  sessionId: string;
  userId: string;
}

export const signInAgain = () =>
  moduleError("account", "PRECONDITION_FAILED", "Sign in again to do this");

// Read from the database, as the session cookie outlives a session that was signed out.
export const isRecentSignIn = async (
  db: Database,
  { sessionId, userId }: SignIn
): Promise<boolean> => {
  const now = Date.now();
  const found = await db.query.session.findFirst({
    where: {
      id: sessionId,
      userId,
      createdAt: { gt: new Date(now - RECENT_SIGN_IN_MS) },
      expiresAt: { gt: new Date(now) },
    },
    columns: { id: true },
  });

  return found !== undefined;
};

export const findUser = async (
  db: Database,
  userId: string
): Promise<{ emailVerified: boolean } | undefined> =>
  await db.query.user.findFirst({
    where: { id: userId },
    columns: { emailVerified: true },
  });

// Until the transaction ends, nobody else can change the person or add a row that refers to
// them: a login, a session or a membership. A select builder, as db.query cannot lock.
export const lockUser = async (
  db: Database,
  userId: string
): Promise<{ email: string; emailVerified: boolean } | undefined> => {
  const [found] = await db
    .select({ email: user.email, emailVerified: user.emailVerified })
    .from(user)
    .where(eq(user.id, userId))
    .for("update");

  return found;
};

// Their sessions, logins, connections and memberships go with them.
export const deleteUser = async (
  db: Database,
  userId: string
): Promise<void> => {
  await db.delete(user).where(eq(user.id, userId));
};

// The user's login with this provider that granted this scope, the latest linked if several.
// Better Auth keeps the granted scopes comma-separated.
export const findLinkedAccount = async (
  db: Database,
  userId: string,
  login: { provider: AuthProvider; scope: string }
): Promise<{ id: string } | undefined> =>
  await db.query.account.findFirst({
    where: {
      userId,
      providerId: login.provider,
      scope: { like: `%${login.scope}%` },
    },
    columns: { id: true },
    orderBy: { updatedAt: "desc" },
  });

export const findAccountOwner = async (
  db: Database,
  accountId: string
): Promise<{ userId: string } | undefined> =>
  await db.query.account.findFirst({
    where: { id: accountId },
    columns: { userId: true },
  });

// The tenant Microsoft puts every personal account in.
const PERSONAL_TENANT = "9188040d-6c67-4c5b-b112-36a304b66dad";

const idTokenClaims = z.object({
  email: z.string().optional(),
  // Microsoft often leaves the email out, but its sign-in name is the address.
  preferred_username: z.string().optional(),
  tid: z.string().optional(),
});
type IdTokenClaims = z.infer<typeof idTokenClaims>;

// The ID token Google or Microsoft sent when the service was linked; it came straight from
// their token endpoint, so its claims need no signature check here.
const claimsOf = (idToken: string): IdTokenClaims | null => {
  const [, payload] = idToken.split(".");

  if (!payload) {
    return null;
  }

  try {
    const json = new TextDecoder().decode(
      Uint8Array.fromBase64(payload, { alphabet: "base64url" })
    );

    return idTokenClaims.safeParse(JSON.parse(json)).data ?? null;
  } catch {
    return null;
  }
};

const addressIn = (claims: IdTokenClaims | null): string | null =>
  claims?.email ?? claims?.preferred_username ?? null;

export const emailInIdToken = (idToken: string | null): string | null =>
  idToken ? addressIn(claimsOf(idToken)) : null;

const findClaims = async (
  db: Database,
  accountId: string
): Promise<IdTokenClaims | null> => {
  const found = await db.query.account.findFirst({
    where: { id: accountId },
    columns: { idToken: true },
  });

  return found?.idToken ? claimsOf(found.idToken) : null;
};

export const isPersonalMicrosoft = async (
  db: Database,
  accountId: string
): Promise<boolean> =>
  (await findClaims(db, accountId))?.tid === PERSONAL_TENANT;

// The address a linked service runs through, which may differ from the organiser's sign-in
// email.
export const findAccountEmail = async (
  db: Database,
  accountId: string | null
): Promise<string | null> => {
  if (!accountId) {
    return null;
  }

  return addressIn(await findClaims(db, accountId));
};
